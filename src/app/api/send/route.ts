import { connection } from "next/server"
import { z } from "zod"
import { adapters, isAdmin, sendEmail, sendSms, verifiedRecipient } from "@/lib/adapters"
import { clientIp, overLimit } from "@/lib/rate-limit"

const Body = z.object({
  channel: z.enum(["sms", "email"]),
  to: z.string().trim().min(5).max(200),
  body: z.string().trim().min(10).max(1600),
  reviewUrl: z.url(),
  unsubscribeUrl: z.url().optional(),
})

/**
 * Sends one review request through Twilio or Resend. Off unless the adapter's keys and FAIRWORD_ADMIN_TOKEN are set,
 * and even then only to recipients listed in FAIRWORD_VERIFIED_RECIPIENTS. A request without the public Google link is
 * refused: every customer gets it. Unverified against live accounts.
 */
export async function POST(req: Request) {
  await connection()
  if (overLimit(`send:${clientIp(req)}`, 5)) return Response.json({ error: "Too many requests." }, { status: 429 })
  if (!isAdmin(req)) return Response.json({ error: "Sending is off on this deployment." }, { status: 403 })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "That request wasn't in the expected shape." }, { status: 400 })
  const { channel, to, body, reviewUrl, unsubscribeUrl } = parsed.data
  if (!body.includes(reviewUrl)) return Response.json({ error: "Every review request has to include the public Google review link." }, { status: 422 })
  if (!verifiedRecipient(to)) return Response.json({ error: "That recipient isn't on the verified list." }, { status: 403 })
  try {
    if (channel === "sms") {
      if (!adapters.sms()) return Response.json({ error: "The SMS adapter is off." }, { status: 503 })
      if (!/reply stop/i.test(body)) return Response.json({ error: "Texts need the STOP line." }, { status: 422 })
      return Response.json({ ok: true, id: await sendSms(to, body) })
    }
    if (!adapters.email()) return Response.json({ error: "The email adapter is off." }, { status: 503 })
    if (!unsubscribeUrl) return Response.json({ error: "Emails need an unsubscribe link." }, { status: 422 })
    return Response.json({ ok: true, id: await sendEmail(to, "How did we do?", body, unsubscribeUrl) })
  } catch (e) {
    console.error("send failed", e instanceof Error ? e.message : e)
    return Response.json({ error: "The provider refused the message." }, { status: 502 })
  }
}
