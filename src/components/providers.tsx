"use client"

import { BaseStyles, ThemeProvider } from "@primer/react"
import type { ReactNode } from "react"

/** Primer's light theme; Fairword's palette sits on top of it through Primer's CSS variables in globals.css. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider colorMode="day" dayScheme="light" preventSSRMismatch>
      <BaseStyles className="fw-app">{children}</BaseStyles>
    </ThemeProvider>
  )
}
