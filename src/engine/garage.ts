import { fromLocal } from "./time"

/** Fictional sample business. Prices in GBP including VAT. */
export const GARAGE = {
  name: "Larkby Auto Care",
  area: "Bedminster",
  city: "Bristol",
  phone: "0117 496 0381",
  email: "workshop@example.com",
  owner: "Dan",
  ownerFull: "Dan Larkby",
  /** No real Google listing: the review link goes to a labelled stand-in unless FAIRWORD_REVIEW_URL or FAIRWORD_PLACE_ID is set. */
  placeId: "SAMPLE_PLACE_ID_NOT_REAL",
}

export const JOB_KINDS = [
  { kind: "MOT", price: 54.85 },
  { kind: "interim service", price: 149 },
  { kind: "full service", price: 239 },
  { kind: "brake pads and discs", price: 289 },
  { kind: "clutch replacement", price: 640 },
  { kind: "two new tyres", price: 178 },
  { kind: "diagnostic check", price: 60 },
  { kind: "air-con regas", price: 79 },
] as const

export const CARS = ["Ford Fiesta", "VW Golf", "Vauxhall Corsa", "Toyota Yaris", "Nissan Qashqai", "Kia Sportage", "BMW 3 Series", "Skoda Octavia", "Honda Jazz", "Mini Cooper", "Peugeot 208", "Hyundai i30"] as const

export const POLICY = {
  /** First request: two hours after the job is marked complete, inside the send window. */
  firstDelayHours: 2,
  /**
   * One follow-up, three days later, unless the customer has already opened the Google link or opted out. Private
   * feedback doesn't stop it: a complaint never takes anyone off the public-review list (CMA208 para 4.4).
   */
  followUpHours: 72,
  /** No messages before 9am or after 7pm, or on Sundays. */
  window: { from: 9, to: 19, closedDays: [0] as number[] },
}

/** The demo clock starts here: Monday 1 March 2027, 8:00am in Bristol. Five weeks of sample history come before it. */
export const DEMO_START = fromLocal(2027, 3, 1, 8, 0)
