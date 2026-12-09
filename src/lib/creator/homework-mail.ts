import { studio } from "@/studio.config";

/*
  One plain, light email layout for homework and testimonial asks, with the
  CAN-SPAM footer: who it's from, the postal address, and a one-click
  unsubscribe. SERVER ONLY (no secrets, but only senders use it).
*/

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function emailShell(m: {
  subject: string;
  eyebrow?: string;
  paragraphs: string[];
  button?: { label: string; href: string };
  unsub: string;
  signoff?: string;
  pixel?: string;
}): { subject: string; text: string; html: string } {
  const accent = studio.brand.accent || "#c8543f";
  const address = studio.site.postalAddress ?? "";
  const footer = `${studio.site.name}${address ? ` · ${address}` : ""}`;
  const text = [
    ...(m.eyebrow ? [m.eyebrow.toUpperCase(), ""] : []),
    ...m.paragraphs.flatMap((p) => [p, ""]),
    ...(m.button ? [`${m.button.label}: ${m.button.href}`, ""] : []),
    ...(m.signoff ? [m.signoff, ""] : []),
    "--",
    footer,
    `Unsubscribe: ${m.unsub}`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d2430">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<div style="background:#fff;border:1px solid #e3e6ea;border-radius:10px;padding:26px 26px 20px">
${m.eyebrow ? `<div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${accent};font-weight:700;margin-bottom:12px">${esc(m.eyebrow)}</div>` : ""}
${m.paragraphs.map((p) => `<p style="font-size:15px;line-height:1.55;margin:0 0 14px">${esc(p)}</p>`).join("\n")}
${m.button ? `<p style="margin:20px 0 8px"><a href="${esc(m.button.href)}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:600;font-size:15px">${esc(m.button.label)}</a></p>` : ""}
${m.signoff ? `<p style="font-size:15px;margin:16px 0 0">${esc(m.signoff)}</p>` : ""}
</div>
<p style="font-size:12px;line-height:1.5;color:#8a929c;margin:16px 4px 0">${esc(footer)}<br><a href="${esc(m.unsub)}" style="color:#8a929c">Unsubscribe</a></p>
${m.pixel ? `<img src="${esc(m.pixel)}" width="1" height="1" alt="" style="display:block;border:0">` : ""}
</div></body></html>`;
  return { subject: m.subject, text, html };
}
