/**
 * Screenshots and cover images, from a running site.
 *   BASE_URL=https://fairword-review-engine.vercel.app pnpm shots
 *   pnpm shots compose     (re-compose covers from existing screenshots)
 */
import { chromium, type Browser, type BrowserContextOptions, type Page } from "@playwright/test"
import { copyFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3996"
const HOST = "fairword-review-engine.vercel.app"
const ROOT = process.cwd()
const OUT = path.join(ROOT, "screenshots")
const UPWORK = path.join(ROOT, "upwork")

async function go(page: Page, url: string) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { level: 1 }).first().waitFor()
  await page.waitForLoadState("networkidle").catch(() => {})
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
}
const ready = (page: Page) => page.getByRole("button", { name: "+1 hour" }).first().waitFor({ state: "visible" }).then(() => page.waitForFunction(() => !document.querySelector(".clock-strip button[disabled]")))
const shot = async (page: Page, name: string) => { await page.mouse.move(0, 0); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log("  ✓", name) }
async function scrollTo(page: Page, selector: string, offset = 24) {
  await page.locator(selector).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), offset)
  await page.waitForTimeout(300)
}

/** Reset, complete one job, and move the clock until its review request is in the outbox. Returns the job id. */
async function newJob(page: Page, name: string) {
  await go(page, "/demo")
  await ready(page)
  await page.getByRole("button", { name: "Reset demo" }).click()
  await page.getByLabel("Customer name").fill(name)
  await page.getByRole("button", { name: "Mark job complete" }).click()
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "+1 hour" }).click()
  const href = await page.getByTestId("outbox").locator("li").filter({ hasText: `Text to ${name}` }).getByRole("link", { name: "Open private link" }).getAttribute("href")
  return href!.split("/").pop()!
}

async function lowReview(page: Page, id: string) {
  await go(page, `/r/${id}`)
  await ready(page)
  await page.getByLabel("2 stars").check()
  await page.getByLabel("Review", { exact: true }).fill("Car was ready two hours after they said and nobody rang to tell me. The work itself seems fine.")
  await page.getByRole("button", { name: "Add demo review" }).click()
  await go(page, "/inbox")
  await ready(page)
  const card = page.getByTestId("review").filter({ hasText: "Car was ready two hours after" })
  await card.getByRole("button", { name: "Draft a reply" }).click()
  await card.getByText("AI drafting is off").waitFor()
  return card
}

async function desktop(browser: Browser) {
  console.log("desktop")
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "desktop-home")
  const id = await newJob(page, "Ellie Morgan")
  await scrollTo(page, "#complete-h", 120)
  await shot(page, "desktop-demo")
  await scrollTo(page, "#outbox-h", 84)
  await shot(page, "desktop-outbox")
  await go(page, `/f/${id}`)
  await ready(page)
  await page.getByLabel("Your message").fill("Thanks for squeezing me in. One thing: the invoice came to more than the quote and nobody mentioned it.")
  await shot(page, "desktop-feedback")
  const card = await lowReview(page, id)
  await card.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 84))
  await page.waitForTimeout(300)
  await shot(page, "desktop-inbox-draft")
  await go(page, "/settings")
  await ready(page)
  await page.getByLabel("Template").first().fill("Hi {first_name}, if you're happy with your {job}, leave us 5 stars and get 10% off your next MOT: {review_link} {stop}")
  await scrollTo(page, "#sms1-h", 100)
  await shot(page, "desktop-settings-check")
  await go(page, "/demo")
  await ready(page)
  await page.getByRole("button", { name: "Reset demo" }).click()
  await go(page, "/dashboard")
  await ready(page)
  await shot(page, "desktop-dashboard")
  await go(page, "/how-it-works")
  await scrollTo(page, "h2:text('The rules')", 16)
  await shot(page, "desktop-rules")
  await ctx.close()
}

const phoneCtx: BrowserContextOptions = {
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
}

async function mobile(browser: Browser) {
  console.log("mobile")
  const ctx = await browser.newContext(phoneCtx)
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "mobile-home")
  const id = await newJob(page, "Ellie Morgan")
  await scrollTo(page, "#outbox-h", 150)
  await shot(page, "mobile-outbox")
  await go(page, `/f/${id}`)
  await ready(page)
  await scrollTo(page, "h1", 170)
  await shot(page, "mobile-feedback")
  const card = await lowReview(page, id)
  await card.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 150))
  await page.waitForTimeout(300)
  await shot(page, "mobile-inbox-draft")
  await go(page, "/demo")
  await ready(page)
  await page.getByRole("button", { name: "Reset demo" }).click()
  await go(page, "/dashboard")
  await ready(page)
  await scrollTo(page, ".grid-4", 150)
  await shot(page, "mobile-dashboard")
  await ctx.close()
}

async function compose(browser: Browser) {
  console.log("compose")
  const html = pathToFileURL(path.join(ROOT, "scripts", "cover.html")).href
  const frame = (shot: string, code: string, title: string, sub: string, out: string, url: string) =>
    ({ mode: "frame", out: path.join(UPWORK, out), w: 1600, h: 1200, q: { shot, code, title, sub, url: `${HOST}${url}` } })
  const jobs: { mode: string; out: string; w: number; h: number; q?: Record<string, string> }[] = [
    { mode: "cover", out: path.join(OUT, "cover.png"), w: 1600, h: 1200 },
    { mode: "og", out: path.join(ROOT, "public", "og.png"), w: 1200, h: 630 },
    frame("desktop-outbox", "02", "Every customer gets the same request: the Google link and a private line, side by side",
      "Two hours after the job, inside 9am to 7pm, with one follow-up three days later unless they've opened the Google link. Sandbox outbox: nothing is sent.", "02-request.png", "/demo"),
    frame("desktop-feedback", "03", "A private line to the owner, offered next to the public review, never instead of it",
      "Complaints reach the owner with the customer's details, and they never take anyone off the public follow-up, as UK guidance on review gating requires.", "03-private-feedback.png", "/f"),
    frame("desktop-inbox-draft", "04", "Every review answered: a reply drafted in the owner's voice, approved by the owner",
      "Claude drafts it when an API key is set; otherwise a labelled template does. A check blocks replies that leak customer details or ask for a review to change.", "04-reply.png", "/inbox"),
    frame("desktop-dashboard", "05", "Requests, reviews, answer rate and reply time, counted from the event log",
      "Each figure shows its formula. The sample history is simulated customers run through the real engine, labelled on the page, not a client result.", "05-dashboard.png", "/dashboard"),
    { mode: "phones", out: path.join(UPWORK, "06-mobile.png"), w: 1600, h: 1200,
      q: { shots: "mobile-outbox,mobile-feedback,mobile-inbox-draft", code: "06", title: "Built for the phone the owner already carries",
        sub: "The outbox, the customer's private feedback page and the reply editor, all at 390px with 44px tap targets." } },
    frame("desktop-settings-check", "07", "The message check refuses review gating and incentives",
      "Wording that only invites happy customers, or offers anything for a review, can't be saved. Based on Google's policy, the DMCC Act 2024, CMA guidance and the FTC rule.", "07-message-check.png", "/settings"),
  ]
  for (const job of jobs) {
    const ctx = await browser.newContext({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.goto(`${html}?${new URLSearchParams({ mode: job.mode, ...(job.q ?? {}) })}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every((i) => i.complete))
    await page.waitForTimeout(500)
    await page.screenshot({ path: job.out })
    await ctx.close()
    console.log("  ✓", path.relative(ROOT, job.out))
  }
  await copyFile(path.join(OUT, "cover.png"), path.join(UPWORK, "01-cover.png"))
}

async function main() {
  const only = process.argv[2]
  await mkdir(OUT, { recursive: true })
  await mkdir(UPWORK, { recursive: true })
  const browser = await chromium.launch()
  if (!only || only === "screens") { await desktop(browser); await mobile(browser) }
  if (!only || only === "compose") await compose(browser)
  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })
