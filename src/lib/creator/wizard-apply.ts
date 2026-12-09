import { prisma } from "@/lib/prisma";
import { getBrandEssence, saveBrandEssence } from "@/lib/creator/essence-store";
import { createPillar, updatePillar } from "@/lib/creator/pillar-store";
import { slugifyPillarId, type Audience } from "@/lib/creator/pillars";
import { getTone, saveTone } from "@/lib/creator/tone-store";
import { createEmailDraft } from "@/lib/creator/email-store";
import { dayOfWeek, getWeeklyPlan, saveWeeklyPlan, weekStart, type PlanItem, type Weekday } from "@/lib/creator/plan";
import type { StepId } from "@/lib/creator/wizard-map";
import type { TwoWeekDraft, WizardAnswers } from "@/lib/creator/wizard-types";
import { studio } from "@/studio.config";
import { adapters } from "@/studio.adapters";

/*
  Approving a wizard step writes its answer into the real tab. SERVER ONLY.

    why       → Essence → Purpose (the "We exist to … so that …" line)
    pillars   → Pillar rows (the four; earlier ones are deactivated, never deleted)
    audience  → Audience → the reader (tone brief) + suggested audience cards
    drafts    → Blog drafts, Email drafts, Posts queue, Ad drafts, and the Plan calendar

  How, What and the essence paragraph live on the wizard row and show on
  the Essence tab's Why · How · What card.
*/

export async function applyApproval(step: StepId, a: WizardAnswers): Promise<void> {
  if (step === "why" && a.why?.statement) {
    await saveBrandEssence({ purpose: a.why.statement });
  }
  if (step === "pillars" && a.pillars?.proposed?.length) {
    const keep = new Set<string>();
    let order = 0;
    for (const p of a.pillars.proposed.slice(0, 4)) {
      const id = p.id || slugifyPillarId(p.name);
      keep.add(id);
      const input = { name: p.name, message: p.description, angles: p.ideas.slice(0, 5), sortOrder: order++, active: true };
      const updated = await updatePillar(id, input);
      if (!updated) await createPillar({ id, ...input, hashtags: [] });
    }
    await prisma.pillar.updateMany({ where: { id: { notIn: [...keep] }, active: true }, data: { active: false } });
  }
  if (step === "audience" && a.audience) {
    const { tone } = await getTone();
    if (a.audience.reader) await saveTone({ ...tone, audience: a.audience.reader });
    const profiles = a.audience.profiles ?? [];
    if (profiles.length) {
      const essence = await getBrandEssence();
      const kept = essence.audiences.filter((x) => !x.id.startsWith("wiz-"));
      const cards: Audience[] = profiles.map((p, i) => ({
        id: `wiz-${i + 1}`,
        name: p.name,
        sizeNote: "",
        source: "Wizard",
        subtype: "Suggested",
        status: "Suggested",
        created: new Date().toISOString().slice(0, 10),
        vb: { define: p.who, geo: a.audience?.location ?? "", best: p.problems, caution: `Meta: ${p.meta} · Google: ${p.google}` },
      }));
      await saveBrandEssence({ audiences: [...kept, ...cards] });
    }
  }
}

const paragraphs = (body: string) => body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Write one approved two-week draft into its real table and onto the Plan calendar. */
export async function writeDraft(d: TwoWeekDraft, startsOn: string): Promise<string> {
  let ref = "";
  let href = "/creator/plan";
  if (d.branch === "blog") {
    const ps = paragraphs(d.body);
    const { id } = await adapters.content.create({ title: d.title, excerpt: ps[0]?.slice(0, 240) ?? "", paragraphs: ps, img: null, loc: null, pillarId: d.pillarId, published: false });
    ref = `blog:${id}`;
    href = "/creator/blog";
  } else if (d.branch === "email") {
    const ps = paragraphs(d.body);
    const row = await createEmailDraft({ name: d.title, subject: d.title, html: ps.map((p) => `<p>${esc(p)}</p>`).join("\n"), text: d.body, pillarId: d.pillarId });
    ref = `email:${row.id}`;
    href = "/creator/email";
  } else if (d.branch === "post") {
    const row = await prisma.socialDraft.create({ data: { musingId: `post:wiz-${d.id}`, platform: "instagram", caption: d.body, link: studio.site.url, status: "approved", pillarId: d.pillarId } });
    ref = `post:${row.id}`;
    href = "/creator/social";
  } else {
    // Not every site has the AdDraft table (Ads is optional); without it the
    // approved ad stays on the wizard and the calendar.
    const ads = (prisma as unknown as { adDraft?: { create(args: { data: Record<string, unknown> }): Promise<{ id: string }> } }).adDraft;
    if (ads) {
      const row = await ads.create({ data: { name: d.title, imageUrl: "", message: d.body, headline: d.title, link: studio.site.url, status: "draft" } });
      ref = `ad:${row.id}`;
      href = "/creator/ads";
    } else ref = "ad:wizard";
  }

  // Onto the calendar: the week the draft falls in, at the plan's post time.
  const start = new Date(startsOn);
  const when = new Date(start.getTime() + d.day * 86400000);
  const ws = weekStart(when);
  const day = (Math.round((when.getTime() - ws.getTime()) / 86400000) % 7) as Weekday;
  const at = dayOfWeek(ws, day, "09:00");
  const plan = await getWeeklyPlan(ws);
  const item: PlanItem = {
    id: `wiz-${d.id}`,
    kind: d.branch === "email" ? "email" : d.branch === "blog" ? "blog" : "post",
    at: at.toISOString(),
    day,
    title: d.branch === "ad" ? `Ad: ${d.title}` : d.title,
    note: "From the wizard's first two weeks",
    state: "approved",
    pillarId: d.pillarId,
    href,
  };
  const items = [...(plan?.items ?? []).filter((i) => i.id !== item.id), item].sort((x, y) => x.at.localeCompare(y.at));
  await saveWeeklyPlan(ws, items, plan?.summary ?? "");
  return ref;
}
