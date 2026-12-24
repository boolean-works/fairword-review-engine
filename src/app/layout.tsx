import "@primer/primitives/dist/css/primitives.css"
import "@primer/primitives/dist/css/functional/themes/light.css"
import type { Metadata, Viewport } from "next"
import { Bitter, Martian_Mono, Onest } from "next/font/google"
import { Footer, Header } from "@/components/chrome"
import { Providers } from "@/components/providers"
import { SITE } from "@/lib/site"
import "./globals.css"

const bitter = Bitter({ subsets: ["latin"], variable: "--font-bitter", display: "swap", weight: ["600", "700"] })
const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" })
const martian = Martian_Mono({ subsets: ["latin"], variable: "--font-martian", display: "swap", weight: ["400", "500"] })

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Fairword · Review engine for local service businesses", template: "%s · Fairword" },
  description: "One review request after every job, one follow-up, a private feedback option offered alongside the public Google link, and replies drafted in the owner's voice that the owner approves. No review gating, no incentives, nothing posted on its own.",
  openGraph: { type: "website", siteName: "Fairword", images: ["/og.png"] },
  icons: { icon: "/icon.svg" },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1d232a" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" data-color-mode="light" data-light-theme="light" data-dark-theme="dark" className={`${bitter.variable} ${onest.variable} ${martian.variable}`}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Providers>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  )
}
