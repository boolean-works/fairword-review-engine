import type { Metadata } from "next"
import { Suspense } from "react"
import { FeedbackClient } from "./feedback-client"

export const metadata: Metadata = { title: "How did we do?", robots: { index: false, follow: false } }

export function generateStaticParams() {
  return [{ id: "j1" }]
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={<div className="customer-page"><p className="muted">Loading…</p></div>}>
      <FeedbackClient />
    </Suspense>
  )
}
