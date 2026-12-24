import { GARAGE } from "./garage"
import type { Issue } from "./templates"

/**
 * Checks on a public reply before the owner can approve it. Errors block approval; warnings are shown beside the
 * editor. A public reply should never ask for a review to be changed, or expose the customer's details.
 */
const PHONE = /(?:\+44\s?|0)(?:\d\s?){9,10}/g
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const PLATE = /\b[A-Z]{2}[0-9]{2}\s?[A-Z]{3}\b/
const norm = (x: string) => x.replace(/\s+/g, "")

export function checkReply(text: string): Issue[] {
  const t = text.trim()
  const out: Issue[] = []
  if (t.length < 2) out.push({ level: "error", text: "The reply is empty." })
  if (new TextEncoder().encode(t).length > 4096) out.push({ level: "error", text: "Google limits replies to 4,096 bytes." })
  if (/\b(remove|delete|take down|change|update|edit|amend)\b[^.!?]{0,40}\b(review|rating|stars?)\b/i.test(t)) out.push({ level: "error", text: "Don't ask the reviewer to change or remove their review in a public reply." })
  for (const m of t.match(PHONE) ?? []) if (norm(m) !== norm(GARAGE.phone)) out.push({ level: "error", text: `"${m.trim()}" looks like a phone number that isn't the garage's. Don't publish a customer's details.` })
  for (const m of t.match(EMAIL) ?? []) if (m.toLowerCase() !== GARAGE.email) out.push({ level: "error", text: `"${m}" looks like an email address that isn't the garage's.` })
  if (PLATE.test(t.toUpperCase()) && PLATE.test(t)) out.push({ level: "error", text: "That looks like a number plate. Keep vehicle details out of public replies." })
  if (/£\s?\d/.test(t)) out.push({ level: "warning", text: "A price in a public reply can reveal what the customer paid." })
  if (/\b(discount|voucher|free|refund|money off|% off|compensation)\b/i.test(t)) out.push({ level: "warning", text: "Keep any goodwill offer private. Offered publicly, it can read as payment for changing the review." })
  if (/\b(fake|liar|lying|never (were|was) a customer)\b/i.test(t)) out.push({ level: "warning", text: "Accusing a reviewer publicly rarely helps. If a review is fake, report it to Google instead." })
  return out
}

const JOB_WORDS: [RegExp, string][] = [
  [/\bmot\b/i, "MOT"], [/\bbrake/i, "brakes"], [/\bclutch/i, "clutch"], [/\btyre/i, "tyres"], [/\bservice/i, "service"],
  [/\bair[- ]?con/i, "air-con"], [/\bdiagnos/i, "diagnostic check"],
]

/** The non-AI path: a rule-based draft by star rating, labelled as a template on screen. */
export function templateDraft(r: { author: string; rating: number; text: string }, signOff = `${GARAGE.owner}, ${GARAGE.name}`): string {
  const sign = signOff.trim() || `${GARAGE.owner}, ${GARAGE.name}`
  const first = r.author.split(" ")[0]
  const job = JOB_WORDS.find(([re]) => re.test(r.text))?.[1]
  if (r.rating >= 4) return `Thanks, ${first}. ${job ? `Glad the ${job} went well` : "Glad we could help"}, and thanks for taking the time to say so. See you next time.\n\n${sign}`
  if (r.rating === 3) return `Thanks for the honest review, ${first}. ${job ? `I'd like to hear more about the ${job} and` : "I'd like to hear more about"} what we could have done better. If you have a minute, please call me on ${GARAGE.phone}.\n\n${sign}`
  return `${first}, I'm sorry. That isn't the service we aim for, and I'd like to put it right. Please call me directly on ${GARAGE.phone} or email ${GARAGE.email} so we can talk it through.\n\n${sign}`
}
