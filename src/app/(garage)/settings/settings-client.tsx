"use client"

import { Button, Flash, FormControl, TextInput, Textarea } from "@primer/react"
import { useState } from "react"
import { DEFAULT_TEMPLATES, lintTemplate, PLACEHOLDERS, render, type Templates } from "@/engine/templates"
import type { Job } from "@/engine/types"
import { PageTitle } from "@/components/ui"
import { DEFAULT_VOICE, useDemo, type Voice } from "@/lib/demo"

const FIELDS: { key: keyof Templates; label: string; channel: "sms" | "email" }[] = [
  { key: "sms1", label: "Text: first request", channel: "sms" },
  { key: "sms2", label: "Text: the one follow-up", channel: "sms" },
  { key: "email1", label: "Email: first request", channel: "email" },
  { key: "email2", label: "Email: the one follow-up", channel: "email" },
]
const SAMPLE: Job = { id: "j0", customer: { id: "c0", name: "Priya Shah", phone: "07700 900123", requestsOk: true }, kind: "full service", car: "Skoda Octavia", price: 239 }

function Editor({ k, label, channel, value, onChange }: { k: string; label: string; channel: "sms" | "email"; value: string; onChange: (v: string) => void }) {
  const issues = lintTemplate(value, channel)
  return (
    <section className="card" aria-labelledby={`${k}-h`}>
      <h2 id={`${k}-h`} style={{ fontSize: "1.15rem" }}>{label}</h2>
      <div className="grid-2">
        <FormControl>
          <FormControl.Label>Template</FormControl.Label>
          <Textarea block rows={channel === "sms" ? 6 : 10} value={value} onChange={(e) => onChange(e.target.value)} resize="vertical" />
        </FormControl>
        <div>
          <p className="small" style={{ fontWeight: 600, marginBottom: "0.35rem" }}>Preview</p>
          <div className={channel === "sms" ? "sms" : "email"}>{render(value, SAMPLE, { review: "https://g.page/r/…/review", feedback: "https://fairword.example/f/j0", channel, unsubscribe: "https://fairword.example/f/j0#stop" })}</div>
        </div>
      </div>
      <div className="stack" style={{ marginTop: "0.7rem" }} aria-live="polite">
        {issues.length === 0 && <Flash variant="success">Passes every check.</Flash>}
        {issues.map((i, n) => <Flash key={n} variant={i.level === "error" ? "danger" : "warning"}>{i.text}</Flash>)}
      </div>
    </section>
  )
}

export function SettingsClient() {
  const d = useDemo()
  const [draft, setDraft] = useState<Templates | null>(null)
  const [voice, setVoice] = useState<Voice | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const t = draft ?? d.templates
  const v = voice ?? d.voice
  const errors = FIELDS.flatMap((f) => lintTemplate(t[f.key], f.channel).filter((i) => i.level === "error"))

  return (
    <div className="wrap">
      <PageTitle eyebrow="Messages · Larkby Auto Care" title="What customers receive">
        One request after each job and one follow-up three days later. Every message carries the Google review link and the private feedback link side by side, plus an opt-out. The check below won&apos;t let you save wording that filters who reviews, offers anything for a review, or drops the link.
      </PageTitle>
      <p className="small muted">Placeholders: {PLACEHOLDERS.map((p) => <code key={p} style={{ marginRight: "0.4rem" }}>{p}</code>)}</p>
      <div className="stack" style={{ marginTop: "0.8rem" }}>
        {FIELDS.map((f) => <Editor key={f.key} k={f.key} label={f.label} channel={f.channel} value={t[f.key]} onChange={(val) => { setDraft({ ...t, [f.key]: val }); setSaved(null) }} />)}
      </div>
      <section className="card" aria-labelledby="voice-h" style={{ marginTop: "1rem" }}>
        <h2 id="voice-h" style={{ fontSize: "1.15rem" }}>Your voice for review replies</h2>
        <p className="small muted">Used when Claude drafts replies (if an API key is set). The template drafts use the sign-off.</p>
        <div className="stack">
          <FormControl>
            <FormControl.Label>Sign-off</FormControl.Label>
            <TextInput block value={v.signOff} onChange={(e) => { setVoice({ ...v, signOff: e.target.value }); setSaved(null) }} maxLength={80} />
          </FormControl>
          <FormControl>
            <FormControl.Label>How you write</FormControl.Label>
            <Textarea block rows={4} value={v.notes} onChange={(e) => { setVoice({ ...v, notes: e.target.value }); setSaved(null) }} maxLength={600} resize="vertical" />
          </FormControl>
        </div>
      </section>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center", marginTop: "1rem" }}>
        <Button variant="primary" size="large" disabled={!d.ready || errors.length > 0} onClick={() => { d.setTemplates(t); d.setVoice(v); setDraft(null); setVoice(null); setSaved("Saved in this browser. New messages use it from now on.") }}>Save messages</Button>
        <Button size="large" onClick={() => { setDraft(DEFAULT_TEMPLATES); setVoice(DEFAULT_VOICE); setSaved(null) }}>Restore defaults</Button>
        <span aria-live="polite" className="small">{errors.length > 0 ? <span style={{ color: "#a63a1f" }}>Fix the {errors.length === 1 ? "error" : `${errors.length} errors`} above to save.</span> : saved}</span>
      </div>
    </div>
  )
}
