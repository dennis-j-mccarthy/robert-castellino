import type { StepId } from "@/lib/creator/wizard-map";

/*
  Shapes of the wizard's answers (StudioWizard.answers) and the Why check.
  CLIENT-SAFE.
*/

export type Branch = "blog" | "email" | "post" | "ad";
export const BRANCHES: Array<{ id: Branch; label: string }> = [
  { id: "blog", label: "Blog" },
  { id: "email", label: "Email" },
  { id: "post", label: "Posts" },
  { id: "ad", label: "Paid social ads" },
];

export interface WizardPillar {
  id?: string;
  name: string;
  description: string;
  /** "Why" or the How principle this pillar carries */
  link: string;
  ideas: string[];
}

export interface AudienceProfile {
  name: string;
  who: string;
  problems: string;
  where: string;
  meta: string;
  google: string;
}

export interface TwoWeekDraft {
  id: string;
  branch: Branch;
  /** 0-13, day of the two weeks */
  day: number;
  title: string;
  body: string;
  pillarId: string | null;
  /** What the model says the draft opens with */
  opensWith: "why" | "how" | "product";
  approvedAt?: string | null;
  /** Where the approved draft was written: "blog:<id>", "email:<id>", "post:<id>", "ad:<id>" */
  writtenTo?: string | null;
}

export interface WizardAnswers {
  why?: { proud?: string; started?: string; thanks?: string; options?: string[]; statement?: string };
  how?: { different?: string; never?: string; principles?: string[] };
  what?: { items?: Array<{ name: string; tie: string }> };
  essence?: { paragraph?: string };
  pillars?: { proposed?: WizardPillar[]; links?: Record<string, string> };
  audience?: { ideal?: string; location?: string; problems?: string; online?: string; reader?: string; profiles?: AudienceProfile[] };
  plumbing?: Partial<Record<StepId, { note?: string; checked?: string }>>;
  twoWeeks?: { startsOn?: string; drafts?: TwoWeekDraft[] };
  listBuilding?: { magnet?: string; offer?: string; campaign?: string };
  channels?: { email?: boolean; blog?: boolean; paidSocial?: boolean; paidSearch?: boolean; organicSearch?: boolean };
  targets?: { posts?: number; emails?: number; asks?: number; startedAt?: string };
  /** One-pager lines the owner edited by hand, by key */
  onePager?: Record<string, string>;
}

export interface HomeworkSettings {
  to?: string;
  everyDays?: number;
  paused?: boolean;
  startedAt?: string;
  welcomeSentAt?: string;
  lastSentAt?: string;
  lastStepSent?: string;
  lastProgressAt?: string;
  lastNudgeAt?: string;
  finalSentAt?: string;
}

export interface WizardState {
  answers: WizardAnswers;
  approved: Partial<Record<StepId, string>>;
  skipped: string[];
  homework: HomeworkSettings;
  shareToken: string | null;
  /** Done = approved here, or already filled in its tab */
  done: Partial<Record<StepId, boolean>>;
  /** Why a step counts as done without a wizard approval ("Filled in Essence") */
  doneFrom: Partial<Record<StepId, string>>;
  db: boolean;
  ai: boolean;
}

/*
  The Why check. Every draft opens with the why or a how principle before
  the product. A draft whose first sentence names a product or a selling
  word, and carries no why, is flagged. Cheap and local, so it reruns on
  every edit; the model's own `opensWith` is a second opinion.
*/
const SELLING = /\b(buy|order|shop|sale|discount|% ?off|deal|book now|sign up now|limited time|price|\$\d)/i;
const WHY_WORDS = /\b(why|because|believe|so that|we exist|matters?|care|for you|help|you)\b/i;

export function firstSentence(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  const m = /^(.+?[.!?])(\s|$)/.exec(t);
  return (m ? m[1] : t).slice(0, 300);
}

export function whyCheck(text: string, productNames: string[] = []): { ok: boolean; reason: string } {
  const first = firstSentence(text);
  if (!first) return { ok: false, reason: "It's empty." };
  const lower = first.toLowerCase();
  const product = productNames.map((p) => p.trim().toLowerCase()).filter((p) => p.length > 2).find((p) => lower.includes(p));
  if (product && !WHY_WORDS.test(first)) return { ok: false, reason: `Opens with the product ("${product}"). Lead with why it matters first.` };
  if (SELLING.test(first) && !WHY_WORDS.test(first)) return { ok: false, reason: "Opens with a sale. Lead with why it matters first." };
  return { ok: true, reason: "Opens with the why." };
}
