"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { DEMO_START } from "@/engine/garage"
import { advance, fold, RuleError, run, type State } from "@/engine/engine"
import type { Ev } from "@/engine/types"
import { DEFAULT_TEMPLATES, type Templates } from "@/engine/templates"
import { SEED_VERSION } from "@/engine/version"

/**
 * The demo runs in the browser: the sample history (built on the server from the same engine) plus whatever this
 * visitor does, kept in localStorage with their message templates and reply voice. The clock only moves when the visitor moves it.
 */
type SeedFile = { v: string; events: Ev[]; start: number; end: number; from: number }
export interface Voice { signOff: string; notes: string }
export const DEFAULT_VOICE: Voice = { signOff: "Dan, Larkby Auto Care", notes: "Plain and friendly, like talking to someone at the counter. Short sentences. No exclamation marks, no corporate phrases. Thank people by first name. If something went wrong, own it and give the direct number." }
type Saved = { v: string; clock: number; visitor: Ev[]; templates?: Templates; voice?: Voice }
const KEY = "fairword-demo"

let seedPromise: Promise<SeedFile> | null = null
const loadSeed = () => (seedPromise ??= fetch("/sample-history.json").then((r) => { if (!r.ok) throw new Error(`sample history ${r.status}`); return r.json() as Promise<SeedFile> }))

export type ActResult = { ok: true; events: Ev[] } | { ok: false; error: string }

export interface Demo {
  ready: boolean
  failed: boolean
  state: State | null
  events: Ev[]
  seedFrom: number
  now: number
  visitorCount: number
  version: number
  templates: Templates
  voice: Voice
  setTemplates: (t: Templates) => void
  setVoice: (v: Voice) => void
  act: (cmd: (s: State, now: number) => Ev[]) => ActResult
  moveTo: (t: number) => Ev[]
  reset: () => void
}

const Ctx = createContext<Demo | null>(null)

type World = { seed: SeedFile; state: State; log: Ev[]; visitor: Ev[]; clock: number; templates: Templates; voice: Voice }
type Snap = Pick<Demo, "state" | "events" | "seedFrom" | "now" | "visitorCount" | "version" | "templates" | "voice">

export function DemoProvider({ children }: { children: ReactNode }) {
  // The world is mutable and lives in a ref; React renders from a snapshot taken after every change.
  const world = useRef<World | null>(null)
  const [snap, setSnap] = useState<Snap | null>(null)
  const [failed, setFailed] = useState(false)

  const publish = useCallback(() => {
    const x = world.current
    if (!x) return
    try { localStorage.setItem(KEY, JSON.stringify({ v: SEED_VERSION, clock: x.clock, visitor: x.visitor, templates: x.templates, voice: x.voice } satisfies Saved)) } catch { /* private mode or full: the demo still works for this visit */ }
    setSnap((p) => ({ state: x.state, events: x.log, seedFrom: x.seed.from, now: x.clock, visitorCount: x.visitor.length, version: (p?.version ?? 0) + 1, templates: x.templates, voice: x.voice }))
  }, [])

  useEffect(() => {
    let live = true
    loadSeed().then((seed) => {
      if (!live) return
      let saved: Saved | null = null
      try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null") } catch { saved = null }
      if (!saved || saved.v !== SEED_VERSION || seed.v !== SEED_VERSION) saved = null
      const log = [...seed.events, ...(saved?.visitor ?? [])]
      const templates = { ...DEFAULT_TEMPLATES, ...(saved?.templates ?? {}) }
      world.current = { seed, state: fold(log, templates), log, visitor: [...(saved?.visitor ?? [])], clock: saved?.clock ?? DEMO_START, templates, voice: { ...DEFAULT_VOICE, ...(saved?.voice ?? {}) } }
      publish()
    }, () => live && setFailed(true))
    return () => { live = false }
  }, [publish])

  const act = useCallback((cmd: (s: State, now: number) => Ev[]): ActResult => {
    const x = world.current
    if (!x) return { ok: false, error: "The sample garage is still loading." }
    try {
      const evs = run(x.state, x.log, cmd(x.state, x.clock), x.clock)
      x.visitor.push(...evs)
      publish()
      return { ok: true, events: evs }
    } catch (e) {
      if (e instanceof RuleError) return { ok: false, error: e.message }
      console.error(e)
      return { ok: false, error: "Something went wrong. Try resetting the demo." }
    }
  }, [publish])

  const moveTo = useCallback((t: number) => {
    const x = world.current
    if (!x || t <= x.clock) return []
    const evs = advance(x.state, t, x.log)
    x.visitor.push(...evs)
    x.clock = t
    publish()
    return evs
  }, [publish])

  const setTemplates = useCallback((t: Templates) => {
    const x = world.current
    if (!x) return
    x.templates = t
    x.state.templates = t
    publish()
  }, [publish])

  const setVoice = useCallback((v: Voice) => {
    const x = world.current
    if (!x) return
    x.voice = v
    publish()
  }, [publish])

  const reset = useCallback(() => {
    const x = world.current
    if (!x) { try { localStorage.removeItem(KEY) } catch { /* ignore */ } return }
    x.log = [...x.seed.events]
    x.templates = DEFAULT_TEMPLATES
    x.voice = DEFAULT_VOICE
    x.state = fold(x.log, x.templates)
    x.visitor = []
    x.clock = DEMO_START
    publish()
    try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  }, [publish])

  const value: Demo = {
    ready: !!snap, failed, state: snap?.state ?? null, events: snap?.events ?? [], seedFrom: snap?.seedFrom ?? DEMO_START, now: snap?.now ?? DEMO_START,
    visitorCount: snap?.visitorCount ?? 0, version: snap?.version ?? 0, templates: snap?.templates ?? DEFAULT_TEMPLATES, voice: snap?.voice ?? DEFAULT_VOICE,
    setTemplates, setVoice, act, moveTo, reset,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDemo() {
  const d = useContext(Ctx)
  if (!d) throw new Error("useDemo outside DemoProvider")
  return d
}
