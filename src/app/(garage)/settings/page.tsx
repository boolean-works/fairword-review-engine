import type { Metadata } from "next"
import { SettingsClient } from "./settings-client"

export const metadata: Metadata = {
  title: "Messages",
  description: "Edit the review request texts and emails. A built-in check refuses review gating, incentives, a missing Google link or a missing opt-out.",
}

export default function SettingsPage() {
  return <SettingsClient />
}
