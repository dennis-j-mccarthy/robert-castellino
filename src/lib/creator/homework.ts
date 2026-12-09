import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { getPlanSettings } from "@/lib/creator/plan";
import { phaseById } from "@/lib/creator/phases";
import { emailShell } from "@/lib/creator/homework-mail";
import { getWizard, saveWizard, TENANT } from "@/lib/creator/wizard-store";
import { isSetUp, nextStep, STEPS, wizardHref, type Step } from "@/lib/creator/wizard-map";
import { newToken } from "@/lib/creator/testimonials";
import { studio } from "@/studio.config";
import { adapters } from "@/studio.adapters";

/*
  Homework emails. SERVER ONLY. Run daily by the outreach cron.

    1. Welcome, on signup (the first time a homework address is saved):
       "Your first task: your essence", linking to the first step.
    2. Then one email per next unfinished step, every 2 days by default
       (homework.everyDays). Same gates as the wizard; done steps skipped.
    3. No progress in 5 days: a nudge naming what's left.
    4. When everything is set up: a final email (congrats, summary, the
       one-pager, Book a call), then homework pauses itself.

  Each email names its phase, uses that phase's problem line, gives one task,
  the time it takes and a deep link. Opens and clicks are tracked by token
  (/api/creator/public/hw); step completion is the wizard's own approval.
*/

const DAY = 86400000;
const NUDGE_DAYS = 5;
const base = () => studio.site.url.replace(/\/$/, "");

async function ownerAddress(to?: string): Promise<string> {
  if (to) return to;
  if (studio.site.ownerEmail) return studio.site.ownerEmail;
  return (await getPlanSettings().catch(() => null))?.notifyEmail ?? "";
}

async function firstLine(step: Step, doneCount: number): Promise<string> {
  const fallback = doneCount ? `You've finished ${doneCount} step${doneCount === 1 ? "" : "s"}. Here's the next one.` : `Here's where to start.`;
  if (!hasAnthropicKey()) return fallback;
  try {
    const out = await generateJson<{ line: string }>({
      system: `Write one warm, plain opening sentence (under 22 words) for a short homework email to ${studio.site.owner}, who runs ${studio.site.name}. No exclamation marks, no flattery, no invented facts.`,
      user: `They have finished ${doneCount} of ${STEPS.length - 1} setup steps. Today's step: ${step.title} (${phaseById(step.phase).label}). Return JSON { line }.`,
      schema: { type: "object", additionalProperties: false, required: ["line"], properties: { line: { type: "string" } } },
      maxTokens: 200,
    });
    return out.line.trim() || fallback;
  } catch {
    return fallback;
  }
}

async function send(kind: string, to: string, stepId: string | null, build: (track: { click: (href: string) => string; pixel: string; unsub: string }) => ReturnType<typeof emailShell>) {
  const token = newToken();
  const t = `${base()}/api/creator/public/hw?t=${token}`;
  const mail = build({ click: (href) => `${t}&go=${encodeURIComponent(href)}`, pixel: `${t}&open=1`, unsub: `${base()}/api/creator/public/unsub?k=hw&t=${token}` });
  const ok = await adapters.notify!.sendEmail({ to, ...mail });
  if (ok) await prisma.homeworkEmail.create({ data: { tenant: TENANT, kind, stepId, to, subject: mail.subject, token } });
  return ok;
}

export async function runHomework(now = new Date()): Promise<{ sent: string | null; reason?: string }> {
  if (!isDatabaseConfigured() || !adapters.notify) return { sent: null, reason: "No database or mail sender" };
  const w = await getWizard();
  const hw = w.homework;
  if (hw.paused) return { sent: null, reason: "Paused" };
  const to = await ownerAddress(hw.to);
  if (!to) return { sent: null, reason: "No homework address" };
  const doneCount = STEPS.filter((s) => s.id !== "finish" && w.done[s.id]).length;
  const nowIso = now.toISOString();

  if (isSetUp(w.done)) {
    if (hw.finalSentAt) return { sent: null, reason: "Finished" };
    const ok = await send("final", to, "finish", (tr) => emailShell({
      subject: `You're set up, ${studio.site.owner}`,
      eyebrow: "All four phases done",
      paragraphs: [
        `Identity, Plumbing, Messaging and Outreach are all set up. Your essence and pillars are written down, every connection is made, your first two weeks are approved, and your weekly targets are running.`,
        `Your one-pager has all of it on a single page. Share it, print it, or keep it in front of you.`,
        `If you'd like a second pair of eyes on what comes next, book a call with Built with AI: ${studio.site.bookCallUrl ?? "https://www.built-with-ai.site/contact"}`,
      ],
      button: { label: "Open your one-pager", href: tr.click(`${base()}/creator/one-pager`) },
      unsub: tr.unsub, pixel: tr.pixel, signoff: "Built with AI",
    }));
    if (ok) await saveWizard({ homework: { finalSentAt: nowIso, lastSentAt: nowIso, paused: true } });
    return { sent: ok ? "final" : null };
  }

  const step = nextStep(w.done, w.skipped);
  if (!step) return { sent: null, reason: "Nothing unlocked" };
  const phase = phaseById(step.phase);

  if (!hw.welcomeSentAt) {
    const first = STEPS.find((s) => !w.done[s.id]) ?? step;
    const ok = await send("welcome", to, first.id, (tr) => emailShell({
      subject: "Your first task: your essence",
      eyebrow: `Phase 1 · ${phaseById("identity").label}`,
      paragraphs: [
        `Welcome to your creator studio, ${studio.site.owner}. Over the next couple of weeks we'll set it up in four phases: Identity, Plumbing, Messaging and Outreach. One small task at a time.`,
        phaseById("identity").problem,
        `Your first task: your essence. ${first.task} About ${first.minutes} minutes.`,
      ],
      button: { label: "Start with your essence", href: tr.click(`${base()}${wizardHref(first.id)}`) },
      unsub: tr.unsub, pixel: tr.pixel, signoff: "Built with AI",
    }));
    if (ok) await saveWizard({ homework: { welcomeSentAt: nowIso, lastSentAt: nowIso, lastStepSent: first.id } });
    return { sent: ok ? "welcome" : null };
  }

  const every = Math.max(1, Math.min(14, hw.everyDays ?? 2));
  const sinceSent = hw.lastSentAt ? now.getTime() - new Date(hw.lastSentAt).getTime() : Infinity;
  const sinceProgress = hw.lastProgressAt ? now.getTime() - new Date(hw.lastProgressAt).getTime() : Infinity;
  const sinceNudge = hw.lastNudgeAt ? now.getTime() - new Date(hw.lastNudgeAt).getTime() : Infinity;

  if (sinceProgress >= NUDGE_DAYS * DAY && sinceNudge >= NUDGE_DAYS * DAY && sinceSent >= DAY) {
    const left = STEPS.filter((s) => s.id !== "finish" && !w.done[s.id]);
    const ok = await send("nudge", to, step.id, (tr) => emailShell({
      subject: `${left.length} step${left.length === 1 ? "" : "s"} left`,
      eyebrow: `Phase ${phase.n} · ${phase.label}`,
      paragraphs: [
        `It's been a few days. No pressure, but here's what's left: ${left.slice(0, 6).map((s) => s.title).join(", ")}${left.length > 6 ? ", and a few more" : ""}.`,
        `The next one is ${step.title}, about ${step.minutes} minutes.`,
      ],
      button: { label: `Do ${step.title}`, href: tr.click(`${base()}${wizardHref(step.id)}`) },
      unsub: tr.unsub, pixel: tr.pixel, signoff: "Built with AI",
    }));
    if (ok) await saveWizard({ homework: { lastNudgeAt: nowIso, lastSentAt: nowIso } });
    return { sent: ok ? "nudge" : null };
  }

  if (sinceSent < every * DAY) return { sent: null, reason: "Not due yet" };
  const line = await firstLine(step, doneCount);
  const ok = await send("step", to, step.id, (tr) => emailShell({
    subject: `${phase.label}: ${step.title}`,
    eyebrow: `Phase ${phase.n} · ${phase.label}`,
    paragraphs: [line, phase.problem, `Today's task: ${step.task} About ${step.minutes} minutes.`],
    button: { label: `Do ${step.title}`, href: tr.click(`${base()}${wizardHref(step.id)}`) },
    unsub: tr.unsub, pixel: tr.pixel, signoff: "Built with AI",
  }));
  if (ok) await saveWizard({ homework: { lastSentAt: nowIso, lastStepSent: step.id } });
  return { sent: ok ? "step" : null };
}

/** The last homework emails with opens, clicks and whether their step is done now. */
export async function homeworkLog(limit = 12) {
  if (!isDatabaseConfigured()) return [];
  const [rows, w] = await Promise.all([
    prisma.homeworkEmail.findMany({ where: { tenant: TENANT }, orderBy: { sentAt: "desc" }, take: limit }).catch(() => []),
    getWizard(),
  ]);
  return rows.map((r) => ({
    kind: r.kind,
    subject: r.subject,
    sentAt: r.sentAt.toISOString(),
    opened: !!r.openedAt,
    clicked: !!r.clickedAt,
    stepDone: r.stepId ? !!w.done[r.stepId as keyof typeof w.done] : false,
  }));
}
