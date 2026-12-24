import { connection } from "next/server"
import { status } from "@/lib/adapters"

/** Which adapters are switched on. Never returns a key or token, only true or false. */
export async function GET() {
  await connection()
  return Response.json({ ok: true, product: "Fairword", adapters: status() }, { headers: { "Cache-Control": "no-store" } })
}
