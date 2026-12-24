import { seed, type Seed } from "@/engine/seed"
import { stats, type Stats } from "@/engine/stats"

/** The sample history and its dashboard numbers, computed once per server instance (and at build for static pages). */
let cached: { sd: Seed; st: Stats } | null = null
export function sample() {
  if (!cached) {
    const sd = seed()
    cached = { sd, st: stats(sd.events, sd.from, sd.end) }
  }
  return cached
}
