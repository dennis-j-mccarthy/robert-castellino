"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errText } from "@/lib/creator/client";
import type { Step } from "@/lib/creator/wizard-map";
import type { WizardState } from "@/lib/creator/wizard-types";

/*
  One Plumbing task: the plain steps, "Ask for help" (AI), a note, and the
  done check. Email sending checks DNS for SPF, DKIM and DMARC; the rest are
  detected from the studio where possible (a connected page, a list with
  people on it) or marked done by hand.
*/
export default function PlumbingTask({ step, done: initialDone, doneFrom, note: initialNote, ai, db, onDone }: { step: Step; done: boolean; doneFrom: string | null; note: string; ai: boolean; db: boolean; onDone?: (s: WizardState) => void }) {
  const [done, setDone] = useState(initialDone);
  const [note, setNote] = useState(initialNote);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  async function markDone(value: boolean) {
    setBusy("done");
    setMsg("");
    try {
      const s = await api<WizardState>("/api/creator/wizard", { method: "PUT", json: value ? { approve: step.id, answers: { plumbing: { [step.id]: { note, checked: new Date().toISOString() } } } } : { unapprove: step.id } });
      setDone(!!s.done[step.id]);
      onDone?.(s);
    } catch (e) { setMsg(errText(e)); }
    setBusy("");
  }

  async function check() {
    setBusy("check");
    setMsg("");
    try {
      const r = await api<{ domain: string; spf: boolean; dkim: boolean; dmarc: boolean; ok: boolean }>("/api/creator/wizard/dns");
      setMsg(`${r.domain}: SPF ${r.spf ? "found" : "missing"}, DKIM ${r.dkim ? "found" : "missing"}, DMARC ${r.dmarc ? "found" : "missing"}.`);
      if (r.ok) await markDone(true);
    } catch (e) { setMsg(errText(e)); }
    setBusy("");
  }

  async function ask() {
    setBusy("ask");
    try { setAnswer((await api<{ answer: string }>("/api/creator/wizard/ai", { method: "POST", json: { kind: "plumbing-help", step: step.id, question: q } })).answer); }
    catch (e) { setAnswer(errText(e)); }
    setBusy("");
  }

  return (
    <section className={`tl-card pl-task${done ? " is-done" : ""}`}>
      <header className="pl-task__head">
        <span className={`pl-dot${done ? " is-on" : ""}`} aria-hidden="true" />
        <b>{step.title}</b>
        <span className="pl-state">{done ? doneFrom ?? "Done" : `About ${step.minutes} min`}</span>
      </header>
      <p className="pl-task__t">{step.task}</p>
      {step.how && <ol className="pl-steps">{step.how.map((h) => <li key={h}>{h}</li>)}</ol>}
      {ai && (
        <div className="pl-ask">
          <input className="ui-input" placeholder="Stuck? Ask a question about this step" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void ask(); }} />
          <button type="button" className="btn ui-btn-xs" disabled={busy === "ask"} onClick={() => void ask()}>{busy === "ask" ? "Thinking…" : "Ask"}</button>
        </div>
      )}
      {answer && <p className="pl-answer">{answer}</p>}
      <label className="ui-label" style={{ marginTop: 10 }}>Notes (account ids, who has the login…)</label>
      <input className="ui-input" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note !== initialNote) void api("/api/creator/wizard", { method: "PUT", json: { answers: { plumbing: { [step.id]: { note } } } } }).catch(() => undefined); }} disabled={!db} />
      <div className="ui-row" style={{ marginTop: 10 }}>
        {step.id === "email-sending" && <button type="button" className="btn" disabled={busy === "check"} onClick={() => void check()}>{busy === "check" ? "Checking…" : "Check"}</button>}
        {!done && <button type="button" className="btn btn--gold" disabled={!db || busy === "done"} onClick={() => void markDone(true)}>Mark done</button>}
        {done && !doneFrom && <button type="button" className="tl-quiet" onClick={() => void markDone(false)}>Not done yet</button>}
        {step.id === "email-list" && <Link className="btn btn--ghost ui-btn-xs" href="/creator/audience">See the list →</Link>}
      </div>
      {msg && <p className="pl-msg">{msg}</p>}
    </section>
  );
}
