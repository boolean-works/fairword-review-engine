/** UK local time. Europe/London switches between GMT and BST, so offsets come from Intl. */
export const TZ = "Europe/London"

export interface Local { y: number; m: number; d: number; h: number; min: number; dow: number }

const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" })
const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

// Intl is slow, and the engine asks the same questions thousands of times, so answers are cached by the minute.
const localCache = new Map<number, Local>()
const instantCache = new Map<string, number>()

export function toLocal(date: Date | number): Local {
  const key = Math.floor(+date / 60_000)
  const hit = localCache.get(key)
  if (hit) return { ...hit }
  const p = Object.fromEntries(fmt.formatToParts(new Date(key * 60_000)).map((x) => [x.type, x.value]))
  const l = { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, dow: DOW[p.weekday] }
  if (localCache.size > 50_000) localCache.clear()
  localCache.set(key, l)
  return { ...l }
}

function offsetMs(t: number) {
  const l = toLocal(t)
  return Date.UTC(l.y, l.m - 1, l.d, l.h, l.min) - Math.floor(t / 60_000) * 60_000
}

/** UK wall-clock time → instant. */
export function fromLocal(y: number, m: number, d: number, h = 0, min = 0): number {
  const guess = Date.UTC(y, m - 1, d, h, min)
  const key = String(guess)
  const hit = instantCache.get(key)
  if (hit !== undefined) return hit
  let t = guess - offsetMs(guess)
  const again = guess - offsetMs(t)
  if (again !== t) t = again
  if (instantCache.size > 50_000) instantCache.clear()
  instantCache.set(key, t)
  return t
}

export const HOUR = 3_600_000
export const MIN = 60_000
export const DAY = 86_400_000

export const dateKey = (l: Pick<Local, "y" | "m" | "d">) => `${l.y}-${String(l.m).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`
export const dayStart = (t: number) => { const l = toLocal(t); return fromLocal(l.y, l.m, l.d) }
export const addLocalDays = (t: number, n: number) => { const l = toLocal(t); return fromLocal(l.y, l.m, l.d + n, l.h, l.min) }

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function timeLabel(t: number) {
  const l = toLocal(t)
  const h = l.h % 12 === 0 ? 12 : l.h % 12
  return `${h}:${String(l.min).padStart(2, "0")}${l.h >= 12 ? "pm" : "am"}`
}
/** "Tue 2 Feb" */
export const dayLabel = (t: number) => { const l = toLocal(t); return `${DAYS[l.dow]} ${l.d} ${MONTHS[l.m - 1]}` }
/** "Tue 2 Feb, 10:30am" */
export const whenLabel = (t: number) => `${dayLabel(t)}, ${timeLabel(t)}`
export function relDay(t: number, now: number) {
  const a = dateKey(toLocal(t)), n = dateKey(toLocal(now)), tm = dateKey(toLocal(addLocalDays(now, 1)))
  return a === n ? "Today" : a === tm ? "Tomorrow" : dayLabel(t)
}
export function durationLabel(ms: number) {
  const m = Math.round(ms / MIN)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60), r = m % 60
  if (h < 48) return r ? `${h} h ${r} min` : `${h} h`
  return `${Math.round(h / 24)} days`
}
