import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEMO_START, GARAGE } from "./garage"
import { advance, approveReply, completeJob, empty, fold, leaveFeedback, nextSendTime, openLink, optOut, receiveReview, run, RuleError, saveDraft, type State } from "./engine"
import { checkReply, templateDraft } from "./replies"
import { DEFAULT_TEMPLATES, lintTemplate, render, reviewLink } from "./templates"
import { fromLocal, HOUR, MIN, toLocal } from "./time"
import type { Ev } from "./types"

const MON10 = fromLocal(2027, 3, 1, 10, 0)
const cust = (n: number, over: Partial<{ phone: string; email: string; requestsOk: boolean }> = {}) => ({ name: `Test Person${n}`, phone: `07700 900${String(n).padStart(3, "0")}`, email: `t${n}@example.com`, requestsOk: true, ...over })
function world() {
  const s: State = empty()
  const log: Ev[] = []
  return { s, log, do: (evs: Ev[], now: number) => run(s, log, evs, now) }
}
const job = (w: ReturnType<typeof world>, n: number, at: number, over = {}) => w.do(completeJob(w.s, { customer: cust(n, over), kind: "MOT", car: "Ford Fiesta", price: 54.85 }, at), at)
const msgs = (evs: Ev[]) => evs.filter((e): e is Extract<Ev, { t: "message" }> => e.t === "message").map((e) => e.msg)

describe("send window", () => {
  it("only sends 9am to 7pm, never on Sunday", () => {
    assert.equal(nextSendTime(fromLocal(2027, 3, 1, 7, 30)), fromLocal(2027, 3, 1, 9, 0))
    assert.equal(nextSendTime(fromLocal(2027, 3, 1, 12, 0)), fromLocal(2027, 3, 1, 12, 0))
    assert.equal(nextSendTime(fromLocal(2027, 3, 1, 19, 0)), fromLocal(2027, 3, 2, 9, 0))
    assert.equal(nextSendTime(fromLocal(2027, 3, 6, 20, 0)), fromLocal(2027, 3, 8, 9, 0), "Saturday evening waits for Monday")
    // British Summer Time starts 28 March 2027: still 9am local.
    assert.equal(toLocal(nextSendTime(fromLocal(2027, 3, 29, 6, 0))).h, 9)
  })
})

describe("review requests", () => {
  it("sends one request two hours after the job, with the public link and the private option in the same message", () => {
    const w = world()
    job(w, 1, MON10)
    const fired = advance(w.s, MON10 + 3 * HOUR, w.log)
    const sent = fired.find((e) => e.t === "request_sent")!
    assert.equal(sent.at, MON10 + 2 * HOUR)
    const m = msgs(fired)[0]
    assert.match(m.body, /\/r\/j1/)
    assert.match(m.body, /\/f\/j1/)
    assert.match(m.body, /Reply STOP to opt out\./)
    assert.equal(m.links[0].label, "Google review")
  })
  it("every customer gets the public link: no gating by anything", () => {
    const w = world()
    for (let i = 1; i <= 6; i++) job(w, i, MON10 + i * MIN, i % 2 ? {} : { phone: undefined })
    advance(w.s, MON10 + 5 * 24 * HOUR, w.log)
    const all = w.s.messages.filter((m) => m.kind === "request" || m.kind === "follow_up")
    assert.ok(all.length >= 6)
    for (const m of all) assert.match(m.body, new RegExp(`/r/${m.jobId}\\b`))
  })
  it("sends one follow-up after three days unless the customer opened the Google link, and never a third", () => {
    const w = world()
    job(w, 1, MON10)
    job(w, 2, MON10)
    advance(w.s, MON10 + 3 * HOUR, w.log)
    w.do(openLink(w.s, "j2", "public", MON10 + 5 * HOUR), MON10 + 5 * HOUR)
    const later = advance(w.s, MON10 + 10 * 24 * HOUR, w.log)
    const second = later.filter((e) => e.t === "request_sent" && e.attempt === 2)
    assert.deepEqual(second.map((e) => (e as Extract<Ev, { t: "request_sent" }>).jobId), ["j1"])
    assert.equal(second[0].at, MON10 + 2 * HOUR + 72 * HOUR)
    assert.ok(later.some((e) => e.t === "request_skipped" && e.jobId === "j2" && e.reason === "responded"))
    assert.equal(w.s.messages.filter((m) => m.jobId === "j1").length, 2)
  })
  it("respects consent and STOP", () => {
    const w = world()
    job(w, 1, MON10, { requestsOk: false })
    job(w, 2, MON10)
    advance(w.s, MON10 + 3 * HOUR, w.log)
    assert.ok(w.log.some((e) => e.t === "request_skipped" && e.jobId === "j1" && e.reason === "no_consent"))
    w.do(optOut(w.s, "j2", "sms_stop", MON10 + 4 * HOUR), MON10 + 4 * HOUR)
    assert.ok(advance(w.s, MON10 + 5 * 24 * HOUR, w.log).some((e) => e.t === "request_skipped" && e.jobId === "j2" && e.reason === "opted_out"))
  })
  it("private feedback reaches the owner and never takes the customer off the public follow-up", () => {
    const w = world()
    job(w, 1, MON10)
    advance(w.s, MON10 + 3 * HOUR, w.log)
    assert.throws(() => leaveFeedback(w.s, "j1", " ", MON10 + 4 * HOUR), RuleError)
    w.do(leaveFeedback(w.s, "j1", "The car was ready late.", MON10 + 4 * HOUR), MON10 + 4 * HOUR)
    assert.equal(w.s.feedback.get("f1")!.status, "open")
    const later = advance(w.s, MON10 + 5 * 24 * HOUR, w.log)
    const second = later.find((e) => e.t === "request_sent" && e.attempt === 2)
    assert.ok(second, "a complaint must not stop the public review follow-up")
    assert.match(w.s.messages.at(-1)!.body, /\/r\/j1/)
  })
})

describe("templates", () => {
  it("defaults pass the linter", () => {
    for (const [k, t] of Object.entries(DEFAULT_TEMPLATES)) assert.deepEqual(lintTemplate(t, k.startsWith("sms") ? "sms" : "email").filter((i) => i.level === "error"), [], k)
  })
  it("refuses gating, incentives, a missing review link or opt-out", () => {
    const errs = (t: string) => lintTemplate(t, "sms").filter((i) => i.level === "error").map((i) => i.text)
    assert.ok(errs("If you're happy, review us: {review_link} {stop}").some((e) => /steers/.test(e)))
    assert.ok(errs("Review us for 10% off your next MOT: {review_link} {stop}").some((e) => /incentive/.test(e)))
    assert.ok(errs("Leave a review and get a free air freshener: {review_link} {stop}").some((e) => /incentive/.test(e)))
    assert.ok(errs("Enter our prize draw when you review: {review_link} {stop}").some((e) => /incentive/.test(e)))
    assert.ok(errs("Tell us how we did: {feedback_link} {stop}").some((e) => /review gating/.test(e)))
    assert.ok(errs("Review: {review_link}").some((e) => /opt-out/.test(e)))
    assert.ok(errs("Review: {review_link} {stop} {coupon}").some((e) => /placeholder/.test(e)))
    assert.ok(errs("Had a problem? Tell us first: {feedback_link} or review: {review_link} {stop}").some((e) => /steers/.test(e)))
    assert.ok(lintTemplate("Review: {review_link} Book your next MOT now! {stop}", "sms").some((i) => i.level === "warning" && /PECR/.test(i.text)))
  })
  it("builds the Google link from the Place ID", () => {
    assert.equal(reviewLink("ChIJabc 123"), "https://search.google.com/local/writereview?placeid=ChIJabc%20123")
    assert.equal(reviewLink("x", "https://g.page/r/ABC123/review"), "https://g.page/r/ABC123/review")
    assert.equal(reviewLink("x", "https://evil.example/r"), "https://search.google.com/local/writereview?placeid=x")
    const t = render(DEFAULT_TEMPLATES.email1, { id: "j9", customer: { id: "c9", name: "Ivy B.", email: "i@example.com", requestsOk: true }, kind: "MOT", car: "Mini Cooper", price: 1 }, { review: "R", feedback: "F", channel: "email", unsubscribe: "U" })
    assert.match(t, /^Hi Ivy,/)
    assert.match(t, /Unsubscribe: U/)
  })
})

describe("replies", () => {
  it("never posts on its own: the clock produces no reply events", () => {
    const w = world()
    w.do(receiveReview(w.s, { author: "Ava B.", rating: 2, text: "Slow.", source: "sample" }, MON10), MON10)
    const later = advance(w.s, MON10 + 30 * 24 * HOUR, w.log)
    assert.ok(!later.some((e) => e.t === "reply_approved" || e.t === "draft_saved"))
    assert.equal(w.s.reviews.get("r1")!.reply, undefined)
  })
  it("approval needs a clean reply; drafts are saved separately", () => {
    const w = world()
    w.do(receiveReview(w.s, { author: "Ava B.", rating: 1, text: "Waited 40 minutes.", source: "sample" }, MON10), MON10)
    w.do(saveDraft(w.s, "r1", "draft", "template", MON10 + HOUR), MON10 + HOUR)
    assert.throws(() => approveReply(w.s, "r1", "Please update your review once we've fixed it.", "sandbox", MON10 + 2 * HOUR), /change or remove/)
    assert.throws(() => approveReply(w.s, "r1", "Call Ava on 07700 900123 and we'll sort it.", "sandbox", MON10 + 2 * HOUR), /phone number/)
    assert.throws(() => approveReply(w.s, "r1", "Your car AB12 CDE is fixed.", "sandbox", MON10 + 2 * HOUR), /number plate/)
    const text = templateDraft({ author: "Ava B.", rating: 1, text: "Waited 40 minutes." })
    assert.deepEqual(checkReply(text).filter((i) => i.level === "error"), [])
    assert.match(text, new RegExp(GARAGE.phone))
    w.do(approveReply(w.s, "r1", text, "sandbox", MON10 + 3 * HOUR), MON10 + 3 * HOUR)
    assert.equal(w.s.reviews.get("r1")!.reply!.at, MON10 + 3 * HOUR)
  })
  it("flags goodwill offers and prices as warnings, not errors", () => {
    const i = checkReply("Sorry, we'll refund the £60 diagnostic.")
    assert.ok(i.some((x) => x.level === "warning" && /goodwill/.test(x.text)))
    assert.ok(i.some((x) => x.level === "warning" && /price/.test(x.text)))
    assert.ok(!i.some((x) => x.level === "error"))
  })
})

describe("event log", () => {
  it("replaying the log reproduces the state", () => {
    const w = world()
    job(w, 1, MON10); job(w, 2, MON10 + MIN)
    advance(w.s, MON10 + 3 * HOUR, w.log)
    w.do(leaveFeedback(w.s, "j1", "Rattle since the service.", MON10 + 4 * HOUR), MON10 + 4 * HOUR)
    advance(w.s, MON10 + 6 * 24 * HOUR, w.log)
    const re = fold(w.log)
    assert.deepEqual([...re.jobs.values()], [...w.s.jobs.values()])
    assert.deepEqual([...re.feedback.values()], [...w.s.feedback.values()])
    assert.equal(re.messages.length, w.s.messages.length)
    assert.ok(DEMO_START > 0)
  })
})
