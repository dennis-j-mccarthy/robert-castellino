"use client";

import Image from "next/image";
import { useState } from "react";
import { studio } from "@/studio.config";
import { api, copyText, errText } from "@/lib/creator/client";
import type { GalleryPrint, PrintPageSections } from "@/lib/print-page";

export type PrintPage = { slug: string; title: string; h1: string; intro: string; published: boolean; sections: PrintPageSections };

export default function PrintPagesClient({ initialPages, gallery, db }: { initialPages: PrintPage[]; gallery: GalleryPrint[]; db: boolean }) {
  const [pages, setPages] = useState(initialPages);
  const [open, setOpen] = useState<string | null>(initialPages[0]?.slug ?? null);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [dirty, setDirty] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ at: string; text: string } | null>(null);

  function edit(slug: string, p: Partial<PrintPage>) {
    setPages((ps) => ps.map((x) => (x.slug === slug ? { ...x, ...p } : x)));
    setDirty((d) => (d.includes(slug) ? d : [...d, slug]));
  }

  async function run(at: string, job: () => Promise<string>) {
    setBusy(true);
    setMsg(null);
    try { setMsg({ at, text: await job() }); } catch (e) { setMsg({ at, text: errText(e) }); } finally { setBusy(false); }
  }

  const create = () => run("new", async () => {
    const { page } = await api<{ page: PrintPage }>("/api/creator/ads/print-pages", { method: "POST", json: { name, prints: picked } });
    setPages((ps) => [page, ...ps]);
    setOpen(page.slug);
    setName("");
    setPicked([]);
    return "Made as a draft. Preview it below, then Publish.";
  });

  const save = (p: PrintPage, published = p.published) => run(p.slug, async () => {
    await api(`/api/creator/landing/${p.slug}`, { method: "PATCH", json: { title: p.title, h1: p.h1, intro: p.intro, heroImage: p.sections.prints[0], sections: p.sections, published } });
    setPages((ps) => ps.map((x) => (x.slug === p.slug ? { ...x, published } : x)));
    setDirty((d) => d.filter((s) => s !== p.slug));
    if (published !== p.published) return published ? "Published. Ads can link to it now." : "Unpublished. Ads that link here will show a missing page.";
    return published ? "Saved. The live page shows it now." : "Saved.";
  });

  const remove = (p: PrintPage) => run(p.slug, async () => {
    await api(`/api/creator/landing/${p.slug}`, { method: "DELETE" });
    setPages((ps) => ps.filter((x) => x.slug !== p.slug));
    return "";
  });

  return (
    <div className="ld">
      <section className="kw-card ld-new">
        <h2>New print page</h2>
        <label className="ui-label" htmlFor="pp-name">Name, for you. It becomes the page address.</label>
        <input id="pp-name" className="ui-input" placeholder="Mountain prints" value={name} onChange={(e) => setName(e.target.value)} />
        <PrintPicker gallery={gallery} value={picked} onChange={setPicked} />
        <div className="ui-row">
          <button type="button" className="btn btn--gold" disabled={!db || busy || !name.trim() || picked.length === 0} onClick={() => void create()}>Make the page</button>
          {msg?.at === "new" && <span className="ld-msg" role="status">{msg.text}</span>}
        </div>
      </section>

      <ul className="ld-list">
        {pages.length === 0 && <li className="ui-hint">No print pages yet.</li>}
        {pages.map((p) => {
          const isDirty = dirty.includes(p.slug);
          const none = p.sections.prints.length === 0;
          return (
            <li key={p.slug} className="kw-card ld-item">
              <button type="button" className="ld-item__head" onClick={() => setOpen(open === p.slug ? null : p.slug)} aria-expanded={open === p.slug}>
                <span className={`seo-pill ${p.published ? "is-pass" : "is-warn"}`}>{p.published ? "LIVE" : "DRAFT"}</span>
                <b>{p.title}</b>
                <span className="ui-hint">/prints/{p.slug} · {p.sections.prints.length} prints</span>
              </button>
              {open === p.slug && (
                <div className="ld-edit">
                  <PrintPicker gallery={gallery} value={p.sections.prints} onChange={(prints) => edit(p.slug, { sections: { ...p.sections, prints } })} linkFor={`${studio.site.url}/prints/${p.slug}`} />
                  <div className="ld-fields">
                    <label className="ui-label" htmlFor={`e-${p.slug}`}>Small line above the headline</label>
                    <input id={`e-${p.slug}`} className="ui-input" value={p.sections.eyebrow} onChange={(e) => edit(p.slug, { sections: { ...p.sections, eyebrow: e.target.value } })} />
                    <label className="ui-label" htmlFor={`h-${p.slug}`}>Headline</label>
                    <input id={`h-${p.slug}`} className="ui-input" value={p.h1} onChange={(e) => edit(p.slug, { h1: e.target.value })} />
                    <label className="ui-label" htmlFor={`i-${p.slug}`}>Opening</label>
                    <textarea id={`i-${p.slug}`} className="ui-input" rows={3} value={p.intro} onChange={(e) => edit(p.slug, { intro: e.target.value })} />
                  </div>
                  <div className="ui-row ld-actions">
                    <button type="button" className="btn btn--gold ui-btn-sm" disabled={busy || none || !isDirty} onClick={() => void save(p)}>{p.published ? "Save to live page" : "Save changes"}</button>
                    <a className="btn ui-btn-sm" href={`/prints/${p.slug}`} target="_blank" rel="noreferrer">{p.published ? "View page ↗" : "Preview ↗"}</a>
                    <button type="button" className="btn ui-btn-sm" disabled={busy || none} onClick={() => void save(p, !p.published)}>{p.published ? "Unpublish" : "Publish"}</button>
                    {!p.published && <button type="button" className="btn btn--ghost ui-btn-xs ld-del" disabled={busy} onClick={() => void remove(p)}>Delete draft</button>}
                  </div>
                  {none && <p className="ld-msg">Pick at least one print to save.</p>}
                  {!none && isDirty && <p className="ui-hint">You have unsaved changes.</p>}
                  {msg?.at === p.slug && msg.text && <p className="ld-msg" role="status">{msg.text}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The chosen prints in page order, then the gallery to add from. */
function PrintPicker({ gallery, value, onChange, linkFor }: { gallery: GalleryPrint[]; value: string[]; onChange: (v: string[]) => void; linkFor?: string }) {
  const groups = [...new Set(gallery.map((g) => g.group))];
  const [group, setGroup] = useState("");
  const [copied, setCopied] = useState("");
  const chosen = value.map((img) => gallery.find((g) => g.img === img)).filter((g): g is GalleryPrint => !!g);
  const shown = gallery.filter((g) => !group || g.group === group);

  function move(i: number, to: number) {
    const next = chosen.map((c) => c.img);
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
  }
  async function copy(p: GalleryPrint) {
    if (await copyText(`${linkFor}?art=${encodeURIComponent(p.key)}`)) setCopied(p.img);
  }

  return (
    <div className="pp">
      <div className="ui-label">On the page, in order. The first one opens the page.</div>
      {chosen.length === 0 && <p className="ui-hint">Nothing picked yet. Click prints below to add them.</p>}
      <ol className="pp-chosen">
        {chosen.map((p, i) => (
          <li key={p.img}>
            <Image src={p.img} alt="" width={320} height={240} sizes="160px" />
            <b>{i + 1}. {p.title}</b>
            <div className="pp-tools">
              <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${p.title} earlier`}>←</button>
              <button type="button" disabled={i === chosen.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${p.title} later`}>→</button>
              <button type="button" disabled={i === 0} onClick={() => move(i, 0)}>First</button>
              <button type="button" onClick={() => onChange(chosen.filter((c) => c !== p).map((c) => c.img))} aria-label={`Remove ${p.title}`}>Remove</button>
            </div>
            {linkFor && <button type="button" className="pp-copy" onClick={() => void copy(p)}>{copied === p.img ? "Copied" : "Copy ad link"}</button>}
          </li>
        ))}
      </ol>
      {linkFor && <p className="ui-hint">&ldquo;Copy ad link&rdquo; gives a link that opens this page with that print first, so several ads can share one page.</p>}
      <div className="ui-row pp-filter">
        <select className="ui-input ui-input--sm" aria-label="Show prints from" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">All prints</option>
          {groups.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>
      <div className="pp-all">
        {shown.map((p) => {
          const on = value.includes(p.img);
          return (
            <button key={p.img} type="button" className={`pp-pick${on ? " is-on" : ""}`} aria-pressed={on} title={`${p.title} · ${p.loc}`} onClick={() => onChange(on ? value.filter((v) => v !== p.img) : [...value, p.img])}>
              <Image src={p.img} alt="" width={320} height={240} sizes="140px" />
              <span>{p.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
