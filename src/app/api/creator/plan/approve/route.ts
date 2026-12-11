import { absoluteImageUrl } from "@/lib/creator/library";
import { approveDraft, approveWeek, draftForPreview, readApproveToken, skipDraft, type ApproveClaim } from "@/lib/creator/plan-approve";
import { SITE } from "@/lib/creator/pillars";
import { TZ } from "@/lib/creator/plan-types";

/*
  GET  /api/creator/plan/approve?t=…  confirm page for a link in the Monday email
  POST /api/creator/plan/approve      (form, t=…) does it: schedule, skip, or approve the week

  The signed token is the permission (10 days, HS256 with ADMIN_JWT_SECRET), so
  no sign-in is needed. GET never changes anything: mail scanners open links.
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(body: string, status = 200) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Approve post</title></head>
<body style="margin:0;background:#f6f4ef;font-family:Georgia,serif;color:#1b1b1f"><div style="max-width:520px;margin:40px auto;padding:24px;background:#fff;border-radius:10px">
<p style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#b9871f;margin:0 0 10px">Creator studio</p>${body}
<p style="margin-top:24px;font-size:13px"><a href="${SITE.url}/creator/social" style="color:#45505f">Open the creator suite</a></p></div></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

const bad = () => page(`<h2>This link has expired</h2><p>Open the creator suite to approve this week's posts.</p>`, 400);

const BTN = "font-family:Arial,sans-serif;font-size:15px;padding:10px 18px;border-radius:6px;border:0;cursor:pointer";

export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  const claim = await readApproveToken(t);
  if (!claim) return bad();
  const form = (label: string, dark: boolean) =>
    `<form method="post" style="margin-top:16px"><input type="hidden" name="t" value="${esc(t)}"><button style="${BTN};${dark ? "background:#15161c;color:#fff" : "background:#eee;color:#1b1b1f"}">${label}</button></form>`;
  if (claim.action === "all") return page(`<h2>Approve all of this week's posts?</h2><p>Each one is scheduled on the Facebook Page for its planned time.</p>${form("Approve all", true)}`);
  const d = claim.draftId ? await draftForPreview(claim.draftId) : null;
  if (!d) return page(`<h2>Nothing to do</h2><p>That post was already handled or removed.</p>`);
  if (d.status === "scheduled" || d.status === "posted") return page(`<h2>Already scheduled</h2><p>${esc(d.caption)}</p>`);
  const when = d.scheduledAt ? new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d.scheduledAt) : "";
  const preview = `${d.image ? `<img src="${esc(absoluteImageUrl(d.image))}" style="width:100%;border-radius:8px;margin:6px 0 12px">` : ""}<p style="white-space:pre-line;line-height:1.5">${esc(d.caption)}</p>${when ? `<p style="font-size:14px;color:#6b665a">Planned for ${esc(when)}</p>` : ""}`;
  return claim.action === "approve"
    ? page(`<h2>Schedule this post?</h2>${preview}${form("Approve &amp; schedule", true)}`)
    : page(`<h2>Skip this post?</h2>${preview}${form("Skip it", false)}`);
}

async function act(claim: ApproveClaim) {
  if (claim.action === "all") return claim.week ? approveWeek(claim.week) : { ok: false, message: "Missing week." };
  if (!claim.draftId) return { ok: false, message: "Missing post." };
  return claim.action === "approve" ? approveDraft(claim.draftId) : skipDraft(claim.draftId);
}

export async function POST(req: Request) {
  const fd = await req.formData().catch(() => null);
  const claim = await readApproveToken(String(fd?.get("t") ?? ""));
  if (!claim) return bad();
  const r = await act(claim);
  return page(`<h2>${r.ok ? "Done" : "That didn't work"}</h2><p>${esc(r.message)}</p>`, r.ok ? 200 : 502);
}
