import { FEEDBACK, FIRST, LAST, REVIEWS } from "./corpus"
import { CARS, DEMO_START, JOB_KINDS } from "./garage"
import { apply, approveReply, completeJob, empty, leaveFeedback, openLink, optOut, receiveReview, RuleError, saveDraft, updateFeedback, agenda, type State } from "./engine"
import { templateDraft } from "./replies"
import { addLocalDays, dayStart, DAY, HOUR, MIN, toLocal } from "./time"
import type { Ev } from "./types"

/**
 * Sample history: five weeks of scripted jobs at the fictional garage run through the real engine. Whether a customer
 * opens a link, leaves a review, gives private feedback or opts out is a seeded random draw, not real data.
 */
function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export interface Seed { events: Ev[]; start: number; end: number; from: number }
type Action = { at: number; run: () => Ev[] }

function rating(r: () => number): 1 | 2 | 3 | 4 | 5 {
  const x = r()
  return x < 0.68 ? 5 : x < 0.86 ? 4 : x < 0.92 ? 3 : x < 0.96 ? 2 : 1
}

export function seed(end = DEMO_START, days = 35): Seed {
  const r = rng(20270301)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  const s: State = empty()
  const log: Ev[] = []
  const start = dayStart(end - days * DAY)
  const queue: Action[] = []
  const push = (a: Action) => { queue.push(a); queue.sort((x, y) => x.at - y.at) }
  const safe = (f: () => Ev[]) => { try { return f() } catch (e) { if (e instanceof RuleError) return []; throw e } }
  const seen = new Set<string>()
  let people = 0
  // UK numbers Ofcom reserves for drama: 07700 900000 to 07700 900999.
  const person = () => { const i = people++; return { name: `${FIRST[i % FIRST.length]} ${LAST[(i * 5) % LAST.length]}`, phone: r() < 0.84 ? `07700 900${String(100 + ((i * 37) % 900)).padStart(3, "0")}` : undefined, email: `customer${i}@example.com`, requestsOk: r() < 0.93 } }
  const fill = (t: string, job: string) => t.replaceAll("{job}", job)
  const owner = (at: number) => { const l = toLocal(at); return l.dow === 0 ? addLocalDays(dayStart(at), 1) + 8 * HOUR + Math.floor(r() * 3 * HOUR) : l.h < 8 ? dayStart(at) + 8 * HOUR + Math.floor(r() * 2 * HOUR) : l.h >= 18 ? addLocalDays(dayStart(at), 1) + 8 * HOUR + Math.floor(r() * 3 * HOUR) : at }

  // The owner answers reviews from the inbox: a drafted reply, approved a while later in working hours.
  const answer = (reviewId: string, at: number) => {
    const rv = s.reviews.get(reviewId)!
    const when = owner(at + (1 + r() * 20) * HOUR)
    if (when >= end - 10 * HOUR) return // The newest reviews are still waiting for the visitor.
    push({ at: when, run: () => { const text = templateDraft(rv.review); return [...saveDraft(s, reviewId, text, "template", when), ...safe(() => approveReply(s, reviewId, text, "sandbox", when + 4 * MIN))] } })
  }

  /** After anything happens, script how customers respond to new messages. */
  const react = () => {
    for (const m of s.messages) {
      if (seen.has(m.id) || !m.jobId) continue
      seen.add(m.id)
      if (m.kind !== "request" && m.kind !== "follow_up") continue
      const job = s.jobs.get(m.jobId)!.job
      const first = m.kind === "request"
      const x = r()
      const pPublic = first ? 0.3 : 0.16, pPrivate = first ? 0.07 : 0.03, pStop = first ? 0.015 : 0.02
      if (x < pPublic) {
        const at = m.at + Math.floor(r() * 30 * HOUR) + 3 * MIN
        push({ at, run: () => {
          const evs = safe(() => openLink(s, job.id, "public", at))
          if (r() < 0.74) {
            const stars = rating(r)
            evs.push(...receiveReview(s, { author: job.customer.name, rating: stars, text: fill(pick(REVIEWS[stars]), job.kind), source: "sample", jobId: job.id }, at + 6 * MIN))
          }
          return evs
        } })
      } else if (x < pPublic + pPrivate) {
        const at = m.at + Math.floor(r() * 20 * HOUR) + 5 * MIN
        push({ at, run: () => safe(() => leaveFeedback(s, job.id, pick(FEEDBACK), at)) })
      } else if (x < pPublic + pPrivate + pStop) {
        const at = m.at + Math.floor(r() * 2 * HOUR) + 2 * MIN
        push({ at, run: () => safe(() => optOut(s, job.id, m.channel === "sms" ? "sms_stop" : "email_unsubscribe", at)) })
      }
    }
    for (const rv of s.reviews.values()) if (!rv.reply && !seen.has(rv.review.id)) { seen.add(rv.review.id); answer(rv.review.id, rv.receivedAt) }
    for (const f of s.feedback.values()) if (f.status === "open" && !seen.has(f.feedback.id)) {
      seen.add(f.feedback.id)
      const c = owner(f.at + (0.5 + r() * 8) * HOUR)
      if (c < end) push({ at: c, run: () => safe(() => updateFeedback(s, f.feedback.id, "contacted", c)) })
      const done = owner(c + (6 + r() * 60) * HOUR)
      if (done < end - 30 * HOUR) push({ at: done, run: () => safe(() => updateFeedback(s, f.feedback.id, "resolved", done)) })
    }
  }

  for (let d = 0; d < days; d++) {
    const day = addLocalDays(start, d)
    const dow = toLocal(day).dow
    if (dow === 0) continue
    const jobs = dow === 6 ? 3 + Math.floor(r() * 3) : 6 + Math.floor(r() * 4)
    for (let k = 0; k < jobs; k++) {
      const at = day + 10 * HOUR + Math.floor(r() * (dow === 6 ? 3 : 7.5) * HOUR)
      push({ at, run: () => { const kind = pick(JOB_KINDS); return completeJob(s, { customer: person(), kind: kind.kind, car: pick(CARS), price: kind.price }, at) } })
    }
    // Reviews that didn't come from a request: people who found the listing themselves.
    if (r() < 0.3) {
      const at = day + 8 * HOUR + Math.floor(r() * 13 * HOUR)
      push({ at, run: () => { const stars = rating(r); const kind = pick(JOB_KINDS).kind; return receiveReview(s, { author: `${pick(FIRST)} ${pick(LAST)}`, rating: stars, text: fill(pick(REVIEWS[stars]), kind), source: "sample" }, at) } })
    }
  }

  let cur = start
  for (let guard = 0; guard < 200_000; guard++) {
    const ta = queue.length ? queue[0].at : Infinity
    // Whichever is first: something the engine has due, or the next scripted action.
    let due = null as ReturnType<typeof agenda>[number] | null
    for (const i of agenda(s, false)) if (i.at <= Math.min(ta, end) && (!due || i.at < due.at)) due = i
    if (due) { cur = Math.max(cur, due.at); for (const e of due.run()) { apply(s, e); log.push(e) } react(); continue }
    if (ta > end) break
    const a = queue.shift()!
    cur = Math.max(cur, a.at)
    for (const e of a.run()) { apply(s, e); log.push(e) }
    react()
  }
  return { events: log, start, end, from: dayStart(end - 28 * DAY) }
}
