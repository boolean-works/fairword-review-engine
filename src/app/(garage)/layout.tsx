import type { ReactNode } from "react"
import { ClockStrip } from "@/components/clock-strip"
import { DemoProvider } from "@/lib/demo"

export default function GarageLayout({ children }: { children: ReactNode }) {
  return (
    <DemoProvider>
      <div className="sample-bar">
        <div className="wrap">
          <p style={{ margin: 0, padding: "0.55rem 0", fontSize: "0.95rem" }}>
            <strong>Sample garage.</strong> Larkby Auto Care in Bedminster, Bristol is fictional, and so are its customers and their reviews. Messages go to an on-screen outbox and replies are approved in sandbox mode: nothing is sent or posted.
          </p>
        </div>
      </div>
      <ClockStrip />
      {children}
    </DemoProvider>
  )
}
