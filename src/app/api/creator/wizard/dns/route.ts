import { NextResponse } from "next/server";
import { resolveTxt } from "node:dns/promises";
import { creatorGuard } from "@/lib/creator/guard";
import { studio } from "@/studio.config";

/*
  GET /api/creator/wizard/dns — the done check for Plumbing → Email sending.
  Looks up the site domain's SPF, DMARC and DKIM records in public DNS.
  DKIM selectors differ by sender, so the common ones are tried.
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SELECTORS = ["resend", "google", "default", "selector1", "selector2", "k1", "s1", "mail", "dkim"];

async function txt(name: string): Promise<string[]> {
  try { return (await resolveTxt(name)).map((r) => r.join("")); } catch { return []; }
}

export async function GET() {
  const blocked = await creatorGuard();
  if (blocked) return blocked;
  const domain = studio.site.domain.replace(/^www\./, "");
  const [root, dmarc, ...dk] = await Promise.all([txt(domain), txt(`_dmarc.${domain}`), ...SELECTORS.map((s) => txt(`${s}._domainkey.${domain}`))]);
  const dkimAt = SELECTORS.find((_, i) => dk[i].some((r) => /v=DKIM1|k=rsa|p=/.test(r))) ?? null;
  const out = {
    domain,
    spf: root.some((r) => r.startsWith("v=spf1")),
    dmarc: dmarc.some((r) => r.startsWith("v=DMARC1")),
    dkim: !!dkimAt,
    dkimSelector: dkimAt,
  };
  return NextResponse.json({ ...out, ok: out.spf && out.dmarc && out.dkim });
}
