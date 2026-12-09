import { randomBytes } from "node:crypto";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { hasAnthropicKey } from "@/lib/creator/ai";
import { getBrandEssence } from "@/lib/creator/essence-store";
import { getTone } from "@/lib/creator/tone-store";
import { STEPS, type StepId } from "@/lib/creator/wizard-map";
import type { HomeworkSettings, WizardAnswers, WizardState } from "@/lib/creator/wizard-types";
import { studio } from "@/studio.config";
import { adapters } from "@/studio.adapters";

/*
  The StudioWizard row for this business. SERVER ONLY.

    getWizard()     answers, approvals, skips, homework settings, and the
                    done map (approved here OR already filled in its tab)
    saveWizard()    shallow-merge answers / homework, approve, skip

  Keyed by studio.site.tenant (default "default"), so one database can hold
  more than one business.
*/

export const TENANT = studio.site.tenant ?? "default";

type Row = { answers: unknown; approved: unknown; skipped: string[]; homework: unknown; shareToken: string | null };

async function readRow(): Promise<Row | null> {
  if (!isDatabaseConfigured()) return null;
  return prisma.studioWizard.findUnique({ where: { tenant: TENANT } }).catch(() => null);
}

const obj = <T>(v: unknown): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : ({} as T));

/*
  A step also counts as done when its tab already holds the answer, so an
  owner who filled Essence by hand is not sent back through the wizard.
*/
async function detectDone(answers: WizardAnswers): Promise<Partial<Record<StepId, string>>> {
  const from: Partial<Record<StepId, string>> = {};
  if (!isDatabaseConfigured()) return from;
  const [essence, tone, pillarCount, meta, subs, asks] = await Promise.all([
    getBrandEssence().catch(() => null),
    getTone().catch(() => null),
    prisma.pillar.count({ where: { active: true } }).catch(() => 0),
    prisma.metaConnection.findUnique({ where: { id: "default" } }).catch(() => null),
    adapters.subscribers.count().catch(() => null),
    prisma.testimonialAsk.count({ where: { tenant: TENANT } }).catch(() => 0),
  ]);
  if (essence?.fromDb && essence.purpose && essence.line) {
    from.why = "Filled in Essence";
    from.essence = "Filled in Essence";
  }
  if (answers.how?.principles?.length) from.how = "Filled in Essence";
  if (answers.what?.items?.length) from.what = "Filled in Essence";
  if (pillarCount >= 4) from.pillars = "Four pillars in Essence";
  if (tone?.fromDb && tone.tone.audience) from.audience = "Reader set in Audience";
  if (meta?.pageId || studio.meta.pageId) from.meta = "Page connected";
  if (studio.meta.adAccountId) from["meta-ads"] = "Ad account in settings";
  if (subs && subs > 0) from["email-list"] = `${subs} on the list`;
  if (studio.site.googleReviewUrl || /https:\/\/\S+/.test(answers.plumbing?.google?.note ?? "")) from.google = "Review link set";
  if (process.env.GSC_SITE_URL) from["search-console"] = "Search Console connected";
  if (asks > 0) from.testimonials = `${asks} asked`;
  return from;
}

export async function getWizard(): Promise<WizardState> {
  const row = await readRow();
  const answers = obj<WizardAnswers>(row?.answers);
  const approved = obj<Partial<Record<StepId, string>>>(row?.approved);
  const doneFrom = await detectDone(answers);
  const done: Partial<Record<StepId, boolean>> = {};
  for (const s of STEPS) done[s.id] = !!approved[s.id] || !!doneFrom[s.id];
  return {
    answers,
    approved,
    skipped: row?.skipped ?? [],
    homework: obj<HomeworkSettings>(row?.homework),
    shareToken: row?.shareToken ?? null,
    done,
    doneFrom,
    db: isDatabaseConfigured(),
    ai: hasAnthropicKey(),
  };
}

export interface WizardPatch {
  answers?: Partial<WizardAnswers>;
  homework?: Partial<HomeworkSettings>;
  approve?: StepId;
  unapprove?: StepId;
  skip?: StepId;
  unskip?: StepId;
  shareToken?: "new";
}

export async function saveWizard(patch: WizardPatch): Promise<WizardState> {
  const row = await readRow();
  // One level deep: saving one plumbing task's note keeps the others.
  const prev = obj<Record<string, unknown>>(row?.answers);
  const answers: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch.answers ?? {})) {
    const was = prev[k];
    answers[k] = v && typeof v === "object" && !Array.isArray(v) && was && typeof was === "object" && !Array.isArray(was) ? { ...was, ...v } : v;
  }
  const approved = { ...obj<Record<string, string>>(row?.approved) };
  const homework: HomeworkSettings = { ...obj<HomeworkSettings>(row?.homework), ...(patch.homework ?? {}) };
  let skipped = row?.skipped ?? [];
  const now = new Date().toISOString();
  if (patch.approve) {
    approved[patch.approve] = now;
    homework.lastProgressAt = now;
    skipped = skipped.filter((s) => s !== patch.approve);
  }
  if (patch.unapprove) delete approved[patch.unapprove];
  if (patch.skip && !skipped.includes(patch.skip)) skipped = [...skipped, patch.skip];
  if (patch.unskip) skipped = skipped.filter((s) => s !== patch.unskip);
  if (patch.answers && !patch.approve) homework.lastProgressAt = homework.lastProgressAt ?? now;
  if (!homework.startedAt) homework.startedAt = now;
  const shareToken = patch.shareToken === "new" ? randomBytes(12).toString("base64url") : row?.shareToken ?? null;
  const data = {
    answers: answers as object,
    approved: approved as object,
    skipped,
    homework: homework as object,
    shareToken,
  };
  await prisma.studioWizard.upsert({ where: { tenant: TENANT }, create: { tenant: TENANT, ...data }, update: data });
  return getWizard();
}

/** The Google review link: the site config, or the link pasted in Setup → Google. */
export async function googleReviewUrl(): Promise<string | null> {
  if (studio.site.googleReviewUrl) return studio.site.googleReviewUrl;
  const row = await readRow();
  const note = obj<WizardAnswers>(row?.answers).plumbing?.google?.note ?? "";
  return /https:\/\/\S+/.exec(note)?.[0] ?? null;
}

/** The wizard row behind a one-pager share token, or null. */
export async function wizardByShareToken(token: string): Promise<boolean> {
  if (!isDatabaseConfigured() || !token) return false;
  const row = await prisma.studioWizard.findUnique({ where: { shareToken: token } }).catch(() => null);
  return !!row && row.tenant === TENANT;
}
