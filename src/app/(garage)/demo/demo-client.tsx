"use client"

import { CheckIcon, CommentIcon, EyeIcon, MailIcon, StarIcon, ToolsIcon, XIcon } from "@primer/octicons-react"
import { Button, Flash, FormControl, Select, TextInput, Timeline } from "@primer/react"
import Link from "next/link"
import { useState, type FormEvent } from "react"
import { completeJob, optOut } from "@/engine/engine"
import { CARS, JOB_KINDS } from "@/engine/garage"
import { whenLabel } from "@/engine/time"
import type { Ev } from "@/engine/types"
import { useDemo } from "@/lib/demo"
import { describe } from "@/lib/describe"
import { jobStatus } from "@/lib/status"

const NAMES = ["Jordan Avery", "Priya Shah", "Sam Okafor", "Ellie Morgan", "Tom Nguyen", "Hannah Price", "Marcus Bell", "Chloe Turner"]
const pick = <T,>(xs: readonly T[], n: number) => xs[n % xs.length]

function blank(n: number) {
  return { name: pick(NAMES, n), phone: `07700 900${String(700 + (n % 300)).padStart(3, "0")}`, email: "", kind: pick(JOB_KINDS, n + 2).kind as string, car: pick(CARS, n + 5) as string, declined: false }
}

const ICON: Partial<Record<Ev["t"], typeof CheckIcon>> = {
  job_completed: ToolsIcon, request_sent: MailIcon, link_opened: EyeIcon, review_received: StarIcon, feedback_received: CommentIcon,
  reply_approved: CheckIcon, opted_out: XIcon, request_skipped: XIcon,
}

export function DemoClient() {
  const d = useDemo()
  const [f, setF] = useState(() => blank(0))
  const [count, setCount] = useState(1)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const phone = f.phone.trim(), email = f.email.trim()
    if (phone && !/^07700\s?900\d{3}$/.test(phone)) return setMsg({ ok: false, text: "In the demo, mobiles must be in Ofcom's drama range, 07700 900000 to 07700 900999, so nothing could ever reach a real phone." })
    if (email && !/@example\.com$/i.test(email)) return setMsg({ ok: false, text: "In the demo, email addresses must end in @example.com." })
    const job = JOB_KINDS.find((k) => k.kind === f.kind) ?? JOB_KINDS[0]
    const r = d.act((s, now) => completeJob(s, { customer: { name: f.name.trim(), phone: phone || undefined, email: email || undefined, requestsOk: !f.declined }, kind: job.kind, car: f.car, price: job.price }, now))
    if (!r.ok) return setMsg({ ok: false, text: r.error })
    setMsg({ ok: true, text: f.declined ? `${f.name}'s job is marked complete. They asked not to get messages, so Fairword won't contact them, and the dashboard counts the skip.` : `${f.name}'s job is marked complete. The review request goes out two hours later, inside 9am to 7pm. Press Next event to see it.` })
    setF(blank(count))
    setCount((c) => c + 1)
  }

  const s = d.state
  const jobs = s ? [...s.jobs.values()].slice(-8).reverse() : []
  const outbox = s ? s.messages.slice(-4).reverse() : []
  // Each sent message is already described by its request_sent line, so the raw message events stay out of the log.
  const log = d.events.filter((e) => e.t !== "message" || e.msg.kind === "opt_out_ack").slice(-14).reverse()
  const host = typeof window === "undefined" ? "" : window.location.host
  const full = (body: string) => (host ? body.replace(/(^|\s)\/(r|f)\//g, `$1${host}/$2/`) : body)

  return (
    <div className="wrap" style={{ paddingBottom: "1rem" }}>
      <div style={{ padding: "1.6rem 0 0.6rem" }}>
        <div className="eyebrow">Demo garage · Larkby Auto Care</div>
        <h1 style={{ fontSize: "clamp(1.8rem, 4.2vw, 2.5rem)", margin: "0 0 0.7rem" }}>Mark a job done. Fairword does the asking.</h1>
        <ol className="list muted" style={{ maxWidth: "75ch" }}>
          <li>Mark a job complete (the form is pre-filled), then press <strong>Next event</strong> on the clock: the review request goes out two hours later.</li>
          <li>In the outbox, open the links as the customer: leave a review on the Google stand-in, or tell the garage something privately.</li>
          <li>Answer it in the <Link href="/inbox">inbox</Link>, then see it counted on the <Link href="/dashboard">dashboard</Link>.</li>
        </ol>
      </div>

      {d.failed && <Flash variant="danger">The sample garage didn&apos;t load. Refresh the page to try again.</Flash>}

      <div className="split" style={{ marginTop: "0.8rem" }}>
        <div className="stack">
          <section className="card" aria-labelledby="complete-h">
            <h2 id="complete-h" style={{ fontSize: "1.3rem" }}>Mark a job complete</h2>
            <form onSubmit={submit} className="stack" style={{ marginTop: "0.4rem" }}>
              <div className="grid-2" style={{ gap: "0.8rem" }}>
                <FormControl required>
                  <FormControl.Label>Customer name</FormControl.Label>
                  <TextInput block value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} />
                </FormControl>
                <FormControl>
                  <FormControl.Label>Mobile</FormControl.Label>
                  <TextInput block type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={20} />
                  <FormControl.Caption>Demo: 07700 900xxx only</FormControl.Caption>
                </FormControl>
                <FormControl>
                  <FormControl.Label>Email (used if there&apos;s no mobile)</FormControl.Label>
                  <TextInput block type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" maxLength={80} />
                </FormControl>
                <FormControl>
                  <FormControl.Label>Job</FormControl.Label>
                  <Select block value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
                    {JOB_KINDS.map((k) => <Select.Option key={k.kind} value={k.kind}>{k.kind}</Select.Option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormControl.Label>Car</FormControl.Label>
                  <Select block value={f.car} onChange={(e) => setF({ ...f, car: e.target.value })}>
                    {CARS.map((c) => <Select.Option key={c} value={c}>{c}</Select.Option>)}
                  </Select>
                </FormControl>
              </div>
              <label className="check-row">
                <input type="checkbox" checked={f.declined} onChange={(e) => setF({ ...f, declined: e.target.checked })} />
                <span>Customer asked not to get messages<br /><span className="small muted">Records the customer&apos;s own choice. Skipping people you expect to be unhappy is review gating; every skip is counted on the dashboard.</span></span>
              </label>
              <div><Button type="submit" variant="primary" size="large" disabled={!d.ready}>Mark job complete</Button></div>
              <div aria-live="polite">{msg && <Flash variant={msg.ok ? "success" : "danger"}>{msg.text}</Flash>}</div>
            </form>
          </section>

          <section className="card" aria-labelledby="jobs-h">
            <h2 id="jobs-h" style={{ fontSize: "1.3rem" }}>Latest jobs</h2>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Latest jobs table">
              <table className="data">
                <thead><tr><th>Customer and job</th><th>Review request</th></tr></thead>
                <tbody>
                  {s && jobs.map((js) => {
                    const st = jobStatus(s, js)
                    return (
                      <tr key={js.job.id}>
                        <td><strong>{js.job.customer.name}</strong><div className="small muted">{js.job.kind}, {js.job.car} · done {whenLabel(js.completedAt)}</div></td>
                        <td><span className={`pill pill-${st.tone}`} style={{ whiteSpace: "normal" }}>{st.text}</span></td>
                      </tr>
                    )
                  })}
                  {!s && <tr><td colSpan={2} className="muted">Loading the sample garage…</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card" aria-labelledby="outbox-h">
            <h2 id="outbox-h" style={{ fontSize: "1.3rem" }}>Outbox</h2>
            <p className="small muted">Sandbox: messages appear here and are not sent. Open the links to act as the customer.</p>
            {outbox.length === 0 && <p className="muted">No messages yet.</p>}
            <ul className="stack" data-testid="outbox">
              {outbox.map((m) => (
                <li key={m.id}>
                  <div className="small muted" style={{ marginBottom: "0.3rem" }}>
                    <strong style={{ color: "#1d232a" }}>{m.channel === "sms" ? "Text" : "Email"} to {m.to}</strong> · {m.kind === "request" ? "review request" : m.kind === "follow_up" ? "follow-up" : "opt-out confirmation"} · {whenLabel(m.at)}
                  </div>
                  <div className={m.channel === "sms" ? "sms" : "email"}>{full(m.body)}</div>
                  {m.jobId && m.kind !== "opt_out_ack" && (
                    <div className="msg-links">
                      <Link className="btn btn-petrol" href={`/r/${m.jobId}`}>Open Google link as customer</Link>
                      <Link className="btn btn-outline" href={`/f/${m.jobId}`}>Open private link</Link>
                      {m.channel === "sms" && (
                        <Button size="large" onClick={() => { const r = d.act((st, now) => optOut(st, m.jobId!, "sms_stop", now)); if (!r.ok) setMsg({ ok: false, text: r.error }) }}>Reply STOP</Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card" aria-labelledby="log-h">
            <h2 id="log-h" style={{ fontSize: "1.3rem" }}>Event log</h2>
            <p className="small muted">Everything above is worked out from this log. Newest first.</p>
            <Timeline clipSidebar>
              {log.map((e, i) => {
                const Icon = ICON[e.t] ?? MailIcon
                return (
                  <Timeline.Item key={`${e.at}-${i}`} condensed>
                    <Timeline.Badge><Icon size={14} aria-hidden /></Timeline.Badge>
                    <Timeline.Body>
                      <span className="tabular small muted">{whenLabel(e.at)}</span> · {describe(e, s)}
                    </Timeline.Body>
                  </Timeline.Item>
                )
              })}
            </Timeline>
            <div style={{ marginTop: "0.8rem", display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
              <Button variant="danger" size="large" onClick={() => { d.reset(); setMsg(null) }} disabled={!d.ready}>Reset demo</Button>
              <span className="small muted">{d.visitorCount} event{d.visitorCount === 1 ? "" : "s"} from your visit, kept in this browser.</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
