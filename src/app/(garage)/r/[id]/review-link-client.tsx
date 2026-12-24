"use client"

import { Button, Flash, FormControl, Textarea } from "@primer/react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { openLink, receiveReview } from "@/engine/engine"
import { GARAGE } from "@/engine/garage"
import { Stars } from "@/components/brand"
import { useDemo } from "@/lib/demo"

export function ReviewLinkClient({ url, live }: { url: string; live: boolean }) {
  const { id } = useParams<{ id: string }>()
  const d = useDemo()
  const js = d.state?.jobs.get(id)
  const opened = useRef(false)
  const [stars, setStars] = useState(0)
  const [text, setText] = useState("")
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!d.ready || !js || opened.current) return
    opened.current = true
    if (!js.opened.public) d.act((s, now) => openLink(s, id, "public", now))
  }, [d, js, id])

  if (!d.ready) return <div className="customer-page"><p className="muted">Loading the sample garage…</p></div>
  if (!js) return <div className="customer-page"><h1 style={{ fontSize: "1.7rem" }}>This link doesn&apos;t match a job</h1><p>It may be from before you reset the demo. <Link href="/demo">Go to the demo garage</Link>.</p></div>

  const existing = [...(d.state?.reviews.values() ?? [])].find((r) => r.review.jobId === id)
  const first = js.job.customer.name.split(" ")[0]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!stars) return setErr("Pick a star rating first.")
    const r = d.act((s, now) => receiveReview(s, { author: js.job.customer.name, rating: stars as 1, text: text.trim(), source: "demo", jobId: id }, now))
    setErr(r.ok ? null : r.error)
  }

  return (
    <div className="customer-page stack">
      <div>
        <div className="eyebrow">What {first} sees after tapping the Google link</div>
        <h1 style={{ fontSize: "clamp(1.6rem, 5vw, 2.1rem)", margin: "0 0 0.6rem" }}>Google&apos;s review form for {GARAGE.name}</h1>
      </div>
      <section className="card">
        <p>{live ? "This link opens Google's review form for the business straight away:" : "For a real business, this link opens Google's review form straight away. It's built from the business's Place ID, or uses the share link from its Business Profile:"}</p>
        <p className="mono" style={{ overflowWrap: "anywhere", background: "#f2f0ea", padding: "0.5rem 0.6rem", borderRadius: 6 }}>{url}</p>
        {live ? <a className="btn btn-petrol" href={url} rel="noopener">Continue to Google</a> : <p className="small muted" style={{ margin: 0 }}>{GARAGE.name} is fictional and has no Google listing, so the demo stops here. The visit was counted as an opened link.</p>}
      </section>

      <section className="card" aria-labelledby="write-h">
        <h2 id="write-h" style={{ fontSize: "1.2rem" }}>Write the review {first} might leave</h2>
        <p className="small muted">Demo only: it goes into the garage&apos;s inbox labelled &ldquo;written in this demo&rdquo;, stays in your browser and is never posted anywhere.</p>
        {existing ? (
          <Flash variant="success">
            <Stars n={existing.review.rating} /> review added to the inbox. <Link href="/inbox">Answer it in the inbox</Link>.
          </Flash>
        ) : (
          <form onSubmit={submit} className="stack">
            <fieldset>
              <legend style={{ fontWeight: 600, marginBottom: "0.3rem" }}>Rating</legend>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem 1rem" }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="check-row" style={{ alignItems: "center" }}>
                    <input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} />
                    <span>{n} star{n > 1 ? "s" : ""}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <FormControl>
              <FormControl.Label>Review</FormControl.Label>
              <Textarea block rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} resize="vertical" placeholder="What was the visit like?" />
            </FormControl>
            <div><Button type="submit" variant="primary" size="large">Add demo review</Button></div>
            {err && <Flash variant="danger">{err}</Flash>}
          </form>
        )}
      </section>
    </div>
  )
}
