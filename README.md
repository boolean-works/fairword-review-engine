# Fairword: review engine

**More Google reviews, every review answered, and unhappy customers heard.** Fairword is a review engine for garages, trades and other local service businesses. When a job is marked complete, the customer gets one review request by text or email with a direct link to the business's Google review form, and one follow-up three days later. Every message also offers a private way to tell the owner what went wrong, right next to the public link, never in place of it. Each new review gets a reply drafted in the owner's voice, which the owner edits and approves. Nothing is posted on its own.

**Live demo:** https://fairword-review-engine.vercel.app

![Fairword: the same request to every customer, with the Google link and a private line side by side](screenshots/cover.png)

> **Sample business.** Larkby Auto Care (Bedminster, Bristol) is fictional, and so are its customers and reviews. The phone numbers come from ranges Ofcom reserves for drama (0117 496 0xxx and 07700 900xxx), and the emails use example.com. Reviews marked "sample" were written for this demo. The dashboard's history is simulated: scripted customers make seeded random choices (whether to review, leave feedback or opt out), and every message, skip and reply goes through the real engine. Every page that shows those numbers says so.

## Who it's for and what it gets them

A small garage lives on its Google rating, but the owner is under a car all day. Fairword does three jobs the owner never gets round to:

1. **Ask everyone, once.** A request goes out two hours after the job, inside 9am to 7pm and never on a Sunday. One follow-up comes three days later unless the customer has already opened the Google link or opted out. There is never a third message.
2. **Hear the unhappy ones.** The private feedback link sits next to the Google link in every message, and the feedback page offers both with equal weight. Complaints land in the owner's inbox with the customer's details, where the owner marks them contacted and then resolved. A complaint never takes anyone off the public follow-up.
3. **Answer every review.** Each review gets a draft reply. With an Anthropic key set, Claude writes it in the owner's voice; without one, a labelled rule-based template does. The owner edits it and presses approve.

From the 28-day sample run: 151 customers asked, 50 reviews (33% per first request), 96% of them answered, median 19.3 hours from review to approved reply, and 12 pieces of private feedback, 10 of them resolved. These are simulated figures, not a client result.

## Try it

- **/demo** has a labelled **demo clock** (+1 hour, +1 day, Next event). Mark a job complete and move the clock: the request appears in the outbox. Open its links as the customer, reply STOP, or let the follow-up go out.
- **/r/{job}** is what the Google link leads to. A real install would go straight to Google's review form. The fictional garage has no listing, so the demo shows the exact link and lets you write the review that customer might leave, labelled "written in this demo".
- **/f/{job}** is the private feedback page. It offers the Google review and a note to the owner side by side, plus an opt-out.
- **/inbox** holds reviews to answer and private feedback. Draft, edit, approve.
- **/dashboard** shows the 28 days to the demo clock, with every formula.
- **/settings** ("Messages") lets you edit the four templates. Each one is checked live and can't be saved with review gating, incentives, a missing link or a missing opt-out. You can also set the owner's voice for replies here.
- **/how-it-works** covers the rules and where the code enforces them, the adapters, the limits and the sources.

## How it works

- **One append-only event log.** The event types are job_completed, request_sent, request_skipped, link_opened, feedback_received, feedback_updated, opted_out, review_received, draft_saved, reply_approved and message. State is a fold over the log (`src/engine/engine.ts`), and a test checks that replaying the log reproduces the state.
- **Commands** (completeJob, openLink, leaveFeedback, updateFeedback, optOut, receiveReview, saveDraft, approveReply) check the rules and either return events or refuse with a plain sentence.
- **The clock.** `advance(state, to)` sends each first request and the single follow-up when it falls due, in time order. A follow-up that shouldn't go out becomes a request_skipped event with a reason. In production a scheduler calls `advance` every few minutes; in the demo the visitor does.
- **Message checks** (`src/engine/templates.ts`):
  - **Errors** block saving: a missing `{review_link}` or `{stop}`, incentive words, gating phrases ("if you're happy", "tell us first", "instead of a review"…) and unknown placeholders.
  - **Warnings** flag sales content, which would make the message direct marketing under PECR, and texts over 320 characters.
- **Reply checks** (`src/engine/replies.ts`):
  - **Approval is blocked** for a phone number or email that isn't the garage's, a UK number plate, a request to change or remove the review, or more than 4,096 bytes (Google's limit).
  - **Warnings** flag prices, public goodwill offers and accusations.
- **The dashboard** (`src/engine/stats.ts`) only counts events:
  - review rate = reviews received ÷ first requests sent (approximate, because Google doesn't link a review to the request that prompted it);
  - answered = reviews in the window that have an approved reply;
  - reply time = approval minus review time.
- **The sample history** (`src/engine/seed.ts`) is 35 days of scripted jobs run through the same commands, with a seeded mulberry32 generator and the first week as warm-up. It's built on the server and served as a static `/sample-history.json` (about 33 KB gzipped). The browser folds it, adds the visitor's own events from localStorage, and replays them.

## Run it

```bash
pnpm install
pnpm dev                       # http://localhost:3000
pnpm test:unit                 # engine, checks, sample history
pnpm build && pnpm test:e2e    # Playwright, desktop and mobile, against next start
BASE_URL=https://fairword-review-engine.vercel.app pnpm test:e2e   # against the live site
BASE_URL=... pnpm shots        # screenshots and the Upwork images
```

The stack is Node 24, pnpm 12, Next.js 16 (App Router, Cache Components), React 19, TypeScript strict, Tailwind v4, **Primer React** (GitHub's design system, themed through its CSS variables), zod and the Anthropic SDK.

## Environment variables

None are needed for the demo.

| Variable | What it turns on |
|---|---|
| `ANTHROPIC_API_KEY` | Claude reply drafts (otherwise the template draft, labelled on screen) |
| `FAIRWORD_MODEL` | Model for drafts. Default `claude-opus-5-5`, effort low, with server-side fallback |
| `FAIRWORD_REVIEW_URL` | The Business Profile's "Get more reviews" share link, used as the review link |
| `FAIRWORD_PLACE_ID` | Builds the review link from the Place ID when no share link is given |
| `FAIRWORD_ADMIN_TOKEN` | Required (as a Bearer token) by every route that could reach a customer or Google |
| `FAIRWORD_VERIFIED_RECIPIENTS` | Comma-separated numbers and emails allowed to receive messages. Nothing else can |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID` | SMS through `/api/send` |
| `RESEND_API_KEY`, `FAIRWORD_EMAIL_FROM` | Email through `/api/send`, with a List-Unsubscribe header |
| `GBP_CLIENT_ID`, `GBP_CLIENT_SECRET`, `GBP_REFRESH_TOKEN`, `GBP_ACCOUNT_ID`, `GBP_LOCATION_ID` | Google Business Profile: list reviews and post approved replies |

## Adapters

| Adapter | State |
|---|---|
| **Claude** (Messages API, `submit_reply` tool, `output_config.effort: low`, `server-side-fallback-2026-07-01`) | **Unverified.** No API key has been set on this deployment, so the AI path hasn't run against the API. The inbox says when the template is used instead. |
| **Twilio SMS** | **Unverified.** Built against Twilio's REST Messages API and never run against an account. It needs the admin token and only sends to verified recipients. |
| **Resend email** | **Unverified.** Same limits as Twilio. |
| **Google Business Profile** (v4 `accounts.locations.reviews` list and `updateReply`) | **Unverified.** Google grants API access by application, to profiles verified for 60+ days, so a fictional garage can't get it. `/api/google/reply` needs the admin token, the credentials and `approvedByOwner: true`, and it re-runs the reply checks. |
| **Review link** | Built in. It uses the owner's share link if set, or else the `search.google.com/local/writereview?placeid=` format. That format is widely used, but it isn't in Google's documentation. The documented sources are the Business Profile share link and the Places API `writeAReviewUri`. |

## Guardrails

- **No review gating.** Every request contains the Google link. The template check refuses one without it, and `/api/send` refuses a message that doesn't contain the review URL. Requests go to every completed job; the only skips are opt-outs, customers who asked not to be contacted, and missing contact details, each counted on the dashboard. The private option is never a filter in front of the public one, and private feedback never stops the follow-up.
- **No incentives.** Reward words (discount, voucher, prize, draw, free, gift, cashback and others) are errors in templates and warnings in replies.
- **No fake or suppressed reviews.** Fairword can't create a review on Google, and nothing hides, delays or filters one. Demo and sample reviews are labelled everywhere they appear.
- **Never auto-posts.** No timer or rule approves a reply. Only the owner's button does, and in this demo approval records the reply locally: nothing is posted.
- **A human approves everything the AI writes.** Claude's draft goes into an editor. Review text is passed as delimited data with an instruction to ignore anything inside it, and the output goes through the same reply checks.
- **No real messages from the demo.** Demo mobiles must be in Ofcom's 07700 900xxx range and emails must end in @example.com. Sending needs the admin token and a verified recipient.
- Every public endpoint is rate-limited, in memory per instance. `/r/` and `/f/` pages are noindex and disallowed in robots.txt.

## UK and US rules (notes, not legal advice)

- **Google's policy:** merchants may not "selectively solicit positive reviews from customers", and may not offer incentives "such as payment, discounts, free goods and/or services" for a review.
- **DMCC Act 2024, Schedule 20, para 13** (in force 6 April 2025) bans fake reviews and concealed incentivised reviews. It also bans publishing reviews in a misleading way, which includes suppressing negative reviews.
- **CMA208** (CMA, 4 April 2025):
  - don't invite only satisfied customers (para 4.5);
  - don't stop and start invitations, or make dispute resolution depend on not leaving a negative review (para 4.4).
  
  That's why a complaint never removes anyone from the follow-up.
- **FTC rule, 16 CFR Part 465** (effective 21 October 2024) bans incentives tied to a review's sentiment and covers review suppression. The FTC says gating can still breach section 5 of the FTC Act.
- **PECR:** a neutral request is treated like market research, with an opt-out in every message anyway. Sales content is flagged because it would bring in the marketing rules. The ICO doesn't name review requests, so this is Fairword's reading.

Sources are listed on `/how-it-works#sources`, all checked 24 December 2026. legislation.gov.uk, ecfr.gov and ico.org.uk refused automated fetches, so their text was read from archived copies (DMCC Act: 18 February 2026; ICO: October to December 2026), and the FTC rule from the Federal Register on govinfo.gov. The Google, CMA and Ofcom pages were read directly.

## Limits

- The demo keeps its state in your browser. A real install needs:
  - a database
  - a job-system connection, or a "job done" button for staff
  - a scheduler that calls `advance`
  - owner login
- Inbound STOP replies to texts would arrive through the SMS provider's webhook, and that handler isn't built yet. The web opt-out link and email unsubscribe work in the demo.
- Google doesn't say which request led to which review, so the review rate is an approximation.
- The template draft only picks by star rating and a few job words. It's a fallback, not a substitute for the AI path or the owner's own words.

## Testing

- Unit tests (`pnpm test:unit`, node:test via tsx): **15 passing**. They cover:
  - the send window, including British Summer Time
  - the first request carrying both links and the opt-out
  - every customer getting the public link
  - the single follow-up and its skip rules
  - private feedback not stopping the follow-up
  - consent and STOP
  - template errors for gating, incentives, missing link, missing opt-out and unknown placeholders, plus the PECR warning
  - the review link from a share link or a Place ID
  - no reply events from the clock (nothing auto-posts)
  - reply checks for phone numbers, plates and requests to change a review
  - fold replay
  - sample determinism, reserved numbers, and dashboard reconciliation with the log
- Playwright (`pnpm test:e2e`, desktop and Pixel 7): **29 passing locally and 29 against the live site** (the mobile-menu test only runs on the phone profile). The first live run lost one test to a network timeout loading Vercel's static files; the full re-run passed. Each public page loads, fits at mobile width, has 44px tap targets and passes axe-core (WCAG 2.2 AA plus structural rules). The flows tested are:
  - a completed job leads to a request with both links, then a demo review, then a template draft with the AI-off banner, then a blocked bad reply, then approval in sandbox
  - private feedback reaches the inbox and is resolved, and the follow-up still goes out
  - real-looking phone numbers are refused
  - the message check refuses gating and incentives
  - the dashboard formulas, the cited sources and the mobile menu
  - the API guards
- Lighthouse (mobile, live site, 24 December 2026): **100 / 100 / 100 / 100** on all six public pages (`/`, `/demo`, `/inbox`, `/dashboard`, `/settings`, `/how-it-works`).

---

Fairword is a Boolean Works product · [booleanworks.com](https://booleanworks.com)
