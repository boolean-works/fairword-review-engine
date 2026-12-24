import type { Metadata } from "next"
import { DashboardClient } from "./dashboard-client"

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Requests sent, reviews received, share answered and average reply time, each counted from the event log with the formula shown.",
}

export default function DashboardPage() {
  return <DashboardClient />
}
