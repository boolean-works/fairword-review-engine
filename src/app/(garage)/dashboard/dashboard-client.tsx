"use client"

import { stats, type Week } from "@/engine/stats"
import { dayLabel, dayStart, DAY, whenLabel } from "@/engine/time"
import { Stars } from "@/components/brand"
import { hours, PageTitle, pct, Stat } from "@/components/ui"
import { useDemo } from "@/lib/demo"
import { skipLabel } from "@/lib/describe"

const SERIES = [
  { key: "requests", label: "Requests sent", color: "#0e5a73" },
  { key: "reviews", label: "Reviews received", color: "#3a6b35" },
  { key: "replies", label: "Replies approved", color: "#6d5a8c" },
] as const

function WeekChart({ weeks }: { weeks: Week[] }) {
  const W = 640, H = 230, pad = { l: 34, r: 8, t: 10, b: 30 }
  const max = Math.max(10, ...weeks.flatMap((w) => SERIES.map((x) => w[x.key])))
  const step = Math.ceil(max / 4 / 5) * 5
  const top = step * 4
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top)
  const gw = (W - pad.l - pad.r) / Math.max(1, weeks.length)
  const bw = Math.min(26, (gw - 14) / SERIES.length)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars" aria-hidden="true" style={{ maxHeight: 260 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={pad.l} x2={W - pad.r} y1={y(i * step)} y2={y(i * step)} stroke="#e3e0d7" />
          <text x={pad.l - 6} y={y(i * step) + 4} textAnchor="end">{i * step}</text>
        </g>
      ))}
      {weeks.map((w, i) => {
        const x0 = pad.l + i * gw + (gw - bw * SERIES.length) / 2
        return (
          <g key={w.start}>
            {SERIES.map((sr, j) => <rect key={sr.key} x={x0 + j * bw} y={y(w[sr.key])} width={bw - 3} height={Math.max(0, y(0) - y(w[sr.key]))} rx="2" fill={sr.color} />)}
            <text x={pad.l + i * gw + gw / 2} y={H - 9} textAnchor="middle">{dayLabel(w.start).replace(/^\w+ /, "")}{w.partial ? " (so far)" : ""}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function DashboardClient() {
  const d = useDemo()
  if (!d.state) return <div className="wrap"><PageTitle eyebrow="Dashboard" title="Measured from the event log">Loading the sample garage…</PageTitle></div>
  const to = d.now
  const from = dayStart(to - 28 * DAY)
  const st = stats(d.events, from, to)
  const skipped = Object.entries(st.requests.skipped).sort((a, b) => b[1] - a[1])
  return (
    <div className="wrap">
      <PageTitle eyebrow="Dashboard · Larkby Auto Care" title="Measured from the event log">
        The 28 days to {whenLabel(to)} on the demo clock. Every figure is a count over the same events the demo shows, and each says how it&apos;s worked out. <span className="pill pill-sample" style={{ whiteSpace: "normal" }}>Sample garage: scripted customers, real engine, not a client result</span>
      </PageTitle>

      <div className="grid-4">
        <Stat testId="requests" value={st.requests.first + st.requests.followUp} label="Review requests sent" how={`${st.requests.first} first requests + ${st.requests.followUp} follow-ups.`} />
        <Stat testId="reviews" value={st.reviews.received} label="Reviews received" how={`${st.reviews.fromSample} sample${st.reviews.fromDemo ? `, ${st.reviews.fromDemo} written in your visit` : ""}${st.reviews.fromGoogle ? `, ${st.reviews.fromGoogle} from Google` : ""}.`} />
        <Stat testId="answered" value={pct(st.replies.answeredShare)} label="Reviews answered" how="Reviews received in the window that now have an approved reply." />
        <Stat testId="reply-time" value={hours(st.replies.avgHours)} label="Average reply time" how={`Approval time minus review time, for the ${st.replies.approved} replies approved in the window. Median ${hours(st.replies.medianHours)}.`} />
        <Stat value={pct(st.reviewRate)} label="Reviews per first request" how="Reviews received ÷ first requests sent. Approximate: Google doesn't say which request led to which review, and some reviews come unprompted." />
        <Stat value={st.reviews.received ? st.reviews.average.toFixed(2) : "–"} label="Average rating" how="Mean star rating of reviews received in the window." />
        <Stat value={st.feedback.received} label="Private feedback received" how={`${st.feedback.resolved} resolved, ${st.feedback.openNow} still open. Median time to first contact ${hours(st.feedback.medianFirstResponseHours)}.`} />
        <Stat value={st.optOuts} label="Opt-outs" how="STOP replies and email unsubscribes. They get no further requests." />
      </div>

      <div className="split" style={{ marginTop: "1.4rem" }}>
        <section className="card" aria-labelledby="weeks-h">
          <h2 id="weeks-h" style={{ fontSize: "1.25rem" }}>Week by week</h2>
          <WeekChart weeks={st.weeks} />
          <div className="legend" aria-hidden="true">{SERIES.map((sr) => <span key={sr.key} style={{ ["--c" as string]: sr.color }}>{sr.label}</span>)}</div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Week by week figures" style={{ marginTop: "0.8rem" }}>
            <table className="data">
              <thead><tr><th>Week from</th>{SERIES.map((sr) => <th key={sr.key} className="num">{sr.label}</th>)}</tr></thead>
              <tbody>{st.weeks.map((w) => <tr key={w.start}><td>{dayLabel(w.start)}{w.partial ? " (so far)" : ""}</td>{SERIES.map((sr) => <td key={sr.key} className="num">{w[sr.key]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>

        <div className="stack">
          <section className="card" aria-labelledby="stars-h">
            <h2 id="stars-h" style={{ fontSize: "1.25rem" }}>Ratings received</h2>
            <ul>
              {[5, 4, 3, 2, 1].map((n) => {
                const c = st.reviews.byStars[n - 1]
                return (
                  <li key={n} style={{ display: "grid", gridTemplateColumns: "8.5rem 1fr 2.2rem", alignItems: "center", gap: "0.6rem", padding: "0.2rem 0" }}>
                    <Stars n={n} />
                    <span style={{ background: "#efede6", borderRadius: 4, height: 10, display: "block" }}><span style={{ display: "block", height: 10, borderRadius: 4, background: "#0e5a73", width: `${st.reviews.received ? (c / st.reviews.received) * 100 : 0}%` }} /></span>
                    <span className="tabular" style={{ textAlign: "right" }}>{c}</span>
                  </li>
                )
              })}
            </ul>
            <p className="small muted" style={{ marginTop: "0.6rem", marginBottom: 0 }}>Low ratings are answered like any other. Fairword never hides, delays or filters a review.</p>
          </section>
          <section className="card" aria-labelledby="skips-h">
            <h2 id="skips-h" style={{ fontSize: "1.25rem" }}>Requests not sent, and why</h2>
            {skipped.length === 0 ? <p className="muted">None in this window.</p> : (
              <table className="data">
                <thead><tr><th>Reason</th><th className="num">Count</th></tr></thead>
                <tbody>{skipped.map(([k, v]) => <tr key={k}><td>{skipLabel(k)}</td><td className="num">{v}</td></tr>)}</tbody>
              </table>
            )}
            <p className="small muted" style={{ marginTop: "0.6rem", marginBottom: 0 }}>Every completed job gets a request unless the customer opted out or asked not to be contacted. Follow-ups are skipped only for customers who already opened the Google link. Private feedback never stops a follow-up.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
