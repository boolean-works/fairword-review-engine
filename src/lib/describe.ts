import type { State } from "@/engine/engine"
import type { Ev } from "@/engine/types"

const SKIP: Record<string, string> = {
  no_consent: "customer didn't agree to service messages",
  opted_out: "customer opted out",
  no_contact: "no phone or email on file",
  responded: "customer already opened the Google review link",
}
export const skipLabel = (r: string) => SKIP[r] ?? r

/** One plain sentence per event, for the event log. */
export function describe(e: Ev, s: State | null): string {
  const who = (jobId: string) => s?.jobs.get(jobId)?.job.customer.name ?? jobId
  switch (e.t) {
    case "job_completed": return `${e.job.customer.name}'s ${e.job.kind} (${e.job.car}) marked complete`
    case "request_sent": return `${e.attempt === 1 ? "Review request" : "Follow-up"} sent to ${who(e.jobId)} by ${e.channel === "sms" ? "text" : "email"}`
    case "request_skipped": return `${e.attempt === 1 ? "Review request" : "Follow-up"} for ${who(e.jobId)} not sent: ${skipLabel(e.reason)}`
    case "link_opened": return `${who(e.jobId)} opened the ${e.which === "public" ? "Google review" : "private feedback"} link`
    case "feedback_received": return `Private feedback from ${who(e.feedback.jobId)}`
    case "feedback_updated": return `Feedback ${e.feedbackId} marked ${e.status}`
    case "opted_out": return `Customer opted out (${e.via === "sms_stop" ? "replied STOP" : e.via === "link" ? "used the link in the message" : "unsubscribed"})`
    case "review_received": return `${e.review.rating}-star review from ${e.review.author} (${e.review.source})`
    case "draft_saved": return `Reply drafted for ${s?.reviews.get(e.reviewId)?.review.author ?? e.reviewId} (${e.source === "ai" ? "Claude" : e.source === "template" ? "template" : "owner"})`
    case "reply_approved": return `Owner approved a reply to ${s?.reviews.get(e.reviewId)?.review.author ?? e.reviewId} (${e.posted === "google" ? "posted to Google" : "sandbox: not posted"})`
    case "message": return `${e.msg.kind === "opt_out_ack" ? "Opt-out confirmation" : "Message"} to ${e.msg.to}`
  }
}
