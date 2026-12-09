import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { weekStart } from "@/lib/creator/plan";
import { TENANT } from "@/lib/creator/wizard-store";
import type { WizardAnswers } from "@/lib/creator/wizard-types";

/*
  The pace line. SERVER ONLY.

  Weekly targets (posts, emails, testimonial asks) are set in the wizard's
  Outreach step. Each week since they were set is counted from the real
  tables: posts published, emails sent, testimonial asks sent. The line is
  the running total against the running target; "behind" means the total
  is under 80% of where the target says it should be.
*/

export interface PaceWeek { start: string; posts: number; emails: number; asks: number }
export interface Pace {
  set: boolean;
  targets: { posts: number; emails: number; asks: number };
  weeks: PaceWeek[];
  /** Running totals vs running targets, one point per week */
  line: Array<{ start: string; target: number; actual: number }>;
  behind: Array<{ what: "posts" | "emails" | "asks"; have: number; want: number }>;
}

const DAY = 86400000;

export async function getPace(answers: WizardAnswers): Promise<Pace> {
  const t = answers.targets ?? {};
  const targets = { posts: t.posts ?? 0, emails: t.emails ?? 0, asks: t.asks ?? 0 };
  const set = !!t.startedAt && targets.posts + targets.emails + targets.asks > 0;
  const empty: Pace = { set, targets, weeks: [], line: [], behind: [] };
  if (!set || !isDatabaseConfigured()) return empty;

  const first = weekStart(new Date(t.startedAt!));
  const thisWeek = weekStart();
  const n = Math.min(26, Math.max(1, Math.round((thisWeek.getTime() - first.getTime()) / (7 * DAY)) + 1));
  const since = new Date(thisWeek.getTime() - (n - 1) * 7 * DAY);
  const [posts, emails, asks] = await Promise.all([
    prisma.socialDraft.findMany({ where: { publishedAt: { gte: since } }, select: { publishedAt: true } }).catch(() => []),
    prisma.emailDraft.findMany({ where: { status: "sent", updatedAt: { gte: since } }, select: { updatedAt: true } }).catch(() => []),
    prisma.testimonialAsk.findMany({ where: { tenant: TENANT, askedAt: { gte: since } }, select: { askedAt: true } }).catch(() => []),
  ]);
  const idx = (d: Date | null) => (d ? Math.floor((d.getTime() - since.getTime()) / (7 * DAY)) : -1);
  const weeks: PaceWeek[] = Array.from({ length: n }, (_, i) => ({ start: new Date(since.getTime() + i * 7 * DAY).toISOString(), posts: 0, emails: 0, asks: 0 }));
  for (const p of posts) { const i = idx(p.publishedAt); if (weeks[i]) weeks[i].posts++; }
  for (const e of emails) { const i = idx(e.updatedAt); if (weeks[i]) weeks[i].emails++; }
  for (const a of asks) { const i = idx(a.askedAt); if (weeks[i]) weeks[i].asks++; }

  const perWeek = targets.posts + targets.emails + targets.asks;
  let actual = 0;
  const line = weeks.map((w, i) => {
    actual += w.posts + w.emails + w.asks;
    return { start: w.start, target: perWeek * (i + 1), actual };
  });

  // Behind = under 80% of target over the full weeks so far (this week is still running).
  const full = Math.max(1, n - 1);
  const sum = (k: "posts" | "emails" | "asks") => weeks.slice(0, full).reduce((s, w) => s + w[k], 0);
  const behind = (["posts", "emails", "asks"] as const)
    .map((what) => ({ what, have: sum(what), want: targets[what] * full }))
    .filter((b) => b.want > 0 && n > 1 && b.have < b.want * 0.8);
  return { set, targets, weeks, line, behind };
}
