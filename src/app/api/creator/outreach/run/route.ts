import { NextResponse } from "next/server";
import { adapters } from "@/studio.adapters";
import { isDatabaseConfigured } from "@/lib/prisma";
import { runHomework } from "@/lib/creator/homework";
import { runAsks } from "@/lib/creator/testimonials";
import { runWins } from "@/lib/creator/wins";

/*
  The daily outreach run: homework emails and testimonial asks, plus the
  good-news email on the cron.
    GET  with `Authorization: Bearer <CRON_SECRET>` — Vercel Cron (vercel.json)
    POST with the admin session — "Send now" in the wizard
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function run() {
  const [homework, asks] = await Promise.all([runHomework().catch((e) => ({ sent: null, reason: String(e) })), runAsks().catch(() => ({ sent: 0 }))]);
  return { homework, asks };
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ error: "No database" }, { status: 503 });
  const [outreach, wins] = await Promise.all([run(), runWins().catch((e) => ({ emailed: false, reason: String(e) }))]);
  console.log("[outreach]", JSON.stringify({ homework: outreach.homework, asks: outreach.asks, wins: { ...wins, to: undefined } }));
  return NextResponse.json({ ...outreach, wins });
}

export async function POST() {
  if (!(await adapters.auth.getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ error: "No database" }, { status: 503 });
  return NextResponse.json(await run());
}
