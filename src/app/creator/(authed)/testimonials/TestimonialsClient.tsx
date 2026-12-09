"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import Notice, { type NoticeState } from "@/components/creator/Notice";
import { api, copyText, errText } from "@/lib/creator/client";
import { publicName } from "@/lib/creator/one-pager-types";

/*
  Four parts, top to bottom: Collect (the link and QR), Ask (customers and
  their reminders), Manage (approve, tag by pillar, star, hide) and Use
  (post graphic, email snippet, website quote, the wall). Quotes are shown
  exactly as the customer approved them; there is no edit box for them.
*/

type T = { id: string; name: string; role: string; stars: number; before: string; why: string; after: string; recommend: string; quote: string; quoteApprovedAt: string | null; consent: string; photoUrl: string | null; videoUrl: string | null; status: string; starred: boolean; pillarId: string | null; createdAt: string; email: string | null };
type Ask = { id: string; name: string; email: string; trigger: string; dueAt: string; status: string; askedAt: string | null; repliedAt: string | null };

const TRIGGERS = [
  { id: "job-done", label: "When the job is done" },
  { id: "purchase", label: "After a purchase" },
  { id: "days-after", label: "A number of days after" },
];
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function TestimonialsClient({ link, wallUrl, pillars, db, ai, reviewUrl }: { link: string; wallUrl: string; pillars: Array<{ id: string; name: string }>; db: boolean; ai: boolean; reviewUrl: string | null }) {
  const [qr, setQr] = useState("");
  const [items, setItems] = useState<T[]>([]);
  const [asks, setAsks] = useState<Ask[]>([]);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [rows, setRows] = useState("");
  const [trigger, setTrigger] = useState("job-done");
  const [days, setDays] = useState(0);
  const [note, setNote] = useState("");
  const [sample, setSample] = useState("");
  const [busy, setBusy] = useState("");
  const [fits, setFits] = useState<Record<string, string>>({});

  useEffect(() => { QRCode.toDataURL(link, { width: 480, margin: 2 }).then(setQr).catch(() => setQr("")); }, [link]);
  const load = useCallback(async () => {
    if (!db) return;
    try {
      const d = await api<{ testimonials: T[]; asks: Ask[] }>("/api/creator/testimonials");
      setItems(d.testimonials);
      setAsks(d.asks);
    } catch (e) { setNotice({ kind: "err", text: errText(e) }); }
  }, [db]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load from the API
  useEffect(() => { void load(); }, [load]);

  async function copy(text: string, what: string) {
    setNotice((await copyText(text)) ? { kind: "ok", text: `${what} copied.` } : { kind: "warn", text });
  }

  async function addAsks() {
    setBusy("ask");
    try {
      const parsed = await api<{ customers: Array<{ name: string; email: string }> }>("/api/creator/testimonials", { method: "POST", json: { action: "import", csv: rows } });
      if (!parsed.customers.length) throw new Error("Add one customer per line: name, email.");
      const r = await api<{ added: number }>("/api/creator/testimonials", { method: "POST", json: { action: "ask", customers: parsed.customers, trigger, days: trigger === "days-after" ? days : 0, note } });
      setNotice({ kind: "ok", text: `${r.added} customer${r.added === 1 ? "" : "s"} added. The first ask goes ${trigger === "days-after" && days ? `in ${days} days` : "with the next daily run"}, a reminder at 3 days and a last note at 7.` });
      setRows("");
      await load();
    } catch (e) { setNotice({ kind: "err", text: errText(e) }); }
    setBusy("");
  }

  async function draftAsk() {
    setBusy("draft");
    try { setNote((await api<{ note: string }>("/api/creator/testimonials", { method: "POST", json: { action: "draft-ask", sample } })).note); }
    catch (e) { setNotice({ kind: "err", text: errText(e) }); }
    setBusy("");
  }

  async function patch(id: string, body: Record<string, unknown>) {
    try { await api("/api/creator/testimonials", { method: "PUT", json: { id, ...body } }); await load(); }
    catch (e) { setNotice({ kind: "err", text: errText(e) }); }
  }

  async function suggest() {
    setBusy("suggest");
    try {
      const d = await api<{ fits: Array<{ id: string; pillarId: string; use: string }> }>("/api/creator/testimonials", { method: "POST", json: { action: "suggest" } });
      setFits(Object.fromEntries(d.fits.map((f) => [f.id, `${pillars.find((p) => p.id === f.pillarId)?.name ?? f.pillarId}: ${f.use}`])));
    } catch (e) { setNotice({ kind: "err", text: errText(e) }); }
    setBusy("");
  }

  const pub = items.filter((t) => t.status !== "private");
  const priv = items.filter((t) => t.status === "private");
  const ready = items.filter((t) => t.status === "approved" && t.quoteApprovedAt);
  const embed = `<iframe src="${wallUrl}" style="width:100%;min-height:600px;border:0" title="Testimonials"></iframe>`;

  return (
    <div className="tm">
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {!db && <div className="ui-notice ui-notice--warn">No database connected, so testimonials can&rsquo;t be saved yet.</div>}

      <section className="tl-card tm-sec">
        <h2>1. Collect</h2>
        <p className="tm-exp">Your form works on any phone with no login. Put the link in emails and on your site, and the QR code on a card at the counter.</p>
        <div className="tm-collect">
          {qr && <img src={qr} alt="QR code for your testimonial form" width={160} height={160} />}
          <div>
            <code className="tm-link">{link}</code>
            <div className="ui-row" style={{ marginTop: 8 }}>
              <button type="button" className="btn ui-btn-xs" onClick={() => void copy(link, "Link")}>Copy link</button>
              {qr && <a className="btn ui-btn-xs" href={qr} download="testimonial-qr.png">Download QR</a>}
              <a className="btn btn--ghost ui-btn-xs" href={link} target="_blank" rel="noreferrer">Open the form ↗</a>
            </div>
            {!reviewUrl && <p className="tm-muted">No Google review link yet. Paste it in the notes of Setup → Google once your profile is verified, so 4 and 5 star customers can post there too.</p>}
          </div>
        </div>
      </section>

      <section className="tl-card tm-sec">
        <h2>2. Ask</h2>
        <p className="tm-exp">Add customers, one per line (name, email), or paste rows from a spreadsheet. Each gets an ask, a reminder at 3 days and a last note at 7. Replying stops it. Everyone is asked, not just happy customers, and nothing is offered in return.</p>
        <textarea className="ui-input" rows={4} placeholder={"Jane Smith, jane@example.com\nSam Lee, sam@example.com"} value={rows} onChange={(e) => setRows(e.target.value)} />
        <div className="ui-row" style={{ marginTop: 8 }}>
          <select className="ui-input ui-input--sm" value={trigger} onChange={(e) => setTrigger(e.target.value)}>{TRIGGERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
          {trigger === "days-after" && <label className="tm-muted">Days <input className="ui-input ui-input--sm" type="number" min={0} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: 70 }} /></label>}
        </div>
        <label className="ui-label" style={{ marginTop: 12 }}>Your note (optional; a friendly default is used if empty)</label>
        <textarea className="ui-input" rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Hi {first name}, …" />
        {ai && (
          <details className="tm-draft">
            <summary>Draft it in my voice</summary>
            <textarea className="ui-input" rows={3} value={sample} onChange={(e) => setSample(e.target.value)} placeholder="Paste any email you wrote, so the ask sounds like you (optional)" />
            <button type="button" className="btn ui-btn-xs" disabled={busy === "draft"} onClick={() => void draftAsk()}>{busy === "draft" ? "Drafting…" : "Draft the ask"}</button>
          </details>
        )}
        <div className="ui-row" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn--gold" disabled={!db || busy === "ask" || !rows.trim()} onClick={() => void addAsks()}>Add and schedule</button>
        </div>
        {asks.length > 0 && (
          <table className="ui-table tm-asks">
            <thead><tr><th>Customer</th><th>When</th><th>Status</th><th /></tr></thead>
            <tbody>
              {asks.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}<br /><small className="tm-muted">{a.email}</small></td>
                  <td>{a.askedAt ? `Asked ${fmt(a.askedAt)}` : `Due ${fmt(a.dueAt)}`}</td>
                  <td>{a.status}</td>
                  <td className="ui-table__actions">{["scheduled", "asked", "reminded"].includes(a.status) && <button type="button" className="tl-quiet" onClick={() => void api("/api/creator/testimonials", { method: "PUT", json: { askId: a.id, stop: true } }).then(load)}>Stop</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="tl-card tm-sec">
        <div className="ui-row ui-row--between"><h2>3. Manage</h2>{ai && pub.length > 0 && <button type="button" className="btn ui-btn-xs" disabled={busy === "suggest"} onClick={() => void suggest()}>{busy === "suggest" ? "Matching…" : "Suggest a pillar for each"}</button>}</div>
        <p className="tm-exp">Approve to publish. Only quotes the customer approved can be published, under the name they chose.</p>
        {pub.length === 0 && <p className="tm-muted">None yet.</p>}
        <div className="tm-list">
          {pub.map((t) => (
            <article key={t.id} className={`tm-item is-${t.status}`}>
              <header>
                <span className="tm-stars">{"★".repeat(t.stars)}</span>
                <b>{publicName(t.name, t.consent)}</b>{t.role && <span className="tm-muted"> · {t.role}</span>}
                <span className="tm-muted"> · {fmt(t.createdAt)} · shown as {t.consent === "full" ? "full name" : t.consent === "initial" ? "first name + initial" : "anonymous"}</span>
              </header>
              {t.quote ? <blockquote>&ldquo;{t.quote}&rdquo;{!t.quoteApprovedAt && <em className="tm-wait"> Waiting for the customer to approve this quote</em>}</blockquote> : null}
              <details><summary>Their full answers</summary><dl>{[["Before", t.before], ["Why us", t.why], ["After", t.after], ["Recommend to", t.recommend]].map(([k, v]) => v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null)}</dl>{t.videoUrl && <p><a href={t.videoUrl} target="_blank" rel="noreferrer">Their video ↗</a></p>}</details>
              {fits[t.id] && <p className="tm-fit">Suggested: {fits[t.id]}</p>}
              <div className="ui-row">
                {t.status !== "approved" && <button type="button" className="btn btn--gold ui-btn-xs" disabled={!t.quoteApprovedAt} onClick={() => void patch(t.id, { status: "approved" })}>Approve</button>}
                {t.status !== "hidden" && <button type="button" className="btn ui-btn-xs" onClick={() => void patch(t.id, { status: "hidden" })}>Hide</button>}
                {t.status === "hidden" && <button type="button" className="btn ui-btn-xs" onClick={() => void patch(t.id, { status: "new" })}>Unhide</button>}
                <button type="button" className={`btn ui-btn-xs${t.starred ? " is-on" : ""}`} onClick={() => void patch(t.id, { starred: !t.starred })}>{t.starred ? "★ Starred" : "☆ Star"}</button>
                <select className="ui-input ui-input--sm" value={t.pillarId ?? ""} onChange={(e) => void patch(t.id, { pillarId: e.target.value || null })}>
                  <option value="">No pillar</option>
                  {pillars.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </article>
          ))}
        </div>
        {priv.length > 0 && (
          <details className="tm-private">
            <summary>Private fix-it notes ({priv.length}) · 1 to 3 stars, never published</summary>
            {priv.map((t) => (
              <div key={t.id} className="tm-item">
                <header><span className="tm-stars">{"★".repeat(t.stars)}</span> <b>{t.name}</b>{t.email && <a href={`mailto:${t.email}`} className="tm-muted"> · {t.email}</a>} <span className="tm-muted">· {fmt(t.createdAt)}</span></header>
                <dl>{[["Before", t.before], ["Why us", t.why], ["After", t.after]].map(([k, v]) => v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null)}</dl>
              </div>
            ))}
          </details>
        )}
      </section>

      <section className="tl-card tm-sec">
        <h2>4. Use</h2>
        <p className="tm-exp">One click each. Approved testimonials also fill the Proof section of your one-pager.</p>
        {ready.length === 0 && <p className="tm-muted">Approve a testimonial above to use it.</p>}
        <div className="tm-list">
          {ready.map((t) => {
            const who = publicName(t.name, t.consent) + (t.role ? `, ${t.role}` : "");
            const graphic = `/api/creator/og/post?${new URLSearchParams({ theme: "statement", tone: "paper", size: "square", eyebrow: "What customers say", statement: t.quote, sub: who }).toString()}`;
            const snippet = `<blockquote style="border-left:3px solid #ccc;margin:16px 0;padding-left:12px;font-style:italic">&ldquo;${esc(t.quote)}&rdquo;<br><span style="font-style:normal;color:#666">${esc(who)}</span></blockquote>`;
            const site = `<figure class="testimonial"><blockquote>&ldquo;${esc(t.quote)}&rdquo;</blockquote><figcaption>${esc(who)}</figcaption></figure>`;
            return (
              <div key={t.id} className="tm-item">
                <blockquote>&ldquo;{t.quote}&rdquo; <span className="tm-muted">{who}</span></blockquote>
                <div className="ui-row">
                  <a className="btn ui-btn-xs" href={graphic} target="_blank" rel="noreferrer">Post graphic ↗</a>
                  <button type="button" className="btn ui-btn-xs" onClick={() => void copy(snippet, "Email snippet")}>Copy email snippet</button>
                  <button type="button" className="btn ui-btn-xs" onClick={() => void copy(site, "Website quote")}>Copy website quote</button>
                </div>
              </div>
            );
          })}
        </div>
        <label className="ui-label" style={{ marginTop: 14 }}>Testimonial wall for your website</label>
        <div className="ui-row"><code className="tm-link">{embed}</code><button type="button" className="btn ui-btn-xs" onClick={() => void copy(embed, "Embed code")}>Copy embed code</button><a className="btn btn--ghost ui-btn-xs" href={wallUrl} target="_blank" rel="noreferrer">Preview ↗</a></div>
      </section>
    </div>
  );
}
