"use client"

import { Banner, Button, Flash, FormControl, Label, SegmentedControl, Spinner, Textarea } from "@primer/react"
import { useState } from "react"
import { approveReply, saveDraft, updateFeedback, type FeedbackState, type ReviewState } from "@/engine/engine"
import { checkReply } from "@/engine/replies"
import { durationLabel, whenLabel } from "@/engine/time"
import { Stars } from "@/components/brand"
import { PageTitle, SourcePill } from "@/components/ui"
import { useDemo } from "@/lib/demo"

type DraftMeta = { source: "ai" | "template"; model?: string; aiOff?: boolean; aiError?: string; note?: string; privateFollowUp?: boolean }

function ReviewCard({ r }: { r: ReviewState }) {
  const d = useDemo()
  const [text, setText] = useState(r.draft?.text ?? "")
  const [meta, setMeta] = useState<DraftMeta | null>(r.draft ? { source: r.draft.source === "ai" ? "ai" : "template", model: r.draft.model } : null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const job = r.review.jobId ? d.state?.jobs.get(r.review.jobId)?.job : undefined
  const issues = text ? checkReply(text) : []
  const blocking = issues.filter((i) => i.level === "error")

  const draft = async () => {
    setBusy(true); setErr(null)
    try {
      const res = await fetch("/api/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ review: { author: r.review.author, rating: r.review.rating, text: r.review.text }, voice: d.voice }) })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error ?? "The draft didn't come back.")
      setText(j.text)
      setMeta({ source: j.source, model: j.model, aiOff: j.aiOff, aiError: j.aiError, note: j.note, privateFollowUp: j.privateFollowUp })
      d.act((s, now) => saveDraft(s, r.review.id, j.text, j.source, now, j.model))
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The draft didn't come back.")
    } finally { setBusy(false) }
  }
  const approve = () => {
    const res = d.act((s, now) => [...saveDraft(s, r.review.id, text, meta?.source === "ai" && text === r.draft?.text ? "ai" : "owner", now, meta?.model), ...approveReply(s, r.review.id, text, "sandbox", now)])
    if (!res.ok) setErr(res.error)
  }

  return (
    <article className="card" aria-label={`Review from ${r.review.author}`} data-testid="review">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem 0.7rem", alignItems: "center", marginBottom: "0.4rem" }}>
        <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{r.review.author}</h3>
        <Stars n={r.review.rating} />
        <SourcePill source={r.review.source} />
      </div>
      <p className="small muted" style={{ marginBottom: "0.5rem" }}>Received {whenLabel(r.receivedAt)}{job ? ` · after a ${job.kind}` : " · not linked to a request"}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{r.review.text || <em className="muted">Rating only, no text.</em>}</p>

      {r.reply ? (
        <div style={{ borderLeft: "4px solid #3a6b35", padding: "0.3rem 0 0.3rem 0.8rem", marginTop: "0.6rem" }}>
          <p className="small" style={{ marginBottom: "0.3rem" }}><strong>Your reply</strong> · approved {whenLabel(r.reply.at)}, {durationLabel(r.reply.at - r.receivedAt)} after the review · <span className="pill pill-neutral">{r.reply.posted === "google" ? "Posted to Google" : "Sandbox: not posted"}</span></p>
          <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{r.reply.text}</p>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: "0.6rem" }}>
          {!text && !busy && <div><Button variant="primary" size="large" onClick={draft} disabled={!d.ready}>Draft a reply</Button></div>}
          {busy && <p className="muted" role="status"><Spinner size="small" srText={null} /> Drafting…</p>}
          {meta?.aiOff && (
            <Banner variant="info" title="AI drafting is off on this deployment" description="This is Fairword's template draft, picked by star rating. With an Anthropic API key set, Claude drafts the reply in your voice instead. Either way, you edit it and approve it." hideTitle={false} />
          )}
          {meta?.aiError && <Banner variant="warning" title="Template draft" description={meta.aiError} />}
          {meta?.source === "ai" && (
            <p className="small"><Label variant="accent">Drafted by Claude{meta.model ? ` (${meta.model})` : ""}</Label>{meta.privateFollowUp && <> <Label variant="attention">Call this customer too</Label></>}{meta.note && <> <span className="muted">{meta.note}</span></>}</p>
          )}
          {(text || meta) && (
            <>
              <FormControl>
                <FormControl.Label>Reply to {r.review.author}</FormControl.Label>
                <Textarea block rows={6} value={text} onChange={(e) => setText(e.target.value)} resize="vertical" />
                <FormControl.Caption>Edit freely. Nothing posts until you approve it.</FormControl.Caption>
              </FormControl>
              {issues.map((i, k) => <Flash key={k} variant={i.level === "error" ? "danger" : "warning"}>{i.text}</Flash>)}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
                <Button variant="primary" size="large" onClick={approve} disabled={!!blocking.length || !text.trim()}>Approve reply</Button>
                <Button size="large" onClick={draft} disabled={busy}>Redraft</Button>
                <span className="small muted">Sandbox: approving records the reply here. It isn&apos;t posted to Google.</span>
              </div>
            </>
          )}
          {err && <Flash variant="danger">{err}</Flash>}
        </div>
      )}
    </article>
  )
}

function FeedbackCard({ f }: { f: FeedbackState }) {
  const d = useDemo()
  const js = d.state?.jobs.get(f.feedback.jobId)
  const c = js?.job.customer
  return (
    <article className="card" aria-label={`Private feedback from ${c?.name ?? "a customer"}`} data-testid="feedback">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem 0.7rem", alignItems: "center", marginBottom: "0.4rem" }}>
        <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{c?.name ?? "Customer"}</h3>
        <Label variant={f.status === "resolved" ? "success" : f.status === "contacted" ? "accent" : "attention"}>{f.status === "open" ? "Open" : f.status === "contacted" ? "Contacted" : "Resolved"}</Label>
      </div>
      <p className="small muted" style={{ marginBottom: "0.5rem" }}>Received {whenLabel(f.at)}{js ? ` · ${js.job.kind}, ${js.job.car}` : ""}{c?.phone ? ` · ${c.phone}` : c?.email ? ` · ${c.email}` : ""}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{f.feedback.text}</p>
      {f.status !== "resolved" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
          {f.status === "open" && <Button size="large" onClick={() => d.act((s, now) => updateFeedback(s, f.feedback.id, "contacted", now))}>Mark contacted</Button>}
          <Button size="large" onClick={() => d.act((s, now) => updateFeedback(s, f.feedback.id, "resolved", now))}>Mark resolved</Button>
        </div>
      )}
    </article>
  )
}

export function InboxClient() {
  const d = useDemo()
  const [tab, setTab] = useState(0)
  const [more, setMore] = useState(false)
  const s = d.state
  const reviews = s ? [...s.reviews.values()].sort((a, b) => b.receivedAt - a.receivedAt) : []
  const open = reviews.filter((r) => !r.reply)
  const done = reviews.filter((r) => r.reply)
  const feedback = s ? [...s.feedback.values()].sort((a, b) => (a.status === "resolved" ? 1 : 0) - (b.status === "resolved" ? 1 : 0) || b.at - a.at) : []
  const openFb = feedback.filter((f) => f.status !== "resolved").length

  return (
    <div className="wrap narrow">
      <PageTitle eyebrow="Inbox · Larkby Auto Care" title="Every review answered, by you">
        New reviews get a reply drafted in your voice. You edit it and approve it; nothing is ever posted on its own. Private feedback from customers lands here too.
      </PageTitle>
      <SegmentedControl className="seg" aria-label="Inbox view" onChange={setTab} fullWidth={{ narrow: true, regular: false }}>
        <SegmentedControl.Button selected={tab === 0}>{`Reviews (${open.length} to answer)`}</SegmentedControl.Button>
        <SegmentedControl.Button selected={tab === 1}>{`Private feedback (${openFb} open)`}</SegmentedControl.Button>
      </SegmentedControl>

      {!s && <p className="muted" style={{ marginTop: "1rem" }}>Loading the sample garage…</p>}
      {s && tab === 0 && (
        <div className="stack" style={{ marginTop: "1rem" }}>
          <h2 style={{ fontSize: "1.25rem", margin: 0 }}>To answer</h2>
          {open.length === 0 && <Flash variant="success">Every review has a reply. New ones appear here as the demo clock moves.</Flash>}
          {open.map((r) => <ReviewCard key={r.review.id} r={r} />)}
          <h2 style={{ fontSize: "1.25rem", marginTop: "1.6rem" }}>Answered</h2>
          {(more ? done : done.slice(0, 5)).map((r) => <ReviewCard key={r.review.id} r={r} />)}
          {!more && done.length > 5 && <div><Button size="large" onClick={() => setMore(true)}>Show all {done.length} answered reviews</Button></div>}
        </div>
      )}
      {s && tab === 1 && (
        <div className="stack" style={{ marginTop: "1rem" }}>
          <p className="small muted">Private feedback goes only to the owner. It never takes anyone off the public review list: the follow-up with the Google link still goes out unless they&apos;ve already opened it.</p>
          {feedback.length === 0 && <p className="muted">No private feedback yet.</p>}
          {feedback.map((f) => <FeedbackCard key={f.feedback.id} f={f} />)}
        </div>
      )}
    </div>
  )
}
