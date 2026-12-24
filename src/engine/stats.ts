import { fold } from "./engine"
import { addLocalDays, dayStart, HOUR } from "./time"
import type { Ev } from "./types"

/**
 * Every dashboard number is a count over the event log in a window. Reviews on Google can't be tied to a specific
 * request, so the review rate is reviews received ÷ requests sent in the same window, and the page says so.
 */
export interface Week { start: number; partial: boolean; requests: number; reviews: number; replies: number }
export interface Stats {
  from: number; to: number
  jobs: number
  requests: { first: number; followUp: number; skipped: Record<string, number> }
  opens: { public: number; private: number }
  reviews: { received: number; average: number; byStars: number[]; fromSample: number; fromGoogle: number; fromDemo: number }
  replies: { approved: number; avgHours: number | null; medianHours: number | null; unansweredNow: number; answeredShare: number }
  feedback: { received: number; resolved: number; medianFirstResponseHours: number | null; openNow: number }
  optOuts: number
  reviewRate: number
  weeks: Week[]
}

const median = (xs: number[]) => { if (!xs.length) return null; const a = [...xs].sort((x, y) => x - y); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 }

export function stats(events: Ev[], from: number, to: number): Stats {
  const s = fold(events.filter((e) => e.at <= to))
  const inW = events.filter((e) => e.at >= from && e.at <= to)
  const of = <T extends Ev["t"]>(t: T) => inW.filter((e): e is Extract<Ev, { t: T }> => e.t === t)
  const sent = of("request_sent"), skipped = of("request_skipped")
  const opens = of("link_opened")
  const uniq = (which: "public" | "private") => new Set(opens.filter((o) => o.which === which).map((o) => o.jobId)).size
  const reviews = of("review_received")
  const byStars = [1, 2, 3, 4, 5].map((n) => reviews.filter((r) => r.review.rating === n).length)
  const receivedAt = new Map(events.filter((e): e is Extract<Ev, { t: "review_received" }> => e.t === "review_received").map((e) => [e.review.id, e.at]))
  const firstApproval = new Map<string, number>()
  for (const e of events) if (e.t === "reply_approved" && e.at <= to && !firstApproval.has(e.reviewId)) firstApproval.set(e.reviewId, e.at)
  const replyHours = [...firstApproval].filter(([, at]) => at >= from).map(([id, at]) => (at - (receivedAt.get(id) ?? at)) / HOUR)
  const fb = of("feedback_received")
  const firstResponse = fb.map((f) => s.feedback.get(f.feedback.id)?.contactedAt).map((c, i) => (c ? (c - fb[i].at) / HOUR : null)).filter((x): x is number => x !== null)
  const reviewsInWindowAnswered = reviews.filter((r) => firstApproval.has(r.review.id)).length

  const weeks: Week[] = []
  for (let w = dayStart(from); w < to; w = addLocalDays(w, 7)) {
    const we = Math.min(addLocalDays(w, 7), to)
    const x = events.filter((e) => e.at >= w && (e.at < we || (we === to && e.at === to)))
    weeks.push({ start: w, partial: we - w < 7 * 24 * HOUR - 2 * HOUR, requests: x.filter((e) => e.t === "request_sent").length, reviews: x.filter((e) => e.t === "review_received").length, replies: x.filter((e) => e.t === "reply_approved").length })
  }
  const skipCounts: Record<string, number> = {}
  for (const k of skipped) skipCounts[k.reason] = (skipCounts[k.reason] ?? 0) + 1

  return {
    from, to,
    jobs: of("job_completed").length,
    requests: { first: sent.filter((x) => x.attempt === 1).length, followUp: sent.filter((x) => x.attempt === 2).length, skipped: skipCounts },
    opens: { public: uniq("public"), private: uniq("private") },
    reviews: {
      received: reviews.length, average: reviews.length ? reviews.reduce((a, r) => a + r.review.rating, 0) / reviews.length : 0, byStars,
      fromSample: reviews.filter((r) => r.review.source === "sample").length, fromGoogle: reviews.filter((r) => r.review.source === "google").length, fromDemo: reviews.filter((r) => r.review.source === "demo").length,
    },
    replies: {
      approved: replyHours.length, avgHours: replyHours.length ? replyHours.reduce((a, b) => a + b, 0) / replyHours.length : null, medianHours: median(replyHours),
      unansweredNow: [...s.reviews.values()].filter((r) => !r.reply).length, answeredShare: reviews.length ? reviewsInWindowAnswered / reviews.length : 0,
    },
    feedback: { received: fb.length, resolved: of("feedback_updated").filter((u) => u.status === "resolved").length, medianFirstResponseHours: median(firstResponse), openNow: [...s.feedback.values()].filter((f) => f.status !== "resolved").length },
    optOuts: of("opted_out").length,
    reviewRate: sent.filter((x) => x.attempt === 1).length ? reviews.length / sent.filter((x) => x.attempt === 1).length : 0,
    weeks,
  }
}
