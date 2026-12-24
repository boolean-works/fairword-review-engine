import { connection } from "next/server"
import { z } from "zod"
import { checkReply, templateDraft } from "@/engine/replies"
import { adapters } from "@/lib/adapters"
import { claudeDraft, DEFAULT_MODEL } from "@/lib/claude"
import { clientIp, overLimit } from "@/lib/rate-limit"

const Body = z.object({
  review: z.object({ author: z.string().trim().min(1).max(80), rating: z.number().int().min(1).max(5), text: z.string().max(4000) }),
  voice: z.object({ signOff: z.string().trim().max(80), notes: z.string().trim().max(600) }),
})

/**
 * Drafts a reply for the owner to edit. With ANTHROPIC_API_KEY set, Claude writes it; without, the rule-based template
 * does, and the response says the AI path is off. This route only returns text: it can't post anything.
 */
export async function POST(req: Request) {
  await connection()
  if (overLimit(`draft:${clientIp(req)}`, 10)) return Response.json({ error: "Too many drafts in a minute. Try again shortly." }, { status: 429 })
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "That request wasn't in the expected shape." }, { status: 400 })
  const { review, voice } = parsed.data
  const template = () => { const text = templateDraft(review, voice.signOff); return { text, source: "template" as const, issues: checkReply(text) } }
  if (!adapters.ai()) return Response.json({ ...template(), aiOff: true })
  try {
    const d = await claudeDraft(review, voice, { apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.FAIRWORD_MODEL || DEFAULT_MODEL })
    return Response.json(d)
  } catch (e) {
    console.error("draft failed", e instanceof Error ? e.message : e)
    return Response.json({ ...template(), aiError: "Claude didn't return a draft this time, so this is the template draft." })
  }
}
