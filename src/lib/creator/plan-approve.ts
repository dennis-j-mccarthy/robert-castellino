import { SignJWT, jwtVerify } from "jose";
import { generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { brandSystemPrompt, loadBrandContext } from "@/lib/creator/brand-context";
import { absoluteImageUrl, loadLibrary } from "@/lib/creator/library";
import { SITE } from "@/lib/creator/pillars";
import { CAPTION_LIMITS, PLATFORM_BRIEF, clamp } from "@/lib/creator/social";
import { recordPost } from "@/lib/creator/social-queue";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { publishPagePost } from "@/lib/studio-meta/graph";
import { getConnection, isConnected } from "@/lib/studio-meta/store";
import { studio } from "@/studio.config";
import type { PlanItem } from "./plan-types";

/*
  Approve by email. The Monday run turns each post slot into a SocialDraft
  (photo + caption + time) and the plan email carries signed Approve / Skip
  links. A link opens a confirm page (so mail scanners that open links can't
  approve anything); the button there schedules the post on the Facebook Page
  or drops it. Nothing goes out without that click.
*/

const AUD = "plan-approve";
const TTL = "10d";
/** Meta takes scheduled posts 10 minutes to 30 days ahead. */
const MIN_LEAD_MS = 15 * 60 * 1000;

function secret(): Uint8Array | null {
  const s = process.env.ADMIN_JWT_SECRET;
  return s && s.length >= 16 ? new TextEncoder().encode(s) : null;
}

export type ApproveAction = "approve" | "skip" | "all";
export interface ApproveClaim { action: ApproveAction; draftId?: string; week?: string }

export async function approveLink(claim: ApproveClaim): Promise<string | null> {
  const key = secret();
  if (!key) return null;
  const t = await new SignJWT({ ...claim }).setProtectedHeader({ alg: "HS256" }).setAudience(AUD).setIssuedAt().setExpirationTime(TTL).sign(key);
  return `${SITE.url}/api/creator/plan/approve?t=${encodeURIComponent(t)}`;
}

export async function readApproveToken(t: string): Promise<ApproveClaim | null> {
  const key = secret();
  if (!key || !t) return null;
  try {
    const { payload } = await jwtVerify(t, key, { audience: AUD, algorithms: ["HS256"] });
    const action = payload.action;
    if (action !== "approve" && action !== "skip" && action !== "all") return null;
    return { action, draftId: typeof payload.draftId === "string" ? payload.draftId : undefined, week: typeof payload.week === "string" ? payload.week : undefined };
  } catch {
    return null;
  }
}

/* ───────── drafting the week's posts ───────── */

async function writeCaption(item: PlanItem): Promise<string> {
  const lib = await loadLibrary().catch(() => null);
  const it = item.image ? lib?.items.find((i) => i.src === item.image!.src) : undefined;
  const about = it ? [it.title ?? it.label, it.loc, it.blurb, it.inBook ? `(this plate is in the book${it.bookPage ? `, page ${it.bookPage}` : ""})` : ""].filter(Boolean).join(" — ") : item.image?.label ?? "";
  const fallback = () => {
    const name = it?.title ?? it?.label ?? item.image?.label ?? "";
    const where = it?.loc && it.loc !== name ? ` · ${it.loc}` : "";
    return `${name}${where}${it?.bookPage ? `\n\nOne of the plates in the book, page ${it.bookPage}.` : ""}\n\n${SITE.url}`.trim();
  };
  if (!hasAnthropicKey()) return fallback();
  try {
    const ctx = await loadBrandContext({ pillarId: item.pillarId ?? null });
    const data = await generateJson<{ caption?: unknown }>({
      system: brandSystemPrompt(ctx, {
        role: `You write ${studio.site.owner}'s social posts. Describe only what the image notes say is in the frame; never invent a place or a time.`,
        extra: `PLATFORM:\n${PLATFORM_BRIEF.facebook}`,
      }),
      user: `Write one ready-to-post Facebook caption for this photo.\nTHE IMAGE: ${about || "not described — write around light, land and the hour in general terms."}\n\nReturn it in caption.`,
      schema: { type: "object", additionalProperties: false, properties: { caption: { type: "string" } }, required: ["caption"] },
      maxTokens: 1200,
      effort: "low",
    });
    const c = String(data.caption ?? "").trim();
    return c ? clamp(c, CAPTION_LIMITS.facebook) : fallback();
  } catch (e) {
    console.error("[plan/approve] caption failed", e);
    return fallback();
  }
}

/** Give every post slot with a photo a SocialDraft. Returns the items with draftId set. */
export async function draftPlanPosts(items: PlanItem[], week: string): Promise<PlanItem[]> {
  if (!isDatabaseConfigured()) return items;
  const out: PlanItem[] = [];
  for (const item of items) {
    if (item.kind !== "post" || !item.image || item.draftId || item.state !== "suggested") {
      out.push(item);
      continue;
    }
    try {
      const caption = await writeCaption(item);
      const musingId = `plan:${week.slice(0, 10)}:${item.id}`;
      const data = { caption, image: item.image.src, pillarId: item.pillarId ?? null, status: "draft", scheduledAt: new Date(item.at), link: SITE.url };
      const row = await prisma.socialDraft.upsert({ where: { musingId_platform: { musingId, platform: "facebook" } }, create: { musingId, platform: "facebook", hashtags: null, ...data }, update: data });
      const href = `/creator/social?${new URLSearchParams({ draftId: row.id, imageId: item.image.src, caption: caption.slice(0, 500), platform: "facebook" }).toString()}#make`;
      out.push({ ...item, draftId: row.id, caption, state: "drafted", href });
    } catch (e) {
      console.error("[plan/approve] draft failed", e);
      out.push(item);
    }
  }
  return out;
}

/* ───────── acting on a click ───────── */

export interface ActResult { ok: boolean; message: string }

async function markPlan(draftId: string, state: PlanItem["state"]) {
  const rows = await prisma.weeklyPlan.findMany({ orderBy: { weekStart: "desc" }, take: 4 }).catch(() => []);
  for (const r of rows) {
    const items = (r.items as unknown as PlanItem[]) ?? [];
    if (!items.some((i) => i.draftId === draftId)) continue;
    await prisma.weeklyPlan.update({ where: { weekStart: r.weekStart }, data: { items: items.map((i) => (i.draftId === draftId ? { ...i, state } : i)) as unknown as object } });
    return;
  }
}

export async function draftForPreview(draftId: string) {
  return prisma.socialDraft.findUnique({ where: { id: draftId }, select: { id: true, caption: true, image: true, status: true, scheduledAt: true } }).catch(() => null);
}

export async function approveDraft(draftId: string): Promise<ActResult> {
  const row = await prisma.socialDraft.findUnique({ where: { id: draftId } }).catch(() => null);
  if (!row) return { ok: false, message: "That post isn't there any more." };
  if (row.status === "scheduled" || row.status === "posted") return { ok: true, message: "Already scheduled." };
  const conn = await getConnection();
  if (!isConnected(conn)) return { ok: false, message: "Facebook isn't connected in the creator suite." };
  const at = Math.max(row.scheduledAt?.getTime() ?? 0, Date.now() + MIN_LEAD_MS);
  const scheduledAt = new Date(at).toISOString();
  const imageUrl = row.image ? absoluteImageUrl(row.image) : undefined;
  try {
    const r = await publishPagePost({ pageId: conn.pageId!, pageToken: conn.pageToken!, message: row.caption, imageUrl, scheduledAt });
    await recordPost({ draftId: row.id, platform: "facebook", caption: row.caption, imageUrl: row.image, pillarId: row.pillarId, outcome: { ok: true, id: r.id, scheduled: true, scheduledAt } });
    await markPlan(row.id, "scheduled");
    return { ok: true, message: `Scheduled for ${new Intl.DateTimeFormat("en-US", { timeZone: studio.site.timeZone ?? "America/Denver", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at))}.` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Post failed.";
    await recordPost({ draftId: row.id, platform: "facebook", caption: row.caption, imageUrl: row.image, pillarId: row.pillarId, outcome: { ok: false, error: msg } });
    return { ok: false, message: msg };
  }
}

export async function skipDraft(draftId: string): Promise<ActResult> {
  const row = await prisma.socialDraft.findUnique({ where: { id: draftId } }).catch(() => null);
  if (!row) return { ok: true, message: "Skipped." };
  if (row.status === "scheduled" || row.status === "posted") return { ok: false, message: "It's already scheduled; cancel it in the creator suite." };
  await prisma.socialDraft.delete({ where: { id: row.id } }).catch(() => undefined);
  await markPlan(row.id, "skipped");
  return { ok: true, message: "Skipped. It won't post." };
}

export async function approveWeek(week: string): Promise<ActResult> {
  const row = await prisma.weeklyPlan.findUnique({ where: { weekStart: new Date(week) } }).catch(() => null);
  const ids = ((row?.items as unknown as PlanItem[]) ?? []).filter((i) => i.kind === "post" && i.draftId && i.state === "drafted").map((i) => i.draftId!);
  if (!ids.length) return { ok: true, message: "Nothing left to approve this week." };
  const results = [];
  for (const id of ids) results.push(await approveDraft(id));
  const bad = results.filter((r) => !r.ok);
  return bad.length ? { ok: false, message: `${ids.length - bad.length} scheduled, ${bad.length} failed: ${bad[0].message}` } : { ok: true, message: `All ${ids.length} posts scheduled.` };
}
