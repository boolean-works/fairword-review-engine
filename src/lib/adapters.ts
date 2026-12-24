import { checkReply } from "@/engine/replies"
import type { Review } from "@/engine/types"

/**
 * Outside services. Each one turns on only when its own environment variables are set, and none of them has been
 * tested against a live account (marked unverified in the README). The public demo never calls them.
 */
const env = (k: string) => process.env[k]?.trim() || ""

export const adapters = {
  ai: () => !!env("ANTHROPIC_API_KEY"),
  sms: () => !!(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && (env("TWILIO_FROM") || env("TWILIO_MESSAGING_SERVICE_SID"))),
  email: () => !!(env("RESEND_API_KEY") && env("FAIRWORD_EMAIL_FROM")),
  gbp: () => !!(env("GBP_CLIENT_ID") && env("GBP_CLIENT_SECRET") && env("GBP_REFRESH_TOKEN") && env("GBP_ACCOUNT_ID") && env("GBP_LOCATION_ID")),
  placeId: () => !!env("FAIRWORD_PLACE_ID"),
}
export const status = () => Object.fromEntries(Object.entries(adapters).map(([k, f]) => [k, f()]))

/** The admin token guards every route that could reach a real customer. Compared in constant time. */
export function isAdmin(req: Request) {
  const want = env("FAIRWORD_ADMIN_TOKEN")
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  if (!want || got.length !== want.length) return false
  let diff = 0
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}

/** Only numbers and addresses listed in FAIRWORD_VERIFIED_RECIPIENTS can receive anything. */
export function verifiedRecipient(to: string) {
  const norm = (x: string) => x.toLowerCase().replace(/[\s()-]/g, "")
  return env("FAIRWORD_VERIFIED_RECIPIENTS").split(",").map(norm).filter(Boolean).includes(norm(to))
}

export async function sendSms(to: string, body: string) {
  const sid = env("TWILIO_ACCOUNT_SID")
  const form = new URLSearchParams({ To: to, Body: body })
  if (env("TWILIO_MESSAGING_SERVICE_SID")) form.set("MessagingServiceSid", env("TWILIO_MESSAGING_SERVICE_SID"))
  else form.set("From", env("TWILIO_FROM"))
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  })
  if (!r.ok) throw new Error(`Twilio ${r.status}`)
  return ((await r.json()) as { sid?: string }).sid ?? "sent"
}

export async function sendEmail(to: string, subject: string, text: string, unsubscribeUrl: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("FAIRWORD_EMAIL_FROM"), to: [to], subject, text, headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` } }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}`)
  return ((await r.json()) as { id?: string }).id ?? "sent"
}

// ---------- Google Business Profile ----------

async function gbpToken() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GBP_CLIENT_ID"), client_secret: env("GBP_CLIENT_SECRET"), refresh_token: env("GBP_REFRESH_TOKEN"), grant_type: "refresh_token" }),
  })
  if (!r.ok) throw new Error(`Google token ${r.status}`)
  return ((await r.json()) as { access_token: string }).access_token
}
const base = () => `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(env("GBP_ACCOUNT_ID"))}/locations/${encodeURIComponent(env("GBP_LOCATION_ID"))}`
const STARS = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 } as const
type StarRating = keyof typeof STARS | "STAR_RATING_UNSPECIFIED"

interface GbpReview { reviewId: string; reviewer?: { displayName?: string }; starRating?: StarRating; comment?: string; createTime?: string; reviewReply?: { comment?: string; updateTime?: string } }

/** Reviews without a star rating (STAR_RATING_UNSPECIFIED) are returned separately rather than given a made-up score. */
export async function listGoogleReviews(): Promise<{ reviews: (Review & { createTime?: string; replied: boolean })[]; unrated: GbpReview[] }> {
  const token = await gbpToken()
  const r = await fetch(`${base()}/reviews?pageSize=50`, { headers: { Authorization: `Bearer ${token}` } })
  if (!r.ok) throw new Error(`Google reviews ${r.status}`)
  const data = (await r.json()) as { reviews?: GbpReview[] }
  const all = data.reviews ?? []
  const rated = all.filter((g): g is GbpReview & { starRating: keyof typeof STARS } => !!g.starRating && g.starRating in STARS)
  return {
    reviews: rated.map((g) => ({
      id: g.reviewId, author: g.reviewer?.displayName ?? "Google user", rating: STARS[g.starRating], text: g.comment ?? "",
      source: "google" as const, createTime: g.createTime, replied: !!g.reviewReply?.comment,
    })),
    unrated: all.filter((g) => !rated.includes(g as never)),
  }
}

/** Called only from the approve endpoint, after the owner has read and approved the reply. */
export async function postGoogleReply(reviewId: string, text: string) {
  const blocking = checkReply(text).filter((i) => i.level === "error")
  if (blocking.length) throw new Error(blocking[0].text)
  const token = await gbpToken()
  const r = await fetch(`${base()}/reviews/${encodeURIComponent(reviewId)}/reply`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ comment: text }),
  })
  if (!r.ok) throw new Error(`Google reply ${r.status}`)
}
