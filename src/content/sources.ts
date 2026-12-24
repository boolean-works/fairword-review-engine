/** Rules Fairword is built around. Each checked on the date in CHECKED (src/lib/site.ts). */
export interface Source { title: string; url: string; what: string; note?: string }

export const SOURCES: Source[] = [
  {
    title: "Google Maps user-generated content policy: prohibited and restricted content",
    url: "https://support.google.com/contributionpolicy/answer/7400114",
    what: "Under Rating Manipulation, merchants may not \u201cdiscourage or prohibit negative reviews, or selectively solicit positive reviews from customers\u201d. Under Fake Engagement, no incentives \u201csuch as payment, discounts, free goods and/or services\u201d in exchange for a review.",
  },
  {
    title: "Digital Markets, Competition and Consumers Act 2024, Schedule 20, paragraph 13",
    url: "https://www.legislation.gov.uk/ukpga/2024/13/schedule/20",
    what: "Bans fake reviews, incentivised reviews that hide the incentive, and publishing reviews in a misleading way, including dropping negative reviews or giving positive ones more prominence. In force 6 April 2025 (S.I. 2025/272).",
    note: "Read from an archived copy (18 February 2026): the live site refused automated access.",
  },
  {
    title: "CMA208: Fake reviews guidance (Competition and Markets Authority, 4 April 2025)",
    url: "https://assets.publishing.service.gov.uk/media/67eeb64fe9c76fa33048c790/CMA208_-_Fake_reviews_guidance.pdf",
    what: "Para 4.4: don't interfere with negative reviews, including by stopping and starting review invitations or making dispute resolution depend on not leaving a negative review. Para 4.5: don't invite only satisfied customers.",
  },
  {
    title: "FTC Trade Regulation Rule on the Use of Consumer Reviews and Testimonials, 16 CFR Part 465",
    url: "https://www.govinfo.gov/content/pkg/FR-2024-08-22/html/2024-18519.htm",
    what: "Effective 21 October 2024. §465.4 bans incentives conditioned on a review expressing a particular sentiment; §465.7 covers review suppression. The FTC notes review gating can still breach section 5 of the FTC Act.",
    note: "Read from the Federal Register on govinfo.gov: ecfr.gov refused automated access.",
  },
  {
    title: "ICO: Guide to PECR, electronic and telephone marketing",
    url: "https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/electronic-and-telephone-marketing/",
    what: "Genuine market research isn't direct marketing, but adding promotional material brings the marketing rules in. The ICO doesn't mention review requests by name: treating a neutral request like research, with an opt-out anyway, is Fairword's reading.",
    note: "Read from archived copies (October to December 2026): ico.org.uk refused automated access.",
  },
  {
    title: "Google Business Profile APIs: work with review data, and the v4 reviews reference",
    url: "https://developers.google.com/my-business/content/review-data",
    what: "List reviews with GET \u2026/accounts/{account}/locations/{location}/reviews; reply with PUT \u2026/reviews/{review}/reply. Replies are capped at 4,096 bytes. Access needs an approved application and a profile verified for 60+ days.",
  },
  {
    title: "Places API: Google Maps links (writeAReviewUri)",
    url: "https://developers.google.com/maps/documentation/places/web-service/maps-links",
    what: "Google's documented way to get a place's write-a-review link. The Business Profile's own \u201cGet more reviews\u201d share link is the other. The writereview?placeid= format Fairword falls back on is widely used but not in Google's documentation.",
  },
  {
    title: "Ofcom: telephone numbers for drama",
    url: "https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama",
    what: "The sample garage's number (0117 496 0xxx) and every demo mobile (07700 900xxx) come from ranges Ofcom reserves for fiction.",
  },
]
