import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AI_NOT_CONFIGURED, aiErrorMessage, generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { brandSystemPrompt, loadBrandContext } from "@/lib/creator/brand-context";
import { creatorDbGuard, errorResponse, readJson } from "@/lib/creator/guard";
import { addAsks } from "@/lib/creator/testimonials";
import { TENANT } from "@/lib/creator/wizard-store";
import { studio } from "@/studio.config";

/*
  /api/creator/testimonials — the Testimonials tab.

    GET → { testimonials, asks }
    POST { action: "ask", customers: [{ name, email }], trigger, days, note } → { added }
    POST { action: "import", csv }                                       → { customers }  (parsed, not saved)
    POST { action: "draft-ask", sample? }                                → { note }       (AI, in the owner's voice)
    POST { action: "suggest" }                                           → { fits: [{ id, pillarId, use }] }
    PUT  { id, status?, starred?, pillarId? }                            → { ok }
    PUT  { askId, stop: true }                                           → { ok }

  Approve, tag, star and hide only; the words are the customer's and are
  never edited here.
*/
export const runtime = "nodejs";

type Body = {
  action?: string;
  customers?: Array<{ name: string; email: string }>;
  trigger?: string;
  days?: number;
  note?: string;
  csv?: string;
  sample?: string;
  id?: string;
  askId?: string;
  stop?: boolean;
  status?: string;
  starred?: boolean;
  pillarId?: string | null;
};

export async function GET() {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  const [testimonials, asks] = await Promise.all([
    prisma.testimonial.findMany({ where: { tenant: TENANT }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.testimonialAsk.findMany({ where: { tenant: TENANT }, orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  return NextResponse.json({ testimonials, asks });
}

export async function POST(req: Request) {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  const b = await readJson<Body>(req);
  if (!b) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  try {
    if (b.action === "ask") {
      const trigger = ["job-done", "purchase", "days-after"].includes(b.trigger ?? "") ? b.trigger! : "job-done";
      const added = await addAsks(b.customers ?? [], { trigger, days: Number(b.days) || 0, note: b.note ?? "" });
      return NextResponse.json({ added });
    }
    if (b.action === "import") {
      const customers = (b.csv ?? "").split(/\r?\n/).map((line) => {
        const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ""));
        const email = cells.find((c) => /@/.test(c)) ?? "";
        const name = cells.filter((c) => c && c !== email).join(" ");
        return { name, email };
      }).filter((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email));
      return NextResponse.json({ customers });
    }
    if (b.action === "draft-ask" || b.action === "suggest") {
      if (!hasAnthropicKey()) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });
      const ctx = await loadBrandContext();
      const role = `You help ${studio.site.ownerFull} of ${studio.site.name}.`;
      if (b.action === "draft-ask") {
        const out = await generateJson<{ note: string }>({
          system: brandSystemPrompt(ctx, { role, extra: "Write a short, personal email asking a customer for a testimonial. 3-5 sentences, first person, warm and plain. Say it takes two minutes and is four short questions. Do not offer anything in return, and do not ask only for a good review. No subject line, no link (it is added below), no sign-off name." }),
          user: `${b.sample ? `Here is an email ${studio.site.owner} wrote, for voice: """${b.sample.slice(0, 3000)}"""\n` : ""}Start with "Hi {first name},". Return JSON { note }.`,
          schema: { type: "object", additionalProperties: false, required: ["note"], properties: { note: { type: "string" } } },
          maxTokens: 700,
        });
        return NextResponse.json({ note: out.note });
      }
      const rows = await prisma.testimonial.findMany({ where: { tenant: TENANT, status: { in: ["new", "approved"] }, quote: { not: "" } }, take: 40 });
      if (!rows.length) return NextResponse.json({ fits: [] });
      const out = await generateJson<{ fits: Array<{ id: string; pillarId: string; use: string }> }>({
        system: brandSystemPrompt(ctx, { role, includePillars: true, extra: "Match each testimonial to the content pillar it supports best, and say in one line where it fits (a post, an email, the website, an ad). Do not change any quote." }),
        user: `Pillars: ${JSON.stringify(ctx.pillars.map((p) => ({ id: p.id, name: p.name })))}\nTestimonials: ${JSON.stringify(rows.map((r) => ({ id: r.id, quote: r.quote })))}\nReturn JSON { fits: [{ id, pillarId, use }] }.`,
        schema: { type: "object", additionalProperties: false, required: ["fits"], properties: { fits: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "pillarId", "use"], properties: { id: { type: "string" }, pillarId: { type: "string" }, use: { type: "string" } } } } } },
        maxTokens: 2000,
      });
      return NextResponse.json({ fits: out.fits });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: aiErrorMessage(e) }, { status: 502 });
  }
}

export async function PUT(req: Request) {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  const b = await readJson<Body>(req);
  if (!b) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  try {
    if (b.askId && b.stop) {
      await prisma.testimonialAsk.updateMany({ where: { id: b.askId, tenant: TENANT }, data: { status: "stopped" } });
      return NextResponse.json({ ok: true });
    }
    const row = b.id ? await prisma.testimonial.findUnique({ where: { id: b.id } }) : null;
    if (!row || row.tenant !== TENANT) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const data: { status?: string; starred?: boolean; pillarId?: string | null } = {};
    if (b.status && ["new", "approved", "hidden"].includes(b.status)) {
      if (row.status === "private") return NextResponse.json({ error: "Private notes (1-3 stars) are never published." }, { status: 409 });
      if (b.status === "approved" && !row.quoteApprovedAt) return NextResponse.json({ error: "The customer hasn't approved this quote yet, so it can't be published." }, { status: 409 });
      data.status = b.status;
    }
    if (typeof b.starred === "boolean") data.starred = b.starred;
    if (b.pillarId !== undefined) data.pillarId = b.pillarId || null;
    await prisma.testimonial.update({ where: { id: row.id }, data });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
