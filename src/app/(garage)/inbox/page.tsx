import type { Metadata } from "next"
import { InboxClient } from "./inbox-client"

export const metadata: Metadata = {
  title: "Inbox",
  description: "Every new review gets a reply drafted in the owner's voice, which the owner edits and approves. Private feedback lands in the same inbox.",
}

export default function InboxPage() {
  return <InboxClient />
}
