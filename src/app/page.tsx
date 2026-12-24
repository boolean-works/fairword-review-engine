import type { Metadata } from "next"
import Link from "next/link"
import { GARAGE } from "@/engine/garage"
import { DEFAULT_TEMPLATES, render } from "@/engine/templates"
import { hours, pct } from "@/components/ui"
import { sample } from "@/lib/sample"

export const metadata: Metadata = {
  title: { absolute: "Fairword · More Google reviews, every one answered" },
  alternates: { canonical: "/" },
}

const STEPS = [
  { n: "1", h: "Ask everyone, once", p: "When a job is marked done, the customer gets one text or email two hours later, inside 9am to 7pm, with a direct link to the Google review form. One follow-up three days later if they haven't opened it. Never a third." },
  { n: "2", h: "Hear the unhappy ones", p: "Every message also offers a private way to tell the owner what went wrong, right next to the public link, never in front of it. Complaints land in the inbox with the customer's details so the owner can call." },
  { n: "3", h: "Answer every review", p: "Each new review gets a reply drafted in the owner's voice. The owner edits it and presses approve. A built-in check stops replies that leak customer details or ask anyone to change their review." },
]

const NEVER = [
  "Send the Google link only to customers who seem happy. Everyone gets it, in every message.",
  "Offer anything for a review: no discounts, prize draws or freebies. The message check refuses the words.",
  "Hide, delay or filter a negative review, or stop asking a customer because they complained.",
  "Post a reply on its own. Only the owner's approval sends one, and in this demo nothing is posted at all.",
]

export default function Home() {
  const { st } = sample()
  const job = { id: "j0", customer: { id: "c0", name: "Priya Shah", phone: "07700 900123", requestsOk: true }, kind: "full service", car: "Skoda Octavia", price: 239 }
  const sms = render(DEFAULT_TEMPLATES.sms1, job, { review: "g.page/r/…/review", feedback: "fairword.example/f/j0", channel: "sms" })
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="eyebrow">Review engine for garages, trades and local services</div>
          <h1>More Google reviews. Every review answered. Unhappy customers heard.</h1>
          <p className="lede">Fairword asks every customer for a review after the job, follows up once, gives them a private line to the owner alongside the public link, and drafts a reply to every review for the owner to approve. Inside Google&apos;s rules and the UK and US fake-review laws by design.</p>
          <div className="btn-row">
            <Link className="btn btn-primary" href="/demo">Open the demo garage</Link>
            <Link className="btn btn-ghost" href="/how-it-works">The rules it follows</Link>
          </div>
          <div className="outcome" aria-label="Results from the 28-day sample run">
            <div className="tile"><div className="n" data-testid="hero-reviews">{st.reviews.received}</div><div className="t">reviews in 28 days, from {st.requests.first} customers asked ({pct(st.reviewRate)} per request)</div></div>
            <div className="tile"><div className="n">{pct(st.replies.answeredShare)}</div><div className="t">of those reviews answered, every reply approved by the owner</div></div>
            <div className="tile"><div className="n">{hours(st.replies.medianHours)}</div><div className="t">median time from review to approved reply</div></div>
            <div className="tile"><div className="n">{st.feedback.received}</div><div className="t">private complaints and comments heard, {st.feedback.resolved} resolved</div></div>
          </div>
          <p className="measured">Measured on a 28-day simulated history of {GARAGE.name}, a fictional garage in {GARAGE.area}, {GARAGE.city}. Scripted customers decide by seeded random draw whether to review, comment or opt out; every message, skip and reply goes through the real engine. Not a client result. <Link href="/dashboard">See the formulas on the dashboard</Link>.</p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="eyebrow">How it works</div>
          <h2 style={{ margin: "0 0 1.2rem" }}>Three jobs a busy owner never gets round to</h2>
          <div className="grid-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card">
                <div className="mono" style={{ color: "#0e5a73", fontWeight: 500, marginBottom: "0.3rem" }}>0{s.n}</div>
                <h3>{s.h}</h3>
                <p style={{ margin: 0 }}>{s.p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap split">
          <div>
            <div className="eyebrow">What the customer gets</div>
            <h2 style={{ margin: "0 0 0.8rem" }}>Both links, every time</h2>
            <p>The same message goes to every customer whatever the job and however it went. The private option sits beside the Google link, never in front of it, because UK guidance says inviting only happy customers, or steering unhappy ones away from a public review, is unlawful.</p>
            <p className="small muted">Default first text for a sample customer. Owners can edit it; the check refuses wording that filters or rewards.</p>
          </div>
          <div className="card" style={{ alignSelf: "start" }}>
            <p className="small muted" style={{ marginBottom: "0.4rem" }}>Text from {GARAGE.name}</p>
            <div className="sms">{sms}</div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="eyebrow">Guardrails</div>
          <h2 style={{ margin: "0 0 1rem" }}>What Fairword won&apos;t do</h2>
          <ul className="grid-2">
            {NEVER.map((n) => <li key={n} className="card rule rule-no">{n}</li>)}
          </ul>
          <p className="small muted" style={{ marginTop: "1rem" }}>Built around Google&apos;s review policy, the DMCC Act 2024 and CMA guidance in the UK, and the FTC&apos;s 2024 review rule in the US. <Link href="/how-it-works#sources">Sources, with the date checked</Link>.</p>
        </div>
      </section>
    </>
  )
}
