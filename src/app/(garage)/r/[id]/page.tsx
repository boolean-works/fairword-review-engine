import type { Metadata } from "next"
import { Suspense } from "react"
import { GARAGE } from "@/engine/garage"
import { reviewLink } from "@/engine/templates"
import { ReviewLinkClient } from "./review-link-client"

export const metadata: Metadata = { title: "Google review link", robots: { index: false, follow: false } }

export function generateStaticParams() {
  return [{ id: "j1" }]
}

/** The tracked public link. With a real Place ID or share link configured, the button goes straight to Google's review form. */
export default function ReviewLinkPage() {
  const share = process.env.FAIRWORD_REVIEW_URL?.trim()
  const place = process.env.FAIRWORD_PLACE_ID?.trim()
  const url = reviewLink(place || GARAGE.placeId, share)
  return (
    <Suspense fallback={<div className="customer-page"><p className="muted">Loading…</p></div>}>
      <ReviewLinkClient url={url} live={!!(share || place)} />
    </Suspense>
  )
}
