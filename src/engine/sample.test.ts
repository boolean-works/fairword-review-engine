import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEMO_START } from "./garage"
import { fold } from "./engine"
import { seed } from "./seed"
import { stats } from "./stats"

describe("sample history", () => {
  const sd = seed()
  it("is deterministic, ends at the demo start, uses reserved numbers and example.com", () => {
    const b = seed()
    assert.equal(b.events.length, sd.events.length)
    assert.deepEqual(b.events.at(-1), sd.events.at(-1))
    assert.ok(sd.events.every((e) => e.at <= DEMO_START))
    const s = fold(sd.events)
    for (const j of s.jobs.values()) {
      if (j.job.customer.phone) assert.match(j.job.customer.phone, /^07700 900\d{3}$/)
      assert.match(j.job.customer.email!, /@example\.com$/)
    }
    for (const r of s.reviews.values()) assert.equal(r.review.source, "sample")
  })
  it("every sample request carries the public link, and the dashboard reconciles with the log", () => {
    const s = fold(sd.events)
    for (const m of s.messages) if (m.kind === "request" || m.kind === "follow_up") assert.match(m.body, /\/r\/j\d+/)
    const st = stats(sd.events, sd.from, sd.end)
    const inW = sd.events.filter((e) => e.at >= sd.from && e.at <= sd.end)
    assert.equal(st.reviews.received, inW.filter((e) => e.t === "review_received").length)
    assert.equal(st.requests.first + st.requests.followUp, inW.filter((e) => e.t === "request_sent").length)
    assert.equal(st.reviews.byStars.reduce((a, b) => a + b, 0), st.reviews.received)
    assert.ok(st.replies.unansweredNow > 0, "leaves reviews for the visitor to answer")
    assert.equal(st.weeks.filter((w) => !w.partial).length, 4)
  })
})
