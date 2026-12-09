import { NextResponse } from "next/server";
import { AI_NOT_CONFIGURED, aiErrorMessage, generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { brandSystemPrompt, loadBrandContext } from "@/lib/creator/brand-context";
import { creatorGuard, readJson } from "@/lib/creator/guard";
import { getWizard } from "@/lib/creator/wizard-store";
import { stepById } from "@/lib/creator/wizard-map";
import type { AudienceProfile, TwoWeekDraft, WizardPillar } from "@/lib/creator/wizard-types";
import { studio } from "@/studio.config";

/*
  POST /api/creator/wizard/ai { kind, ... } — the wizard's AI help. Nothing
  is saved here; the wizard shows the options and the owner picks or edits.

    why            → { options: [3 "We exist to … so that …"] }
    how            → { principles: [3-4] }
    what           → { items: [{ name, tie }] }        ties each offer to the why
    essence        → { paragraph }
    pillars        { replace?: number } → { pillars: WizardPillar[4] } (or one, when replace is set)
    audience       → { reader, profiles: AudienceProfile[2-3] }
    plumbing-help  { step, question } → { answer }
    two-weeks      → { drafts: TwoWeekDraft[] }
    list-building  → { magnet, offer, campaign }
*/
export const runtime = "nodejs";

type Body = { kind: string; replace?: number; step?: string; question?: string };

const RULES = `Write in plain, short sentences, in the owner's own voice. No hype, no exclamation marks. Never quote or name any author or thinker. Never invent customers, results, numbers or testimonials.`;
const WHY_FIRST = `Every piece opens with the why (why this matters to the reader) or a how principle, before any product or offer is named.`;

const S = {
  str: { type: "string" },
  strs: { type: "array", items: { type: "string" } },
};
const objOf = (props: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });

export async function POST(req: Request) {
  const blocked = await creatorGuard();
  if (blocked) return blocked;
  if (!hasAnthropicKey()) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });
  const b = await readJson<Body>(req);
  if (!b?.kind) return NextResponse.json({ error: "kind is required" }, { status: 400 });
  try {
    const [ctx, w] = await Promise.all([loadBrandContext(), getWizard()]);
    const a = w.answers;
    const role = `You help ${studio.site.ownerFull} write down the identity of ${studio.site.name}, one step at a time.`;
    const sys = (extra: string) => brandSystemPrompt(ctx, { role, includePillars: true, extra: `${RULES}\n${extra}` });
    const golden = [
      a.why?.statement && `WHY: ${a.why.statement}`,
      a.how?.principles?.length && `HOW (principles): ${a.how.principles.join("; ")}`,
      a.what?.items?.length && `WHAT: ${a.what.items.map((i) => `${i.name}${i.tie ? ` (${i.tie})` : ""}`).join("; ")}`,
      a.essence?.paragraph && `ESSENCE: ${a.essence.paragraph}`,
    ].filter(Boolean).join("\n");

    if (b.kind === "why") {
      const out = await generateJson<{ options: string[] }>({
        system: sys("Draft a why statement, starting from why, then how, then what. The form is exactly: \"We exist to ___ so that ___.\" Under 30 words. Use the owner's answers, not generic purpose language."),
        user: `Proudest moments: ${a.why?.proud ?? ""}\nWhy they started, and what bugged them about how others did it: ${a.why?.started ?? ""}\nWhat customers are really thanking them for: ${a.why?.thanks ?? ""}\nGive 3 different versions. Return JSON { options: [3 strings] }.`,
        schema: objOf({ options: S.strs }), maxTokens: 900,
      });
      return NextResponse.json({ options: out.options.slice(0, 3) });
    }
    if (b.kind === "how") {
      const out = await generateJson<{ principles: string[] }>({
        system: sys("Turn the owner's answers into 3 or 4 short guiding principles: how they do the work. Each is one line, under 12 words, starts with a verb, and could be checked against a real day's work."),
        user: `${golden}\nWhat they do that others don't or won't: ${a.how?.different ?? ""}\nWhat they would never compromise on: ${a.how?.never ?? ""}\nReturn JSON { principles: [3-4 strings] }.`,
        schema: objOf({ principles: S.strs }), maxTokens: 700,
      });
      return NextResponse.json({ principles: out.principles.slice(0, 4) });
    }
    if (b.kind === "what") {
      const items = a.what?.items ?? [];
      const out = await generateJson<{ items: Array<{ name: string; tie: string }> }>({
        system: sys("For each product or service, write one plain line that ties it to the why: what it does for the customer, in the why's terms. Keep the owner's names for the products exactly."),
        user: `${golden}\nProducts and services: ${JSON.stringify(items.map((i) => i.name))}\nReturn JSON { items: [{ name, tie }] } in the same order.`,
        schema: objOf({ items: { type: "array", items: objOf({ name: S.str, tie: S.str }) } }), maxTokens: 1200,
      });
      return NextResponse.json({ items: out.items });
    }
    if (b.kind === "essence") {
      const out = await generateJson<{ paragraph: string }>({
        system: sys("Combine the why, how and what into one essence paragraph: why first, then how, then what. 3 to 5 sentences, first person plural or the owner's usual voice."),
        user: `${golden}\nReturn JSON { paragraph }.`,
        schema: objOf({ paragraph: S.str }), maxTokens: 900,
      });
      return NextResponse.json({ paragraph: out.paragraph });
    }
    if (b.kind === "pillars") {
      const have = a.pillars?.proposed ?? [];
      const one = typeof b.replace === "number";
      const out = await generateJson<{ pillars: WizardPillar[] }>({
        system: sys(`Propose content pillars: the few things this business talks about again and again. Each pillar is tied to the WHY or to one HOW principle (put the exact words in "link"), has a one-line description, and 5 example ideas. Every idea leads with why it matters to the reader, never with the product. ${WHY_FIRST}`),
        user: `${golden}\n${one ? `Keep these pillars: ${JSON.stringify(have.filter((_, i) => i !== b.replace).map((p) => p.name))}. Propose ONE new pillar to replace "${have[b.replace!]?.name ?? ""}", different from the others.` : "Propose 4 pillars."}\nReturn JSON { pillars: [{ name (2-4 words), description, link, ideas: [5] }] }.`,
        schema: objOf({ pillars: { type: "array", items: objOf({ name: S.str, description: S.str, link: S.str, ideas: S.strs }) } }), maxTokens: 2500, effort: "medium",
      });
      return NextResponse.json({ pillars: out.pillars.slice(0, one ? 1 : 4) });
    }
    if (b.kind === "audience") {
      const au = a.audience ?? {};
      const out = await generateJson<{ reader: string; profiles: AudienceProfile[] }>({
        system: sys("Build audience profiles from the owner's answers. The reader is one or two sentences describing the one person every piece is written to. Each profile names a real kind of customer, what bugs them, and where they spend time online, then suggests Meta targeting (location radius, age, interests) and Google targeting (search phrases and area) in plain words."),
        user: `${golden}\nIdeal customer: ${au.ideal ?? ""}\nLocation: ${au.location ?? studio.site.location}\nTheir problems: ${au.problems ?? ""}\nWhere they spend time online: ${au.online ?? ""}\nReturn JSON { reader, profiles: [2-3 of { name, who, problems, where, meta, google }] }.`,
        schema: objOf({ reader: S.str, profiles: { type: "array", items: objOf({ name: S.str, who: S.str, problems: S.str, where: S.str, meta: S.str, google: S.str }) } }), maxTokens: 2000, effort: "medium",
      });
      return NextResponse.json({ reader: out.reader, profiles: out.profiles.slice(0, 3) });
    }
    if (b.kind === "plumbing-help") {
      const step = stepById(b.step ?? "");
      if (!step) return NextResponse.json({ error: "step is required" }, { status: 400 });
      const out = await generateJson<{ answer: string }>({
        system: `You help a non-technical small-business owner (${studio.site.owner}, ${studio.site.name}, site ${studio.site.domain}) with one setup task. Answer in plain steps, no jargon, under 150 words. If you are not sure where a button is today, say where to look instead of guessing.`,
        user: `Task: ${step.title}. Our steps: ${(step.how ?? []).join(" ")}\nTheir question: ${b.question ?? "What do I do first?"}\nReturn JSON { answer }.`,
        schema: objOf({ answer: S.str }), maxTokens: 900,
      });
      return NextResponse.json({ answer: out.answer });
    }
    if (b.kind === "two-weeks") {
      const pillars = ctx.pillars.map((p) => ({ id: p.id, name: p.name, message: p.message }));
      const out = await generateJson<{ drafts: Array<Omit<TwoWeekDraft, "id" | "approvedAt" | "writtenTo">> }>({
        system: sys(`Draft the first two weeks of content as one umbrella: the essence and pillars on top, four branches under it (blog, email, post, ad). Same theme, four variations. ${WHY_FIRST} Set opensWith honestly: "why", "how" or "product". Blog bodies are 4-6 short paragraphs separated by blank lines. Emails are 3-5 short paragraphs. Posts are 2-4 sentences. Ads are a headline (title) and 1-2 sentences of primary text. The offer is: ${studio.offer.title}.`),
        user: `${golden}\nPillars: ${JSON.stringify(pillars)}\nDraft 14 days: 2 blog, 2 email, 6 post, 2 ad. Spread them across days 0-13 and across the pillars. Return JSON { drafts: [{ branch, day, title, body, pillarId, opensWith }] }.`,
        schema: objOf({ drafts: { type: "array", items: objOf({ branch: { type: "string", enum: ["blog", "email", "post", "ad"] }, day: { type: "integer" }, title: S.str, body: S.str, pillarId: { type: ["string", "null"] }, opensWith: { type: "string", enum: ["why", "how", "product"] } }) } }),
        maxTokens: 9000, effort: "medium",
      });
      const drafts: TwoWeekDraft[] = out.drafts.map((d, i) => ({ ...d, id: `d${Date.now().toString(36)}${i}`, day: Math.max(0, Math.min(13, d.day)), pillarId: pillars.some((p) => p.id === d.pillarId) ? d.pillarId : null }));
      return NextResponse.json({ drafts });
    }
    if (b.kind === "list-building") {
      const out = await generateJson<{ magnet: string; offer: string; campaign: string }>({
        system: sys("Draft list building from the pillars and audience: a lead magnet (something useful and free people trade an email for), a one-sentence signup offer for the site form, and a first list-growth campaign in 3-5 plain steps. Lead with why it helps the reader."),
        user: `${golden}\nReader: ${a.audience?.reader ?? ctx.tone.audience}\nReturn JSON { magnet, offer, campaign }.`,
        schema: objOf({ magnet: S.str, offer: S.str, campaign: S.str }), maxTokens: 1200,
      });
      return NextResponse.json(out);
    }
    return NextResponse.json({ error: `Unknown kind "${b.kind}"` }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: aiErrorMessage(e) }, { status: 502 });
  }
}
