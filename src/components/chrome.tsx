"use client"

import { ThreeBarsIcon, XIcon } from "@primer/octicons-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense, useState } from "react"
import { BrandMark } from "./brand"

const NAV = [
  { href: "/demo", label: "Demo garage" },
  { href: "/inbox", label: "Inbox" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/settings", label: "Messages" },
  { href: "/how-it-works", label: "How it works" },
]

function NavLinks({ current, onPick }: { current?: string; onPick?: () => void }) {
  return NAV.map((n) => (
    <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined} onClick={onPick}>{n.label}</Link>
  ))
}
function CurrentNav({ onPick }: { onPick?: () => void }) {
  const path = usePathname()
  return <NavLinks current={path} onPick={onPick} />
}

/** The highlighted link needs the path, which is only known per request, so it sits in its own Suspense boundary. */
export function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="site-header">
      <div className="wrap bar">
        <Link href="/" className="brand" aria-label="Fairword home"><BrandMark />Fairword</Link>
        <nav className="site-nav" aria-label="Main">
          <Suspense fallback={<NavLinks />}><CurrentNav /></Suspense>
        </nav>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
          {open ? <XIcon size={18} aria-hidden /> : <ThreeBarsIcon size={18} aria-hidden />}Menu
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" className="mobile-nav wrap" aria-label="Main (mobile)">
          <Suspense fallback={<NavLinks onPick={() => setOpen(false)} />}><CurrentNav onPick={() => setOpen(false)} /></Suspense>
        </nav>
      )}
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p style={{ margin: "0 0 0.4rem" }}>Fairword is a Boolean Works product · <a href="https://booleanworks.com">booleanworks.com</a></p>
        <p style={{ margin: 0 }}>Business details shown are sample content. Larkby Auto Care and its customers are fictional; reviews marked &ldquo;sample&rdquo; were written for this demo.</p>
      </div>
    </footer>
  )
}
