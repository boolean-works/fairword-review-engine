import type { ReactNode } from "react"

export function Stat({ value, label, how, testId }: { value: ReactNode; label: string; how?: ReactNode; testId?: string }) {
  return (
    <div className="stat">
      <div className="value" data-testid={testId}>{value}</div>
      <div className="label">{label}</div>
      {how && <div className="how">{how}</div>}
    </div>
  )
}

export function SourcePill({ source }: { source: "sample" | "google" | "demo" }) {
  if (source === "sample") return <span className="pill pill-sample">Sample review</span>
  if (source === "demo") return <span className="pill pill-demo">Written in this demo</span>
  return <span className="pill pill-google">Google</span>
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div style={{ padding: "1.6rem 0 1rem" }}>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h1 style={{ fontSize: "clamp(1.8rem, 4.2vw, 2.5rem)", margin: "0 0 0.6rem" }}>{title}</h1>
      {children && <div className="muted" style={{ maxWidth: "72ch" }}>{children}</div>}
    </div>
  )
}

export const pct = (x: number) => `${Math.round(x * 100)}%`
export const hours = (h: number | null) => (h === null ? "–" : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`)
