import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { studio } from "@/studio.config";

/*
  GET /api/creator/public/hw?t=<token>&open=1        → 1x1 gif, marks opened
  GET /api/creator/public/hw?t=<token>&go=<url>      → marks clicked, redirects
  Public (homework emails are read outside the studio). Redirects only to
  this site, never elsewhere.
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");

export async function GET(req: Request) {
  const u = new URL(req.url);
  const t = u.searchParams.get("t") ?? "";
  const go = u.searchParams.get("go");
  if (isDatabaseConfigured() && t) {
    const data = go ? { clickedAt: new Date(), openedAt: new Date() } : { openedAt: new Date() };
    await prisma.homeworkEmail.updateMany({ where: { token: t, ...(go ? { clickedAt: null } : { openedAt: null }) }, data }).catch(() => undefined);
  }
  if (!go) return new NextResponse(GIF, { headers: { "content-type": "image/gif", "cache-control": "no-store" } });
  const site = new URL(studio.site.url);
  let dest: URL;
  try { dest = new URL(go, site); } catch { dest = new URL("/creator/start", site); }
  if (dest.host !== site.host && dest.host !== u.host) dest = new URL("/creator/start", site);
  return NextResponse.redirect(dest);
}
