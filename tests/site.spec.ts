import { expect, test, type Page } from "@playwright/test"
import { audit, noSidewaysScroll, PAGES, ready, tapTargets } from "./helpers"

const mobile = (page: Page) => (page.viewportSize()?.width ?? 1000) < 600

for (const path of PAGES) {
  test(`${path} loads, fits the screen, has 44px targets and passes WCAG 2.2 AA`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (e) => errors.push(e.message))
    await page.goto(path)
    if (path !== "/" && path !== "/how-it-works") await ready(page)
    await expect(page.locator("h1")).toHaveCount(1)
    await expect(page.getByText("Fairword is a Boolean Works product")).toBeVisible()
    await noSidewaysScroll(page)
    await tapTargets(page)
    await audit(page)
    expect(errors).toEqual([])
  })
}

test("home states the outcome and how it was measured", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("More Google reviews")
  await expect(page.getByTestId("hero-reviews")).toHaveText(/^\d+$/)
  await expect(page.getByText("Not a client result")).toBeVisible()
  await expect(page.getByRole("link", { name: "Open the demo garage" })).toBeVisible()
})

test("a completed job gets one request with both links, a review gets a drafted reply the owner approves", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await page.getByLabel("Customer name").fill("Test Driver")
  await page.getByRole("button", { name: "Mark job complete" }).click()
  await expect(page.getByText("Test Driver's job is marked complete")).toBeVisible()
  // The request goes out two hours later, inside the send window.
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "+1 hour" }).click()
  const msg = page.getByTestId("outbox").locator("li").filter({ hasText: "Text to Test Driver" })
  await expect(msg).toBeVisible()
  await expect(msg).toContainText("/r/j")
  await expect(msg).toContainText("/f/j")
  await expect(msg).toContainText("Reply STOP to opt out.")

  await msg.getByRole("link", { name: "Open Google link as customer" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Google's review form")
  await expect(page.getByText("search.google.com/local/writereview?placeid=")).toBeVisible()
  await page.getByLabel("2 stars").check()
  await page.getByLabel("Review", { exact: true }).fill("Car was ready late and nobody rang me.")
  await page.getByRole("button", { name: "Add demo review" }).click()
  await page.getByRole("link", { name: "Answer it in the inbox" }).click()

  const card = page.getByTestId("review").filter({ hasText: "Car was ready late and nobody rang me." })
  await expect(card.getByText("Written in this demo")).toBeVisible()
  await card.getByRole("button", { name: "Draft a reply" }).click()
  await expect(card.getByText("AI drafting is off on this deployment")).toBeVisible()
  const box = card.getByLabel("Reply to Test Driver")
  await expect(box).toHaveValue(/0117 496 0381/)
  // The check blocks a reply that asks for the review to change.
  await box.fill("Sorry Test. Please update your review once we've sorted it.")
  await expect(card.getByRole("button", { name: "Approve reply" })).toBeDisabled()
  await box.fill("Sorry, that's not good enough. Please call me on 0117 496 0381.\n\nDan, Larkby Auto Care")
  await card.getByRole("button", { name: "Approve reply" }).click()
  await expect(card.getByText("Sandbox: not posted")).toBeVisible()
})

test("private feedback reaches the owner and the public follow-up still goes out", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await page.getByLabel("Customer name").fill("Quiet Customer")
  await page.getByRole("button", { name: "Mark job complete" }).click()
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "+1 hour" }).click()
  const msg = page.getByTestId("outbox").locator("li").filter({ hasText: "Text to Quiet Customer" })
  await msg.getByRole("link", { name: "Open private link" }).click()
  await expect(page.getByRole("heading", { name: "Leave a Google review" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Write a Google review" })).toBeVisible()
  await page.getByLabel("Your message").fill("There's a rattle since the service.")
  await page.getByRole("button", { name: "Send to Dan" }).click()
  await expect(page.getByText("Dan has your message")).toBeVisible()

  await page.goto("/inbox")
  await ready(page)
  await page.getByRole("button", { name: /Private feedback/ }).click()
  const fb = page.getByTestId("feedback").filter({ hasText: "There's a rattle since the service." })
  await expect(fb).toBeVisible()
  await fb.getByRole("button", { name: "Mark resolved" }).click()
  await expect(fb.getByText("Resolved")).toBeVisible()

  await page.goto("/demo")
  await ready(page)
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "+1 day" }).click()
  await expect(page.getByTestId("outbox").locator("li").filter({ hasText: "Text to Quiet Customer" }).filter({ hasText: "follow-up" })).toBeVisible()
})

test("the demo refuses real-looking phone numbers", async ({ page }) => {
  await page.goto("/demo")
  await ready(page)
  await page.getByLabel("Mobile", { exact: true }).fill("07911 123456")
  await page.getByRole("button", { name: "Mark job complete" }).click()
  await expect(page.getByText("Ofcom's drama range")).toBeVisible()
})

test("the message check refuses gating and incentives", async ({ page }) => {
  await page.goto("/settings")
  await ready(page)
  const sms = page.getByLabel("Template").first()
  await sms.fill("If you're happy, review us for a free air freshener: {review_link} {stop}")
  await expect(page.getByText(/steers who leaves a public review/).first()).toBeVisible()
  await expect(page.getByText(/reads as an incentive/).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Save messages" })).toBeDisabled()
  await page.getByRole("button", { name: "Restore defaults" }).click()
  await expect(page.getByRole("button", { name: "Save messages" })).toBeEnabled()
})

test("dashboard shows measured figures with their formulas", async ({ page }) => {
  await page.goto("/dashboard")
  await ready(page)
  await expect(page.getByTestId("requests")).toHaveText(/^\d+$/)
  await expect(page.getByText("first requests +")).toBeVisible()
  await expect(page.getByText("Sample garage: scripted customers, real engine, not a client result")).toBeVisible()
  await expect(page.getByRole("region", { name: "Week by week figures" })).toBeVisible()
})

test("how it works cites its sources with the date checked", async ({ page }) => {
  await page.goto("/how-it-works")
  await expect(page.getByText("Checked 24 December 2026")).toBeVisible()
  await expect(page.getByRole("link", { name: /Digital Markets, Competition and Consumers Act 2024/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /CMA208/ })).toBeVisible()
})

test("mobile menu opens and links work", async ({ page }) => {
  test.skip(!mobile(page), "mobile only")
  await page.goto("/")
  await page.getByRole("button", { name: "Menu" }).click()
  await page.getByRole("navigation", { name: "Main (mobile)" }).getByRole("link", { name: "Dashboard" }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
})

test("APIs: adapters off, drafts fall back to the template, sending and posting are refused", async ({ request }) => {
  const h = await (await request.get("/api/health")).json()
  expect(h.ok).toBe(true)
  for (const v of Object.values(h.adapters)) expect(v).toBe(false)
  const d = await request.post("/api/draft", { data: { review: { author: "Ava B.", rating: 1, text: "Waited 40 minutes." }, voice: { signOff: "Dan", notes: "plain" } } })
  expect(d.status()).toBe(200)
  const dj = await d.json()
  expect(dj.source).toBe("template")
  expect(dj.aiOff).toBe(true)
  expect((await request.post("/api/draft", { data: { nope: 1 } })).status()).toBe(400)
  expect((await request.post("/api/send", { data: { channel: "sms", to: "07700900123", body: "x", reviewUrl: "https://g.page/r/x" } })).status()).toBe(403)
  expect((await request.post("/api/google/reply", { data: { reviewId: "r1", text: "Thanks", approvedByOwner: true } })).status()).toBe(403)
  expect((await request.get("/api/google/reviews")).status()).toBe(403)
  const robots = await (await request.get("/robots.txt")).text()
  expect(robots).toContain("Disallow: /api/")
  expect(robots).toContain("Disallow: /r/")
})
