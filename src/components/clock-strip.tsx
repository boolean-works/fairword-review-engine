"use client"

import { ClockIcon } from "@primer/octicons-react"
import { agenda } from "@/engine/engine"
import { HOUR, whenLabel } from "@/engine/time"
import { useDemo } from "@/lib/demo"

/** The demo clock, on every garage page. Time only moves when the visitor presses a button. */
export function ClockStrip() {
  const d = useDemo()
  const next = d.state ? agenda(d.state).find((i) => i.at > d.now) ?? null : null
  return (
    <section aria-label="Demo clock" className="clock-strip">
      <div className="wrap inner">
        <span className="inline-flex items-center gap-2">
          <ClockIcon size={16} aria-hidden />
          <span className="label">DEMO CLOCK</span>
          <span className="time" data-testid="clock">{whenLabel(d.now)}</span>
        </span>
        <span className="inline-flex flex-wrap gap-2">
          <button type="button" className="strip-btn" onClick={() => d.moveTo(d.now + HOUR)} disabled={!d.ready}>+1 hour</button>
          <button type="button" className="strip-btn" onClick={() => d.moveTo(d.now + 24 * HOUR)} disabled={!d.ready}>+1 day</button>
          <button type="button" className="strip-btn" onClick={() => next && d.moveTo(next.at)} disabled={!d.ready || !next}>Next event</button>
        </span>
        {next && <span className="strip-next">Next: {next.label}, {whenLabel(next.at)}</span>}
      </div>
    </section>
  )
}
