import { seed } from "@/engine/seed"
import { SEED_VERSION } from "@/engine/version"

/** The sample history, built at build time by running scripted jobs through the engine. Static. */
export async function GET() {
  const sd = seed()
  return Response.json({ v: SEED_VERSION, ...sd }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=86400" } })
}
