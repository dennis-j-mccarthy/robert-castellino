import { studio } from "@/studio.config";

/*
  Site-specific example text and prompt wording for the shared studio.
  Everything here used to be hard-coded with one site's world in it (Colorado
  light, a signed book, gift searches). Defaults are neutral; each site sets
  its own in studio.config `copy`. Safe on the client.
*/
export interface StudioCopy {
  /** Instant post: placeholders for the three bullets */
  instantBullets: [string, string, string];
  /** Post maker: "What this post is about" placeholder */
  postTopic: string;
  /** Blog writer placeholders */
  blogTopic: string;
  blogTitle: string;
  blogPlace: string;
  blogNotes: string;
  /** Newsletter maker placeholders */
  newsletterPreamble: string;
  ctaPiece: string;
  ctaIssue: string;
  /** Google Ads plan: "Where the ads show" placeholder */
  adsLocations: string;
  /** Keywords: hint under the suggest button, and the suggestion brief */
  keywordsHint: string;
  /** Keywords: the optional focus box placeholder */
  keywordsFocus: string;
  keywordsRole: string;
  keywordsBrief: string[];
  /** Example titles and places the AI may take its register from */
  titleExamples: string;
  placeExamples: string;
  subjectExamples: string;
  /** Essence field hints (UI) and suggestion briefs (AI) */
  promiseHint: string;
  purposeHint: string;
  doHint: string;
  promiseBrief: string;
  readerBrief: string;
  preambleBrief: string;
  voiceSampleTopic: string;
  /** Newsletter default closing line */
  newsletterOutro: string;
  /** Picture library: what a picture's title names */
  pictureTitle: string;
}

const owner = studio.site.owner;
const [, poss] = studio.site.pronouns;

const DEFAULTS: StudioCopy = {
  instantBullets: ["Where and when", "What happened or what you noticed", "Why it matters, or what you want people to do"],
  postTopic: "e.g. this week's work, a question a client asked",
  blogTopic: "e.g. a question clients ask, something you noticed this week",
  blogTitle: "A short, specific title",
  blogPlace: "Where it happened",
  blogNotes: "what happened, who it was for, what you noticed…",
  newsletterPreamble: "What you've been working on, and why these pieces sit together…",
  ctaPiece: "Button says… (e.g. Read more)",
  ctaIssue: "Button says… (e.g. Get in touch)",
  adsLocations: "The towns or region you serve",
  keywordsHint: "Claude suggests phrases people type when looking for what you offer. Nothing is saved until you click Add.",
  keywordsFocus: "Optional focus, e.g. a season, a service, a town",
  keywordsRole: "You research search keywords for a small business website.",
  keywordsBrief: [
    "Mostly phrases from people ready to buy or book, then phrases that name the service and the place, and a few questions people ask.",
    `Plain words people actually type. No brand names other than ${owner}'s own.`,
    "priority is 0 to 100: how likely the searcher is to buy or book soon. why is one short sentence.",
  ],
  titleExamples: "short, specific, plain titles",
  placeExamples: "a town or a room, short",
  subjectExamples: "short and plain, like a note from a person",
  promiseHint: "What every customer can count on. Concrete, never vague.",
  purposeHint: `Why the work exists, in ${poss} own words. Not a mission statement.`,
  doHint: `Things ${owner} does in every piece. Short. These go into every prompt.`,
  promiseBrief: "concrete and checkable",
  readerBrief: "where they live, what they already love, why they would buy or book",
  preambleBrief: `what ${owner} has been working on, and why these pieces sit together`,
  voiceSampleTopic: `something real from ${poss} work this week`,
  newsletterOutro: "Thank you for reading.",
  pictureTitle: "what the picture shows",
};

export const COPY: StudioCopy = { ...DEFAULTS, ...(studio.copy ?? {}) } as StudioCopy;
