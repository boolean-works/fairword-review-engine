import { connection } from "next/server"
import { z } from "zod"
import { checkReply } from "@/engine/replies"
import { adapters, isAdmin, postGoogleReply } from "@/lib/adapters"
import { clientIp, overLimit } from "@/lib/rate-limit"

const Body = z.object({ reviewId: z.string().trim().min(1).max(300), text: z.string().trim().min(2).max(4096), approvedByOwner: z.literal(true) })

/**
 * Posts a reply the owner has approved. The only path to Google: it needs the admin token, the adapter's credentials and
 * an explicit approvedByOwner flag, and it re-runs the reply checks. Nothing calls it automatically. Unverified.
 */
export async function POST(req: Request) {
  await connection()
  if (overLimit(`reply:${clientIp(req)}`, 10)) return Response.json({ error: "Too many requests." }, { status: 429 })
  if (!isAdmin(req)) return Response.json({ error: "Posting to Google is off on this deployment." }, { status: 403 })
  if (!adapters.gbp()) return Response.json({ error: "The Google Business Profile adapter is off." }, { status: 503 })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "Replies need the review id, the text and the owner's approval." }, { status: 400 })
  const blocking = checkReply(parsed.data.text).filter((i) => i.level === "error")
  if (blocking.length) return Response.json({ error: blocking[0].text }, { status: 422 })
  try {
    await postGoogleReply(parsed.data.reviewId, parsed.data.text)
    return Response.json({ ok: true, posted: "google" })
  } catch (e) {
    console.error("gbp reply failed", e instanceof Error ? e.message : e)
    return Response.json({ error: "Google didn't accept the reply." }, { status: 502 })
  }
}
