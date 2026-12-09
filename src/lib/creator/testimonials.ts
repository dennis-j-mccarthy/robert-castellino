import { randomBytes } from "node:crypto";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { TENANT } from "@/lib/creator/wizard-store";
import { emailShell } from "@/lib/creator/homework-mail";
import { studio } from "@/studio.config";
import { adapters } from "@/studio.adapters";

/*
  The testimonial gatherer. SERVER ONLY.

  Collect: one public link per business (and one per ask), no login.
  Ask:     the owner adds customers; the first ask goes on its due date, a
           reminder at 3 days, a final note at 7; any reply stops it.
  Route:   4-5 stars go to the quote step and the Google review link;
           1-3 stars become a private fix-it note, never published.
  Rules:   the studio never writes or invents a testimonial. The model only
           tightens the customer's own words, and the customer approves
           the edit before it can be used. Publish only with consent.
*/

const DAY = 86400000;
export const REMIND_DAYS = 3;
export const FINAL_DAYS = 7;

export const QUESTIONS = [
  { key: "before", q: "What was going on before you found us?" },
  { key: "why", q: "What made you choose us?" },
  { key: "after", q: "What changed after?" },
  { key: "recommend", q: "Who would you recommend us to?" },
] as const;

export function formUrl(token?: string): string {
  const path = studio.site.testimonialPath ?? "/say";
  const base = `${studio.site.url.replace(/\/$/, "")}${path}`;
  if (token) return `${base}/${token}`;
  return TENANT === "default" ? base : `${base}?b=${encodeURIComponent(TENANT)}`;
}

export const newToken = () => randomBytes(12).toString("base64url");

const s = (v: unknown, cap = 2000) => String(v ?? "").trim().slice(0, cap);

export interface SubmitInput {
  token?: string;
  name: string;
  email?: string;
  role?: string;
  stars: number;
  before?: string;
  why?: string;
  after?: string;
  recommend?: string;
  consent: string;
  photoUrl?: string | null;
  videoUrl?: string | null;
}

/** Save a customer's answers. Returns the row and, for 4-5 stars, a tightened quote for them to approve. */
export async function submitTestimonial(input: SubmitInput) {
  const stars = Math.max(1, Math.min(5, Math.round(Number(input.stars) || 0)));
  const consent = ["full", "initial", "anonymous"].includes(input.consent) ? input.consent : "anonymous";
  const ask = input.token ? await prisma.testimonialAsk.findUnique({ where: { token: input.token } }) : null;
  const row = await prisma.testimonial.create({
    data: {
      tenant: TENANT,
      askId: ask?.tenant === TENANT ? ask.id : null,
      name: s(input.name, 120) || "Customer",
      email: s(input.email, 200) || null,
      role: s(input.role, 120),
      stars,
      before: s(input.before),
      why: s(input.why),
      after: s(input.after),
      recommend: s(input.recommend),
      consent,
      consentAt: new Date(),
      photoUrl: input.photoUrl ? s(input.photoUrl, 600) : null,
      videoUrl: input.videoUrl ? s(input.videoUrl, 600) : null,
      status: stars <= 3 ? "private" : "new",
    },
  });
  if (ask && ask.tenant === TENANT) await prisma.testimonialAsk.update({ where: { id: ask.id }, data: { status: "replied", repliedAt: new Date() } });
  if (stars <= 3) return { id: row.id, private: true as const, quote: "" };
  const quote = await tightenQuote(row);
  await prisma.testimonial.update({ where: { id: row.id }, data: { quote } });
  return { id: row.id, private: false as const, quote };
}

/*
  Tighten the customer's answers into one short quote using only their own
  words and meaning. Without a model, the quote is their own "what changed"
  answer, untouched.
*/
async function tightenQuote(t: { before: string; why: string; after: string; recommend: string }): Promise<string> {
  const raw = [t.before, t.why, t.after].filter(Boolean).join(" ");
  if (!hasAnthropicKey() || raw.length < 40) return (t.after || raw).slice(0, 400);
  try {
    const out = await generateJson<{ quote: string }>({
      system: "You tighten a customer's own testimonial answers into one short quote (25-60 words) for them to approve. Use only their words and their meaning: cut, reorder and join, but never add a claim, a feeling, a number or a detail they did not say, and never make it stronger than they did. First person, as they wrote it.",
      user: `Before: ${t.before}\nWhy they chose us: ${t.why}\nWhat changed: ${t.after}\nReturn JSON { quote }.`,
      schema: { type: "object", additionalProperties: false, required: ["quote"], properties: { quote: { type: "string" } } },
      maxTokens: 600,
    });
    return out.quote.trim().slice(0, 600);
  } catch {
    return (t.after || raw).slice(0, 400);
  }
}

/** The customer approves (or edits and approves) their quote. Only within a day of sending it. */
export async function approveQuote(id: string, quote: string) {
  const row = await prisma.testimonial.findUnique({ where: { id } });
  if (!row || row.tenant !== TENANT || row.status === "private" || row.quoteApprovedAt) return false;
  if (Date.now() - row.createdAt.getTime() > DAY) return false;
  await prisma.testimonial.update({ where: { id }, data: { quote: s(quote, 600) || row.quote, quoteApprovedAt: new Date() } });
  return true;
}

/* ───────── asks ───────── */

export async function addAsks(customers: Array<{ name: string; email: string }>, opts: { trigger: string; days: number; note: string }) {
  const dueAt = new Date(Date.now() + Math.max(0, Math.min(90, opts.days)) * DAY);
  const rows = customers
    .map((c) => ({ name: s(c.name, 120), email: s(c.email, 200).toLowerCase() }))
    .filter((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email));
  for (const c of rows) {
    await prisma.testimonialAsk.create({ data: { tenant: TENANT, name: c.name || c.email.split("@")[0], email: c.email, trigger: opts.trigger, dueAt, note: s(opts.note, 3000), token: newToken() } });
  }
  return rows.length;
}

function askEmail(ask: { name: string; note: string; token: string }, stage: "ask" | "reminder" | "final") {
  const first = ask.name.split(/\s+/)[0];
  const link = formUrl(ask.token);
  const lead =
    stage === "ask" ? ask.note || `Hi ${first}, would you tell us how it went? It takes about two minutes, and it helps the next person decide.` :
    stage === "reminder" ? `Hi ${first}, just a gentle reminder in case this got buried. Two minutes, four short questions.` :
    `Hi ${first}, last note from us on this. If you have two minutes, we'd love to hear how it went. If not, no worries at all.`;
  const subject = stage === "ask" ? `A quick question from ${studio.site.short}` : stage === "reminder" ? `Still have two minutes?` : `Last note from ${studio.site.short}`;
  const unsub = `${studio.site.url.replace(/\/$/, "")}/api/creator/public/unsub?k=ask&t=${ask.token}`;
  return emailShell({ subject, paragraphs: lead.split(/\n{2,}/), button: { label: "Share how it went", href: link }, unsub, signoff: studio.site.owner });
}

/** Send asks that are due, reminders at 3 days, finals at 7. Stops on reply or unsubscribe. */
export async function runAsks(now = new Date()) {
  if (!isDatabaseConfigured() || !adapters.notify) return { sent: 0 };
  let sent = 0;
  const live = await prisma.testimonialAsk.findMany({ where: { tenant: TENANT, status: { in: ["scheduled", "asked", "reminded"] } }, take: 200 });
  for (const a of live) {
    let stage: "ask" | "reminder" | "final" | null = null;
    if (a.status === "scheduled" && a.dueAt <= now) stage = "ask";
    else if (a.status === "asked" && a.askedAt && now.getTime() - a.askedAt.getTime() >= REMIND_DAYS * DAY) stage = "reminder";
    else if (a.status === "reminded" && a.askedAt && now.getTime() - a.askedAt.getTime() >= FINAL_DAYS * DAY) stage = "final";
    if (!stage) continue;
    const mail = askEmail(a, stage);
    const ok = await adapters.notify.sendEmail({ to: a.email, ...mail });
    if (!ok) break;
    sent++;
    await prisma.testimonialAsk.update({
      where: { id: a.id },
      data: stage === "ask" ? { status: "asked", askedAt: now } : stage === "reminder" ? { status: "reminded", remindedAt: now } : { status: "final", finalAt: now },
    });
  }
  return { sent };
}
