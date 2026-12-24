import { connection } from "next/server"
import { adapters, isAdmin, listGoogleReviews } from "@/lib/adapters"
import { clientIp, overLimit } from "@/lib/rate-limit"

/** Lists the location's Google reviews through the Business Profile API. Off unless its credentials and the admin token are set. Unverified. */
export async function GET(req: Request) {
  await connection()
  if (overLimit(`gbp:${clientIp(req)}`, 10)) return Response.json({ error: "Too many requests." }, { status: 429 })
  if (!isAdmin(req)) return Response.json({ error: "The Google Business Profile adapter is off on this deployment." }, { status: 403 })
  if (!adapters.gbp()) return Response.json({ error: "The Google Business Profile adapter is off." }, { status: 503 })
  try {
    return Response.json(await listGoogleReviews())
  } catch (e) {
    console.error("gbp list failed", e instanceof Error ? e.message : e)
    return Response.json({ error: "Google didn't return the reviews." }, { status: 502 })
  }
}
