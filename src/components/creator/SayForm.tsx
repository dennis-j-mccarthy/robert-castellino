"use client";

import { useState } from "react";
import "./say.css";

/*
  The customer's side of the testimonial gatherer: stars, four questions,
  who they are and how they want to be named, an optional photo and video
  link. 4-5 stars then see their words tightened into a short quote to
  approve or edit, and the Google review link. 1-3 stars go privately to
  the owner and are never published.
*/

type Q = { key: string; q: string };
type Consent = "full" | "initial" | "anonymous";

export default function SayForm({ business, owner, logo, accent, token, name: initialName, questions }: { business: string; owner: string; logo: string | null; accent: string; token: string | null; name: string; questions: Q[] }) {
  const [stars, setStars] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [consent, setConsent] = useState<Consent>("initial");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<{ id: string; private: boolean; quote: string; reviewUrl: string | null } | null>(null);
  const [quote, setQuote] = useState("");
  const [approved, setApproved] = useState(false);

  async function upload(f: File) {
    setErr("");
    const fd = new FormData();
    fd.append("file", f);
    const r = await fetch("/api/creator/public/upload", { method: "POST", body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setErr(d.error || "Couldn't upload the photo.");
    setPhotoUrl(d.url);
  }

  async function submit() {
    setErr("");
    if (!stars) return setErr("Tap a star rating first.");
    if (!name.trim()) return setErr("Please add your name.");
    setBusy(true);
    try {
      const r = await fetch("/api/creator/public/testimonial", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "submit", token, stars, name, email, role, consent, photoUrl, videoUrl: videoUrl.trim() || null, website, ...answers }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Couldn't send that.");
      setResult(d);
      setQuote(d.quote);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't send that.");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!result) return;
    setBusy(true);
    const r = await fetch("/api/creator/public/testimonial", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "approve", id: result.id, quote }) });
    setBusy(false);
    if (r.ok) setApproved(true);
    else setErr("That link has expired. Thank you anyway, we have your answers.");
  }

  const head = (
    <header className="say-head" style={{ ["--say-accent" as string]: accent }}>
      {logo ? <img src={logo} alt={business} /> : <b>{business}</b>}
    </header>
  );

  if (result?.private) {
    return (
      <div className="say-card" style={{ ["--say-accent" as string]: accent }}>
        {head}
        <h1>Thank you for telling us.</h1>
        <p>This goes straight to {owner}, privately. It won&rsquo;t be published anywhere. If something wasn&rsquo;t right, {owner} wants to fix it{email ? " and may reply to you" : ""}.</p>
      </div>
    );
  }

  if (result) {
    return (
      <div className="say-card" style={{ ["--say-accent" as string]: accent }}>
        {head}
        {approved ? (
          <>
            <h1>Thank you.</h1>
            <p>Your words mean a lot to {owner}.</p>
            {result.reviewUrl && (
              <>
                <p>Would you also leave them on Google? It helps the next person find us. You can paste the quote below.</p>
                <a className="say-btn" href={result.reviewUrl} target="_blank" rel="noreferrer">Leave a Google review</a>
              </>
            )}
          </>
        ) : (
          <>
            <h1>Does this sound like you?</h1>
            <p>We shortened your answers into one quote. Change anything you like. Nothing is used until you approve it.</p>
            <textarea className="say-input" rows={6} value={quote} onChange={(e) => setQuote(e.target.value)} />
            <button type="button" className="say-btn" disabled={busy || !quote.trim()} onClick={() => void approve()}>Yes, use this</button>
          </>
        )}
        {err && <p className="say-err">{err}</p>}
      </div>
    );
  }

  return (
    <div className="say-card" style={{ ["--say-accent" as string]: accent }}>
      {head}
      <h1>How did it go{initialName ? `, ${initialName.split(/\s+/)[0]}` : ""}?</h1>
      <p>Four short questions for {business}. About two minutes.</p>

      <div className="say-stars" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={n <= stars ? "is-on" : ""} onClick={() => setStars(n)}>★</button>
        ))}
      </div>

      {questions.map((q) => (
        <label key={q.key} className="say-field">
          <span>{q.q}</span>
          <textarea className="say-input" rows={3} value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} />
        </label>
      ))}

      <label className="say-field"><span>Your name</span><input className="say-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
      <label className="say-field"><span>Role or town (optional)</span><input className="say-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Boulder, or Office manager" /></label>
      <label className="say-field"><span>Email (optional, never shown)</span><input className="say-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <input className="say-hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} aria-hidden="true" />

      <fieldset className="say-field say-consent">
        <span>If we share your words, show my name as</span>
        {([["full", name.trim() || "My full name"], ["initial", "First name and last initial"], ["anonymous", "Anonymous"]] as Array<[Consent, string]>).map(([v, l]) => (
          <label key={v}><input type="radio" name="consent" checked={consent === v} onChange={() => setConsent(v)} /> {v === "full" ? `Full name (${l})` : l}</label>
        ))}
      </fieldset>

      <label className="say-field"><span>A photo (optional)</span><input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />{photoUrl && <img src={photoUrl} alt="" className="say-photo" />}</label>
      <label className="say-field"><span>A 60-second video (optional): paste a link</span><input className="say-input" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="YouTube, Google Drive or iCloud link" /></label>

      {err && <p className="say-err">{err}</p>}
      <button type="button" className="say-btn" disabled={busy} onClick={() => void submit()}>{busy ? "Sending…" : "Send"}</button>
      <p className="say-fine">By sending, you agree that {business} may share your words with the name you chose above. You can ask them to remove it at any time.</p>
    </div>
  );
}
