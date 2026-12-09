import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { saveWizard, TENANT } from "@/lib/creator/wizard-store";
import { studio } from "@/studio.config";

/*
  GET /api/creator/public/unsub?k=hw|ask&t=<token> — one-click unsubscribe.
    hw  → pauses homework emails for this business
    ask → stops the testimonial ask for that customer
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const page = (msg: string) => new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribed</title><body style="font-family:system-ui,sans-serif;max-width:480px;margin:60px auto;padding:0 20px;color:#1d2430"><h1 style="font-size:22px">${msg}</h1><p style="color:#6b7480">${studio.site.name}</p></body>`, { headers: { "content-type": "text/html; charset=utf-8" } });

export async function GET(req: Request) {
  const u = new URL(req.url);
  const k = u.searchParams.get("k");
  const t = u.searchParams.get("t") ?? "";
  if (!isDatabaseConfigured() || !t) return page("Nothing to unsubscribe.");
  if (k === "hw") {
    const row = await prisma.homeworkEmail.findUnique({ where: { token: t } }).catch(() => null);
    if (!row || row.tenant !== TENANT) return page("Nothing to unsubscribe.");
    await saveWizard({ homework: { paused: true } });
    return page("Done. No more homework emails.");
  }
  if (k === "ask") {
    const n = await prisma.testimonialAsk.updateMany({ where: { token: t, tenant: TENANT }, data: { status: "stopped" } }).catch(() => ({ count: 0 }));
    return page(n.count ? "Done. We won't email you about this again." : "Nothing to unsubscribe.");
  }
  return page("Nothing to unsubscribe.");
}
