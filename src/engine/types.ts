export type Channel = "sms" | "email"
export interface Customer { id: string; name: string; phone?: string; email?: string; /** Agreed at booking to one review request after the job (and could opt out then). */ requestsOk: boolean }
export interface Job { id: string; customer: Customer; kind: string; car: string; price: number }
export interface Link { label: string; href: string }
export interface Message { id: string; to: string; channel: Channel; kind: "request" | "follow_up" | "feedback_reply" | "opt_out_ack"; body: string; links: Link[]; jobId?: string }
export interface Review { id: string; author: string; rating: 1 | 2 | 3 | 4 | 5; text: string; source: "sample" | "google" | "demo"; jobId?: string }
export interface Feedback { id: string; jobId: string; text: string }

export type Ev = { at: number } & (
  | { t: "job_completed"; job: Job }
  | { t: "request_sent"; jobId: string; attempt: 1 | 2; channel: Channel; msgId: string }
  | { t: "request_skipped"; jobId: string; attempt: 1 | 2; reason: "no_consent" | "opted_out" | "no_contact" | "responded" }
  | { t: "link_opened"; jobId: string; which: "public" | "private" }
  | { t: "feedback_received"; feedback: Feedback }
  | { t: "feedback_updated"; feedbackId: string; status: "contacted" | "resolved" }
  | { t: "opted_out"; customerId: string; via: "sms_stop" | "email_unsubscribe" | "link" }
  | { t: "review_received"; review: Review }
  | { t: "draft_saved"; reviewId: string; text: string; source: "ai" | "template" | "owner"; model?: string }
  | { t: "reply_approved"; reviewId: string; text: string; posted: "sandbox" | "google" }
  | { t: "message"; msg: Message }
)
export type EvOf<T extends Ev["t"]> = Extract<Ev, { t: T }>
