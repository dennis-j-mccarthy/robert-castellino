import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { publicName } from "@/lib/creator/one-pager-types";
import { TENANT } from "@/lib/creator/wizard-store";
import { studio } from "@/studio.config";

/*
  GET /api/creator/public/wall — the embeddable testimonial wall (an HTML
  page for an <iframe>). Only approved testimonials whose customer approved
  the quote, named per their consent. ?pillar=<id> narrows it.
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(req: Request) {
  const pillar = new URL(req.url).searchParams.get("pillar");
  const rows = isDatabaseConfigured()
    ? await prisma.testimonial.findMany({ where: { tenant: TENANT, status: "approved", quoteApprovedAt: { not: null }, ...(pillar ? { pillarId: pillar } : {}) }, orderBy: [{ starred: "desc" }, { createdAt: "desc" }], take: 24 }).catch(() => [])
    : [];
  const accent = studio.brand.accent || "#c8543f";
  const cards = rows.map((t) => `<figure><div class="s">${"★".repeat(t.stars)}</div><blockquote>&ldquo;${esc(t.quote)}&rdquo;</blockquote><figcaption>${t.photoUrl && t.consent !== "anonymous" ? `<img src="${esc(t.photoUrl)}" alt="">` : ""}<span>${esc(publicName(t.name, t.consent))}${t.role ? `<small>${esc(t.role)}</small>` : ""}</span></figcaption></figure>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(studio.site.name)} testimonials</title><style>
body{margin:0;font-family:system-ui,-apple-system,sans-serif;color:#1d2430;background:transparent}
.w{columns:280px;column-gap:14px;padding:6px}
figure{break-inside:avoid;margin:0 0 14px;background:#fff;border:1px solid #e3e6ea;border-radius:10px;padding:16px}
.s{color:${accent};letter-spacing:2px}
blockquote{margin:8px 0 12px;font-size:15px;line-height:1.5}
figcaption{display:flex;align-items:center;gap:10px;font-weight:600;font-size:14px}
figcaption img{width:36px;height:36px;border-radius:50%;object-fit:cover}
small{display:block;font-weight:400;color:#6b7480}
</style></head><body><div class="w">${cards || "<p style='color:#6b7480'>No testimonials yet.</p>"}</div></body></html>`;
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
