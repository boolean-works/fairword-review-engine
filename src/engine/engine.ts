import { GARAGE, POLICY } from "./garage"
import { checkReply } from "./replies"
import { DEFAULT_TEMPLATES, render, type Templates } from "./templates"
import { fromLocal, HOUR, toLocal } from "./time"
import type { Channel, Ev, Feedback, Job, Message, Review } from "./types"

/**
 * Fairword's engine: one append-only event log, state as a fold over it, commands that check the rules and return
 * events, and a clock that fires review requests and the single follow-up as time passes.
 */
export interface JobState {
  job: Job; completedAt: number
  first?: { at: number; channel?: Channel; skipped?: string }
  second?: { at: number; channel?: Channel; skipped?: string }
  opened: { public?: number; private?: number }
  feedback: string[]
}
export interface ReviewState { review: Review; receivedAt: number; draft?: { text: string; source: "ai" | "template" | "owner"; model?: string; at: number }; reply?: { text: string; at: number; posted: "sandbox" | "google" } }
export interface FeedbackState { feedback: Feedback; at: number; status: "open" | "contacted" | "resolved"; contactedAt?: number; resolvedAt?: number }
export interface State {
  jobs: Map<string, JobState>
  optedOut: Set<string>
  reviews: Map<string, ReviewState>
  feedback: Map<string, FeedbackState>
  messages: (Message & { at: number })[]
  templates: Templates
  n: { j: number; c: number; r: number; f: number; m: number }
}

export const empty = (templates: Templates = DEFAULT_TEMPLATES): State => ({ jobs: new Map(), optedOut: new Set(), reviews: new Map(), feedback: new Map(), messages: [], templates, n: { j: 0, c: 0, r: 0, f: 0, m: 0 } })
const num = (id: string) => +id.replace(/^\D+/, "") || 0

export function apply(s: State, e: Ev): State {
  switch (e.t) {
    case "job_completed": s.jobs.set(e.job.id, { job: e.job, completedAt: e.at, opened: {}, feedback: [] }); s.n.j = Math.max(s.n.j, num(e.job.id)); s.n.c = Math.max(s.n.c, num(e.job.customer.id)); break
    case "request_sent": { const j = s.jobs.get(e.jobId); if (j) j[e.attempt === 1 ? "first" : "second"] = { at: e.at, channel: e.channel }; break }
    case "request_skipped": { const j = s.jobs.get(e.jobId); if (j) j[e.attempt === 1 ? "first" : "second"] = { at: e.at, skipped: e.reason }; break }
    case "link_opened": { const j = s.jobs.get(e.jobId); if (j && !j.opened[e.which]) j.opened[e.which] = e.at; break }
    case "feedback_received": s.feedback.set(e.feedback.id, { feedback: e.feedback, at: e.at, status: "open" }); s.jobs.get(e.feedback.jobId)?.feedback.push(e.feedback.id); s.n.f = Math.max(s.n.f, num(e.feedback.id)); break
    case "feedback_updated": { const f = s.feedback.get(e.feedbackId); if (f) { f.status = e.status; if (e.status === "contacted" && !f.contactedAt) f.contactedAt = e.at; if (e.status === "resolved") { f.resolvedAt = e.at; f.contactedAt ??= e.at } } break }
    case "opted_out": s.optedOut.add(e.customerId); break
    case "review_received": s.reviews.set(e.review.id, { review: e.review, receivedAt: e.at }); s.n.r = Math.max(s.n.r, num(e.review.id)); break
    case "draft_saved": { const r = s.reviews.get(e.reviewId); if (r) r.draft = { text: e.text, source: e.source, model: e.model, at: e.at }; break }
    case "reply_approved": { const r = s.reviews.get(e.reviewId); if (r) r.reply = { text: e.text, at: e.at, posted: e.posted }; break }
    case "message": s.messages.push({ ...e.msg, at: e.at }); s.n.m = Math.max(s.n.m, num(e.msg.id)); break
  }
  return s
}

export function fold(events: Ev[], templates?: Templates) {
  const s = empty(templates)
  for (const e of events) apply(s, e)
  return s
}

export class RuleError extends Error {}

// ---------- send window ----------

/** The first moment at or after t when messages may go out: 9am to 7pm, not Sundays. */
export function nextSendTime(t: number) {
  for (let i = 0; i < 8; i++) {
    const l = toLocal(t)
    const open = fromLocal(l.y, l.m, l.d + 0, POLICY.window.from), close = fromLocal(l.y, l.m, l.d, POLICY.window.to)
    if (!POLICY.window.closedDays.includes(l.dow)) {
      if (t < open) return open
      if (t < close) return t
    }
    t = fromLocal(l.y, l.m, l.d + 1, POLICY.window.from)
  }
  return t
}

// ---------- commands ----------

export function completeJob(s: State, input: Omit<Job, "id" | "customer"> & { customer: Omit<Job["customer"], "id"> }, now: number): Ev[] {
  if (!input.customer.name.trim()) throw new RuleError("The job needs a customer name.")
  s.n.j += 1; s.n.c += 1
  return [{ t: "job_completed", at: now, job: { ...input, id: `j${s.n.j}`, customer: { ...input.customer, id: `c${s.n.c}` } } }]
}

export function openLink(s: State, jobId: string, which: "public" | "private", now: number): Ev[] {
  if (!s.jobs.has(jobId)) throw new RuleError("That link doesn't match a job.")
  return [{ t: "link_opened", at: now, jobId, which }]
}

export function leaveFeedback(s: State, jobId: string, text: string, now: number): Ev[] {
  const j = s.jobs.get(jobId)
  if (!j) throw new RuleError("That link doesn't match a job.")
  const clean = text.trim()
  if (clean.length < 3) throw new RuleError("Please write a few words.")
  if (clean.length > 2000) throw new RuleError("Please keep it under 2,000 characters.")
  s.n.f += 1
  const evs: Ev[] = []
  if (!j.opened.private) evs.push({ t: "link_opened", at: now, jobId, which: "private" })
  evs.push({ t: "feedback_received", at: now, feedback: { id: `f${s.n.f}`, jobId, text: clean } })
  return evs
}

export function updateFeedback(s: State, id: string, status: "contacted" | "resolved", now: number): Ev[] {
  const f = s.feedback.get(id)
  if (!f) throw new RuleError("That feedback doesn't exist.")
  if (f.status === status || f.status === "resolved") return []
  return [{ t: "feedback_updated", at: now, feedbackId: id, status }]
}

export function optOut(s: State, jobId: string, via: "sms_stop" | "email_unsubscribe" | "link", now: number): Ev[] {
  const j = s.jobs.get(jobId)
  if (!j) throw new RuleError("That link doesn't match a job.")
  if (s.optedOut.has(j.job.customer.id)) return []
  s.n.m += 1
  return [
    { t: "opted_out", at: now, customerId: j.job.customer.id, via },
    { t: "message", at: now, msg: { id: `m${s.n.m}`, to: j.job.customer.name, channel: via === "sms_stop" || (via === "link" && j.job.customer.phone) ? "sms" : "email", kind: "opt_out_ack", jobId, body: `${GARAGE.name}: you won't get any more review requests from us.`, links: [] } },
  ]
}

export function receiveReview(s: State, review: Omit<Review, "id">, now: number): Ev[] {
  if (![1, 2, 3, 4, 5].includes(review.rating)) throw new RuleError("A rating is 1 to 5 stars.")
  if (review.text.length > 4000) throw new RuleError("Review text is too long.")
  s.n.r += 1
  return [{ t: "review_received", at: now, review: { ...review, id: `r${s.n.r}` } }]
}

export function saveDraft(s: State, reviewId: string, text: string, source: "ai" | "template" | "owner", now: number, model?: string): Ev[] {
  if (!s.reviews.has(reviewId)) throw new RuleError("That review doesn't exist.")
  return [{ t: "draft_saved", at: now, reviewId, text: text.slice(0, 4096), source, ...(model ? { model } : {}) }]
}

/** Only an explicit owner approval puts a reply out. Nothing in the engine posts on its own. */
export function approveReply(s: State, reviewId: string, text: string, posted: "sandbox" | "google", now: number): Ev[] {
  const r = s.reviews.get(reviewId)
  if (!r) throw new RuleError("That review doesn't exist.")
  const errors = checkReply(text).filter((i) => i.level === "error")
  if (errors.length) throw new RuleError(errors[0].text)
  return [{ t: "reply_approved", at: now, reviewId, text: text.trim(), posted }]
}

// ---------- the clock ----------

export interface AgendaItem { at: number; kind: "request" | "follow_up"; jobId: string; label: string; run: () => Ev[] }

function links(j: Job) {
  return { review: `/r/${j.id}`, feedback: `/f/${j.id}`, unsubscribe: `/f/${j.id}#stop` }
}

function send(s: State, js: JobState, attempt: 1 | 2, at: number): Ev[] {
  const c = js.job.customer
  const reason = !c.requestsOk ? "no_consent" : s.optedOut.has(c.id) ? "opted_out" : !c.phone && !c.email ? "no_contact" : attempt === 2 && js.opened.public ? "responded" : null
  if (reason) return [{ t: "request_skipped", at, jobId: js.job.id, attempt, reason: reason as "no_consent" }]
  const channel: Channel = c.phone ? "sms" : "email"
  const tpl = s.templates[`${channel}${attempt}` as keyof Templates]
  const l = links(js.job)
  s.n.m += 1
  const id = `m${s.n.m}`
  return [
    { t: "request_sent", at, jobId: js.job.id, attempt, channel, msgId: id },
    { t: "message", at, msg: { id, to: c.name, channel, kind: attempt === 1 ? "request" : "follow_up", jobId: js.job.id, body: render(tpl, js.job, { review: l.review, feedback: l.feedback, unsubscribe: l.unsubscribe, channel }), links: [{ label: "Google review", href: l.review }, { label: "Tell us directly", href: l.feedback }] } },
  ]
}

export function agenda(s: State, labels = true): AgendaItem[] {
  const out: AgendaItem[] = []
  for (const js of s.jobs.values()) {
    const who = labels ? js.job.customer.name : ""
    if (!js.first) {
      const at = nextSendTime(js.completedAt + POLICY.firstDelayHours * HOUR)
      out.push({ at, kind: "request", jobId: js.job.id, label: `Review request to ${who}`, run: () => send(s, js, 1, at) })
    } else if (js.first.channel && !js.second) {
      const at = nextSendTime(js.first.at + POLICY.followUpHours * HOUR)
      out.push({ at, kind: "follow_up", jobId: js.job.id, label: `Follow-up to ${who}, unless they open the Google link first`, run: () => send(s, js, 2, at) })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

export function nextAt(s: State, now: number) {
  return agenda(s, false).find((i) => i.at > now)?.at ?? null
}

/** Fire everything due up to `to`, in time order. */
export function advance(s: State, to: number, log: Ev[] = []): Ev[] {
  const out: Ev[] = []
  for (let guard = 0; guard < 20_000; guard++) {
    let best: AgendaItem | null = null
    for (const i of agenda(s, false)) if (i.at <= to && (!best || i.at < best.at)) best = i
    if (!best) break
    const evs = best.run()
    for (const e of evs) { apply(s, e); out.push(e); log.push(e) }
  }
  return out
}

export function run(s: State, log: Ev[], evs: Ev[], now: number): Ev[] {
  for (const e of evs) { apply(s, e); log.push(e) }
  return [...evs, ...advance(s, now, log)]
}
