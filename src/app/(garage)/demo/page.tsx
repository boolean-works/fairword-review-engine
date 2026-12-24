import type { Metadata } from "next"
import { DemoClient } from "./demo-client"

export const metadata: Metadata = {
  title: "Demo garage",
  description: "Mark a job complete at a sample Bristol garage and watch Fairword send one review request, one follow-up, and offer a private feedback option alongside the public Google link.",
}

export default function DemoPage() {
  return <DemoClient />
}
