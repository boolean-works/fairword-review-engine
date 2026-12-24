import type { Metadata } from "next"
import Link from "next/link"
import { POLICY } from "@/engine/garage"
import { SOURCES } from "@/content/sources"
import { PageTitle } from "@/components/ui"
import { CHECKED } from "@/lib/site"

export const metadata: Metadata = {
  title: "How it works",
  description: "The request timing, the no-gating and no-incentive rules and how the code enforces them, the adapters and their environment variables, the limits, and the sources with the date checked.",
  alternates: { canonical: "/how-it-works" },
}

const RULES = [
  { rule: "Every customer gets the public Google link", how: "The message check refuses any template without {review_link}. The send endpoint refuses a message that doesn't contain the review URL. Requests go to every completed job; the only skips are opt-outs, customers who asked not to be contacted, and missing contact details, each counted on the dashboard." },
  { rule: "The private option never replaces the public one", how: "Both links sit in the same message and side by side on the feedback page. Wording like \u201ctell us first\u201d or \u201cinstead of a review\u201d is refused. Private feedback doesn't stop the follow-up: only opening the Google link does." },
  { rule: "No incentives", how: "Words that read as a reward (discount, voucher, prize, draw, free, gift, cashback and others) are errors, so the template can't be saved." },
  { rule: "No sales content in requests", how: "Promotional phrases are flagged, because they'd turn a neutral request into direct marketing under PECR. Every message carries an opt-out: STOP for texts, an unsubscribe link for email." },
  { rule: "One request, one follow-up, sociable hours", how: `First request ${POLICY.firstDelayHours} hours after the job; follow-up ${POLICY.followUpHours} hours after that. Nothing before ${POLICY.window.from}am, after ${POLICY.window.to - 12}pm or on Sundays. There is no third message.` },
  { rule: "Never auto-post a reply", how: "The engine has no timer or rule that approves a reply. Approval is a button the owner presses; posting to Google needs the admin token, the adapter's credentials and an explicit approved-by-owner flag." },
  { rule: "Replies don't leak or pressure", how: "Approval is blocked if a reply contains a phone number or email that isn't the garage's, a number plate, or asks the reviewer to change or remove the review. Prices, public goodwill offers and accusations get warnings." },
  { rule: "No fake reviews", how: "Fairword can't create a review on Google. Demo reviews are labelled \u201cwritten in this demo\u201d and the seeded ones \u201csample\u201d, everywhere they appear." },
]

const ADAPTERS = [
  { name: "Claude reply drafts", env: "ANTHROPIC_API_KEY, FAIRWORD_MODEL (default claude-opus-5-5)", does: "Drafts each reply in the owner's voice via a submit_reply tool call. Without a key, a rule-based template draft is used and the inbox says the AI path is off." },
  { name: "SMS (Twilio)", env: "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID", does: "Sends review requests by text. Only to numbers in FAIRWORD_VERIFIED_RECIPIENTS, only with FAIRWORD_ADMIN_TOKEN." },
  { name: "Email (Resend)", env: "RESEND_API_KEY, FAIRWORD_EMAIL_FROM", does: "Sends review requests by email with a List-Unsubscribe header. Same recipient and token limits." },
  { name: "Google Business Profile", env: "GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN, GBP_ACCOUNT_ID, GBP_LOCATION_ID", does: "Lists the location's reviews and posts owner-approved replies. Google grants API access by application to profiles verified for 60+ days." },
  { name: "Review link", env: "FAIRWORD_REVIEW_URL or FAIRWORD_PLACE_ID", does: "The direct link to the Google review form: the share link from the Business Profile if given, otherwise built from the Place ID." },
]

export default function HowItWorks() {
  return (
    <div className="wrap narrow prose" style={{ paddingBottom: "1rem" }}>
      <PageTitle eyebrow="How it works" title="The rules, and where the code enforces them">
        Fairword is built so that the lawful way is the only way it works. Here is what it does, what stops it doing otherwise, what it connects to, and what it doesn&apos;t do yet.
      </PageTitle>

      <h2>The flow</h2>
      <ol>
        <li>The job is marked complete (by hand here; from the garage&apos;s job system in a real install).</li>
        <li>{POLICY.firstDelayHours} hours later, inside the send window, the customer gets one text (or email if there&apos;s no mobile) with the Google review link, the private feedback link and an opt-out.</li>
        <li>{POLICY.followUpHours / 24} days later, one follow-up with the same links, unless the customer already opened the Google link or opted out.</li>
        <li>New reviews arrive from Google (or, in this demo, from the sample history and from you). Each gets a draft reply; the owner edits it and approves it.</li>
        <li>Private feedback goes to the owner&apos;s inbox, where it&apos;s marked contacted and resolved.</li>
      </ol>

      <h2>The rules</h2>
      <div className="stack not-prose" style={{ marginBottom: "1.6rem" }}>
        {RULES.map((r) => (
          <div key={r.rule} className="card card-tight rule">
            <h3 style={{ fontSize: "1.05rem", margin: "0 0 0.3rem" }}>{r.rule}</h3>
            <p style={{ margin: 0 }}>{r.how}</p>
          </div>
        ))}
      </div>

      <h2>Adapters</h2>
      <p>Each outside service turns on only when its own environment variables are set. All are off on this public demo, and none has been tested against a live account yet: treat them as unverified.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Adapters" style={{ marginBottom: "1.6rem" }}>
        <table className="data">
          <thead><tr><th>Adapter</th><th>Environment variables</th><th>What it does</th></tr></thead>
          <tbody>{ADAPTERS.map((a) => <tr key={a.name}><td><strong>{a.name}</strong><div className="small muted">Off here · unverified</div></td><td><code style={{ overflowWrap: "anywhere" }}>{a.env}</code></td><td>{a.does}</td></tr>)}</tbody>
        </table>
      </div>

      <h2>Limits</h2>
      <ul>
        <li>The demo keeps its state in your browser. A real install needs a database and a job-system connection; neither is included.</li>
        <li>Google doesn&apos;t say which request led to which review, so the review rate is reviews received divided by requests sent.</li>
        <li>The sample history is simulated: scripted customers and seeded random choices run through the real engine. It shows the mechanics, not a forecast.</li>
        <li>Rate limits on the public endpoints are in memory per server instance.</li>
        <li>Inbound STOP replies to texts would come through the SMS provider&apos;s webhook; that handler isn&apos;t built yet. The web link and email unsubscribe work in the demo.</li>
      </ul>

      <h2 id="sources">Sources</h2>
      <p className="small muted">Checked {CHECKED}. These are the rules Fairword is designed around; they aren&apos;t legal advice for any particular business.</p>
      <ol>
        {SOURCES.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="noopener">{s.title}</a>
            <div className="small">{s.what}</div>
            {s.note && <div className="small muted">{s.note}</div>}
          </li>
        ))}
      </ol>
      <p className="not-prose" style={{ marginTop: "1.6rem" }}><Link className="btn btn-petrol" href="/demo">Try it on the demo garage</Link></p>
    </div>
  )
}
