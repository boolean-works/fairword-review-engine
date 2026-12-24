import { agenda, type JobState, type State } from "@/engine/engine"
import { whenLabel } from "@/engine/time"
import { skipLabel } from "./describe"

export type Tone = "ok" | "warn" | "neutral" | "demo"

/** Where a job's review request stands, in one short phrase. */
export function jobStatus(s: State, js: JobState): { text: string; tone: Tone } {
  const id = js.job.id
  const due = agenda(s, false).find((a) => a.jobId === id)
  const review = [...s.reviews.values()].find((r) => r.review.jobId === id)
  if (s.optedOut.has(js.job.customer.id)) return { text: "Opted out", tone: "neutral" }
  if (review) return { text: `Left a ${review.review.rating}-star review`, tone: "ok" }
  if (!js.first) return { text: `Request due ${due ? whenLabel(due.at) : "soon"}`, tone: "demo" }
  if (js.first.skipped) return { text: `Not asked: ${skipLabel(js.first.skipped)}`, tone: "warn" }
  const fb = js.feedback.length ? "Private feedback · " : ""
  if (js.opened.public) return { text: `${fb}Opened the Google link`, tone: "ok" }
  if (js.second?.skipped) return { text: `${fb}Follow-up skipped: ${skipLabel(js.second.skipped)}`, tone: "neutral" }
  if (js.second) return { text: `${fb}Follow-up sent, no more messages`, tone: "neutral" }
  return { text: `${fb}Asked · follow-up ${due ? whenLabel(due.at) : "due"}`, tone: "demo" }
}
