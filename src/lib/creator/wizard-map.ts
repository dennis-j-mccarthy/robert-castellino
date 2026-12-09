import type { PhaseId } from "@/lib/creator/phases";

/*
  The wizard's steps and the one dependency map. CLIENT-SAFE.

  Every gate in the studio reads `requires` from this file: the wizard's
  locks, the homework emails' next step, the finish screen. Tabs are never
  gated; only the wizard path is. A step counts as done when it is approved
  in the wizard OR when its tab already holds the answer (see
  wizard-store.ts → detectDone).

  `tab` is the real page each answer is written to. A step with no tab yet
  says so (`tab: null`) and the wizard flags it.
*/

export type StepId =
  | "why" | "how" | "what" | "essence" | "pillars" | "audience"
  | "meta" | "email-sending" | "email-list" | "meta-ads" | "google" | "search-console"
  | "umbrella" | "two-weeks"
  | "list-building" | "channels" | "trajectory" | "testimonials" | "finish";

export interface Step {
  id: StepId;
  phase: PhaseId;
  title: string;
  /** The one task, in a line (homework emails use it) */
  task: string;
  minutes: number;
  /** The tab the answer lands in; null = no tab yet (flagged) */
  tab: string | null;
  tabLabel?: string;
  requires: StepId[];
  /** Plumbing tasks: the plain steps */
  how?: string[];
}

const PLUMBING_GATE: StepId[] = ["essence"];

export const STEPS: Step[] = [
  /* ── Identity ── */
  { id: "why", phase: "identity", title: "Your why", task: "Answer three questions about why you started, and pick the line that says why you exist.", minutes: 10, tab: "/creator/essence", tabLabel: "Essence", requires: [] },
  { id: "how", phase: "identity", title: "Your how", task: "Say what you do that others won't, and what you'd never compromise on.", minutes: 5, tab: "/creator/essence", tabLabel: "Essence", requires: [] },
  { id: "what", phase: "identity", title: "Your what", task: "List what you sell in plain words, and tie each one to your why.", minutes: 5, tab: "/creator/essence", tabLabel: "Essence", requires: [] },
  { id: "essence", phase: "identity", title: "Your essence", task: "Read the one paragraph that puts your why, how and what together, and approve it.", minutes: 3, tab: "/creator/essence", tabLabel: "Essence", requires: ["why", "how", "what"] },
  { id: "pillars", phase: "identity", title: "Four pillars", task: "Pick the four things you'll talk about, each tied to your why.", minutes: 8, tab: "/creator/essence", tabLabel: "Essence → Pillars", requires: ["essence"] },
  { id: "audience", phase: "identity", title: "Your audience", task: "Describe who you serve, where they are, and what bugs them.", minutes: 8, tab: "/creator/audience", tabLabel: "Audience", requires: ["pillars"] },

  /* ── Plumbing ── */
  { id: "meta", phase: "plumbing", title: "Connect Facebook and Instagram", task: "Connect your Facebook page and Instagram account.", minutes: 15, tab: "/creator/setup", tabLabel: "Setup", requires: PLUMBING_GATE,
    how: ["Make sure you are an admin of the Facebook page.", "Switch Instagram to a professional account and link it to the page (Instagram → Settings → Account type).", "Tell us when that's done. We connect the studio to both, so posts can go out from here."] },
  { id: "email-sending", phase: "plumbing", title: "Email sending", task: "Verify your domain so email from you lands in the inbox, not spam.", minutes: 20, tab: "/creator/setup", tabLabel: "Setup", requires: PLUMBING_GATE,
    how: ["We add your domain to the sending service.", "It gives three DNS records: SPF, DKIM and DMARC.", "Add them where your domain lives (GoDaddy, Squarespace, Cloudflare…). We can walk you through it on a call.", "Come back and press Check. Green means mail from you is trusted."] },
  { id: "email-list", phase: "plumbing", title: "Email list and signup form", task: "Turn on the signup form on your site so people can join your list.", minutes: 10, tab: "/creator/audience", tabLabel: "Audience → The email list", requires: PLUMBING_GATE,
    how: ["Decide what you'll send and how often (one line is enough).", "We put a signup form on your site and a gentle popup.", "Sign up yourself to test it. When your address shows on the list, this is done."] },
  { id: "meta-ads", phase: "plumbing", title: "Meta Ads account", task: "Set up Business Manager, an ad account and the pixel, even if you won't run ads yet.", minutes: 20, tab: "/creator/setup", tabLabel: "Setup", requires: PLUMBING_GATE,
    how: ["Go to business.facebook.com and create a Business portfolio with your business email.", "Add your Facebook page and Instagram account to it.", "Create an ad account (time zone and currency can't be changed later).", "Create a pixel (Events Manager → Connect data). We install it on your site.", "Add a payment method only when you're ready to spend."] },
  { id: "google", phase: "plumbing", title: "Google Ads and Business Profile", task: "Set up a Google Ads account and claim your Google Business Profile.", minutes: 25, tab: "/creator/setup", tabLabel: "Setup", requires: PLUMBING_GATE,
    how: ["Claim or create your profile at business.google.com. Use the address where you see customers.", "Google verifies by video or postcard. Follow its steps.", "Create a Google Ads account at ads.google.com. Choose expert mode and skip the first campaign, so nothing spends.", "Once the profile is verified, paste your review link in the notes below. Testimonials uses it."] },
  { id: "search-console", phase: "plumbing", title: "Search Console and Analytics", task: "Connect Google Search Console and Analytics so you can see who finds you.", minutes: 15, tab: "/creator/setup", tabLabel: "Setup", requires: PLUMBING_GATE,
    how: ["Add your domain at search.google.com/search-console and verify it with a DNS record.", "Submit your sitemap (yoursite/sitemap.xml).", "Create a Google Analytics property, or turn on your host's analytics.", "Tell us when both are on."] },

  /* ── Messaging ── */
  { id: "umbrella", phase: "messaging", title: "The umbrella", task: "See your essence and pillars over Blog, Email, Posts and Paid social ads, and approve it.", minutes: 3, tab: "/creator/one-pager", tabLabel: "One-pager", requires: ["pillars"] },
  { id: "two-weeks", phase: "messaging", title: "Your first two weeks", task: "Read the first two weeks of drafts, fix what's off, and approve them.", minutes: 20, tab: "/creator/plan", tabLabel: "Plan", requires: ["pillars"] },

  /* ── Outreach ── */
  { id: "list-building", phase: "outreach", title: "List building", task: "Pick a lead magnet, a signup offer and your first list-growth campaign.", minutes: 10, tab: null, requires: ["two-weeks", "email-list"] },
  { id: "channels", phase: "outreach", title: "Channels", task: "Choose where you'll show up: email, blog, paid social, paid and organic search.", minutes: 5, tab: "/creator/plan", tabLabel: "Plan", requires: ["two-weeks", "email-list"] },
  { id: "trajectory", phase: "outreach", title: "Weekly targets", task: "Set weekly targets for posts, emails and testimonial asks.", minutes: 5, tab: "/creator/plan", tabLabel: "Plan → Pace", requires: ["two-weeks", "email-list"] },
  { id: "testimonials", phase: "outreach", title: "Testimonials", task: "Turn on your testimonial link and ask your first three customers.", minutes: 10, tab: "/creator/testimonials", tabLabel: "Testimonials", requires: ["two-weeks", "email-list"] },
  { id: "finish", phase: "outreach", title: "You're set up", task: "See what's set up, what's still open, and your one-pager.", minutes: 2, tab: "/creator/one-pager", tabLabel: "One-pager", requires: ["two-weeks", "email-list"] },
];

export function stepById(id: string): Step | null {
  return STEPS.find((s) => s.id === id) ?? null;
}

export type DoneMap = Partial<Record<StepId, boolean>>;

/** The prerequisites of a step that are not done yet. */
export function missingFor(step: Step, done: DoneMap): Step[] {
  return step.requires.filter((r) => !done[r]).map((r) => stepById(r)!);
}

export function isUnlocked(step: Step, done: DoneMap): boolean {
  return missingFor(step, done).length === 0;
}

/** The next unlocked, unfinished step in wizard order (skipped ones last). */
export function nextStep(done: DoneMap, skipped: string[] = []): Step | null {
  const open = STEPS.filter((s) => s.id !== "finish" && !done[s.id] && isUnlocked(s, done));
  return open.find((s) => !skipped.includes(s.id)) ?? open[0] ?? (done.finish ? null : STEPS.find((s) => s.id === "finish" && isUnlocked(s, done)) ?? null);
}

/** Set up = every step except the finish screen is done. */
export function isSetUp(done: DoneMap): boolean {
  return STEPS.every((s) => s.id === "finish" || done[s.id]);
}

export function wizardHref(id: StepId): string {
  return `/creator/start?step=${id}`;
}
