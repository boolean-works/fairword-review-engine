import { GARAGE } from "./garage"
import type { Channel, Job } from "./types"

/**
 * Review request templates. The owner can edit them, but the linter refuses anything that gates the review link,
 * ties it to an incentive, or drops the opt-out, because those break Google's policy and UK/US consumer law.
 */
export interface Templates { sms1: string; sms2: string; email1: string; email2: string }

export const DEFAULT_TEMPLATES: Templates = {
  sms1: "Hi {first_name}, thanks for bringing your {car} to {garage} for the {job}. If you have a minute, a Google review helps other drivers find us: {review_link} Or tell us directly, good or bad: {feedback_link} {stop}",
  sms2: "Hi {first_name}, one last note from {garage}: if you'd like to review your {job}, here's the link: {review_link} Or tell us directly: {feedback_link} We won't ask again. {stop}",
  email1: "Hi {first_name},\n\nThanks for bringing your {car} to {garage} for the {job}.\n\nIf you have a minute, a Google review helps other drivers in {city} find us: {review_link}\n\nIf you'd rather tell us directly, good or bad, you can do that here and it comes straight to {owner}: {feedback_link}\n\n{owner}, {garage}\n\n{stop}",
  email2: "Hi {first_name},\n\nOne last note from {garage} about your {job}. If you'd like to leave a Google review, here's the link: {review_link}\n\nOr tell us directly: {feedback_link}\n\nWe won't ask again.\n\n{owner}\n\n{stop}",
}

export const PLACEHOLDERS = ["{first_name}", "{car}", "{job}", "{garage}", "{city}", "{owner}", "{review_link}", "{feedback_link}", "{stop}"] as const

/** Words that tie a review to a reward. Matched as whole words or phrases, case-insensitive. */
export const INCENTIVE = ["discount", "voucher", "coupon", "% off", "money off", "free", "prize", "prize draw", "draw", "win", "reward", "gift", "cashback", "points", "loyalty", "refund"]
/** Wording that only sends happy customers to Google, or steers unhappy ones away from it. */
export const GATING = ["if you're happy", "if you are happy", "if you were happy", "if you had a great", "if you had a good", "if you loved", "only if", "5 star", "5-star", "five star", "5 stars", "five stars", "unhappy? tell us", "not happy? tell us", "before you review", "before leaving a review", "instead of a review", "rather than a review", "tell us first", "contact us first", "talk to us first"]
/** Sales content turns a review request into direct marketing under PECR (ICO: market research with promotion is "sugging"). */
export const PROMO = ["book your next", "book now", "special offer", "offer", "deal", "sale", "upgrade", "% off", "save £"]

export interface Issue { level: "error" | "warning"; text: string }

const has = (text: string, phrase: string) => {
  const p = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  // Word boundaries only where the phrase itself starts or ends with a letter or digit ("10% off" still matches "% off").
  const pre = /^[a-z0-9]/i.test(phrase) ? "(^|[^a-z0-9])" : "", post = /[a-z0-9]$/i.test(phrase) ? "([^a-z0-9]|$)" : ""
  return new RegExp(`${pre}${p}${post}`, "i").test(text)
}

export function lintTemplate(text: string, channel: Channel): Issue[] {
  const out: Issue[] = []
  if (!text.includes("{review_link}")) out.push({ level: "error", text: "Every request has to include {review_link}. Sending the public link to only some customers is review gating, which Google prohibits." })
  if (!text.includes("{stop}")) out.push({ level: "error", text: "Every request needs {stop}, the opt-out line." })
  if (!text.includes("{feedback_link}")) out.push({ level: "warning", text: "No {feedback_link}: customers won't have a way to tell you something privately." })
  for (const w of INCENTIVE) if (has(text, w)) out.push({ level: "error", text: `"${w}" reads as an incentive. Rewards for reviews are against Google's policy and, unless disclosed, banned by the DMCC Act 2024 and the FTC's 2024 rule. Remove it.` })
  for (const w of GATING) if (has(text, w)) out.push({ level: "error", text: `"${w}" steers who leaves a public review. Ask everyone the same way.` })
  for (const w of PROMO) if (has(text, w) && !INCENTIVE.includes(w)) out.push({ level: "warning", text: `"${w}" is sales content. Keep review requests neutral: with promotion in them they count as direct marketing under PECR.` })
  const unknown = (text.match(/\{[a-z_]+\}/g) ?? []).filter((p) => !(PLACEHOLDERS as readonly string[]).includes(p))
  for (const p of new Set(unknown)) out.push({ level: "error", text: `${p} isn't a placeholder this template knows.` })
  if (channel === "sms") {
    const len = render(text, sampleJob(), { review: "https://g.page/r/XXXXXXXXXXXXXXXX/review", feedback: "https://fw.example/f/j0000", channel }).length
    if (len > 320) out.push({ level: "warning", text: `About ${len} characters: that's three or more SMS segments.` })
  }
  return out
}

/**
 * The customer's direct link to the Google review form. Google documents two sources for it: the share link in the
 * Business Profile ("Get more reviews"), and the Places API field googleMapsLinks.writeAReviewUri. When the owner pastes
 * either one, it's used as is. Otherwise the link is built from the Place ID in the widely used writereview format,
 * which works today but isn't in Google's documentation.
 */
export function reviewLink(placeId: string, shareUrl?: string) {
  if (shareUrl && /^https:\/\/(g\.page|www\.google\.com|google\.com|maps\.app\.goo\.gl|search\.google\.com)\//.test(shareUrl)) return shareUrl
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`
}

export function render(text: string, job: Job, links: { review: string; feedback: string; channel: Channel; unsubscribe?: string }) {
  const stop = links.channel === "sms" ? "Reply STOP to opt out." : `Don't want these emails? Unsubscribe: ${links.unsubscribe ?? "(link)"}`
  return text
    .replaceAll("{first_name}", job.customer.name.split(" ")[0])
    .replaceAll("{car}", job.car)
    .replaceAll("{job}", job.kind)
    .replaceAll("{garage}", GARAGE.name)
    .replaceAll("{city}", GARAGE.city)
    .replaceAll("{owner}", GARAGE.owner)
    .replaceAll("{review_link}", links.review)
    .replaceAll("{feedback_link}", links.feedback)
    .replaceAll("{stop}", stop)
}

function sampleJob(): Job {
  return { id: "j0", customer: { id: "c0", name: "Alex Example", phone: "07700 900000", requestsOk: true }, kind: "full service", car: "Vauxhall Corsa", price: 239 }
}
