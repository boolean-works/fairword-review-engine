"use client"

import { Button, Flash, FormControl, Textarea } from "@primer/react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { leaveFeedback, openLink, optOut } from "@/engine/engine"
import { GARAGE } from "@/engine/garage"
import { useDemo } from "@/lib/demo"

/**
 * The private link. It offers the public Google review and a private note to the owner side by side, with the same
 * weight: the private option is an extra, never a filter in front of the public one.
 */
export function FeedbackClient() {
  const { id } = useParams<{ id: string }>()
  const d = useDemo()
  const js = d.state?.jobs.get(id)
  const opened = useRef(false)
  const [text, setText] = useState("")
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!d.ready || !js || opened.current) return
    opened.current = true
    if (!js.opened.private) d.act((s, now) => openLink(s, id, "private", now))
  }, [d, js, id])

  if (!d.ready) return <div className="customer-page"><p className="muted">Loading the sample garage…</p></div>
  if (!js) return <div className="customer-page"><h1 style={{ fontSize: "1.7rem" }}>This link doesn&apos;t match a job</h1><p>It may be from before you reset the demo. <Link href="/demo">Go to the demo garage</Link>.</p></div>

  const first = js.job.customer.name.split(" ")[0]
  const stopped = d.state?.optedOut.has(js.job.customer.id)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = d.act((s, now) => leaveFeedback(s, id, text, now))
    if (r.ok) { setSent(true); setErr(null) } else setErr(r.error)
  }

  return (
    <div className="customer-page stack" style={{ maxWidth: 820 }}>
      <div>
        <div className="eyebrow">{GARAGE.name} · {GARAGE.area}, {GARAGE.city}</div>
        <h1 style={{ fontSize: "clamp(1.6rem, 5vw, 2.1rem)", margin: "0 0 0.5rem" }}>How was your {js.job.kind}, {first}?</h1>
        <p className="muted">Thanks for bringing your {js.job.car} in. Either option below is fine, or both.</p>
      </div>
      <div className="grid-2">
        <section className="choice" aria-labelledby="public-h">
          <h2 id="public-h">Leave a Google review</h2>
          <p className="small">Good or bad, a public review helps other drivers in {GARAGE.city} choose a garage.</p>
          <Link className="btn btn-petrol" href={`/r/${id}`}>Write a Google review</Link>
        </section>
        <section className="choice" aria-labelledby="private-h">
          <h2 id="private-h">Tell {GARAGE.owner} directly</h2>
          <p className="small">Goes straight to the owner. It doesn&apos;t replace a public review; you can still leave one.</p>
          {sent ? (
            <Flash variant="success">Thanks, {first}. {GARAGE.owner} has your message. You can still <Link href={`/r/${id}`}>leave a Google review</Link> as well.</Flash>
          ) : (
            <form onSubmit={submit} className="stack">
              <FormControl>
                <FormControl.Label>Your message</FormControl.Label>
                <Textarea block rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} resize="vertical" />
              </FormControl>
              <div><Button type="submit" size="large">Send to {GARAGE.owner}</Button></div>
              {err && <Flash variant="danger">{err}</Flash>}
            </form>
          )}
        </section>
      </div>
      <section id="stop" className="card" aria-labelledby="stop-h">
        <h2 id="stop-h" style={{ fontSize: "1.1rem" }}>No more messages</h2>
        {stopped ? <p style={{ margin: 0 }}>Done. {GARAGE.name} won&apos;t send you any more review requests.</p> : (
          <>
            <p className="small">Don&apos;t want the follow-up? This stops all review requests from {GARAGE.name}.</p>
            <Button size="large" onClick={() => d.act((s, now) => optOut(s, id, "link", now))}>Stop review requests</Button>
          </>
        )}
      </section>
    </div>
  )
}
