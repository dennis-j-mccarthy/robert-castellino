import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { readJson } from "@/lib/creator/guard";
import { approveQuote, submitTestimonial, type SubmitInput } from "@/lib/creator/testimonials";
import { googleReviewUrl, TENANT } from "@/lib/creator/wizard-store";

/*
  The public testimonial form's API. No login.

    POST { action: "submit", ...answers, consent, website? } → { id, private, quote, reviewUrl }
    POST { action: "approve", id, quote }                   → { ok }

  `website` is a honeypot: a filled one is dropped silently.
*/
export const runtime = "nodejs";

type Body = SubmitInput & { action?: string; id?: string; quote?: string; website?: string };

export async function POST(req: Request) {
  if (!isDatabaseConfigured()) return NextResponse.json({ error: "Not available right now." }, { status: 503 });
  const b = await readJson<Body>(req);
  if (!b) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    if (b.action === "approve") {
      const ok = await approveQuote(String(b.id ?? ""), String(b.quote ?? ""));
      return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "That link has expired." }, { status: 410 });
    }
    if (b.website) return NextResponse.json({ id: "", private: true, quote: "", reviewUrl: null });
    if (!b.name?.trim() || !b.stars) return NextResponse.json({ error: "Please add your name and a star rating." }, { status: 400 });
    if (b.token) {
      const ask = await prisma.testimonialAsk.findUnique({ where: { token: b.token } });
      if (!ask || ask.tenant !== TENANT) b.token = undefined;
    }
    const out = await submitTestimonial(b);
    return NextResponse.json({ ...out, reviewUrl: out.private ? null : await googleReviewUrl() });
  } catch {
    return NextResponse.json({ error: "Couldn't save that. Please try again." }, { status: 500 });
  }
}
