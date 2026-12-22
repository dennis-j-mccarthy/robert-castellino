import { NextResponse } from "next/server";
import { creatorDbGuard, readJson } from "@/lib/creator/guard";
import { landingSlug } from "@/lib/creator/landing";
import { PRINT_PAGE_DEFAULTS, getGalleryPrints, type PrintPageSections } from "@/lib/print-page";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// POST { name, prints } → a draft print page. Editing, publishing and deleting
// go through /api/creator/landing/[slug], which owns the LandingPage rows.
export async function POST(req: Request) {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  const b = await readJson<{ name?: string; prints?: string[] }>(req);
  const name = String(b?.name ?? "").trim().slice(0, 120);
  if (!name) return NextResponse.json({ error: "Name the page first." }, { status: 400 });
  const forSale = new Set((await getGalleryPrints()).map((p) => p.img));
  const prints = (Array.isArray(b?.prints) ? b.prints : []).filter((img) => forSale.has(img));
  if (prints.length === 0) return NextResponse.json({ error: "Pick at least one print." }, { status: 400 });

  const base = landingSlug(name);
  let slug = base;
  for (let n = 2; await prisma.landingPage.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
  const sections: PrintPageSections = { eyebrow: PRINT_PAGE_DEFAULTS.eyebrow, valueProp: "", benefits: [], steps: [], ctaHeadline: "", ctaButton: "", prints };
  const page = await prisma.landingPage.create({
    data: { slug, keyword: name, title: name, h1: PRINT_PAGE_DEFAULTS.h1, intro: PRINT_PAGE_DEFAULTS.intro, body: "", heroImage: prints[0], sections: JSON.parse(JSON.stringify(sections)) },
  });
  return NextResponse.json({ page });
}
