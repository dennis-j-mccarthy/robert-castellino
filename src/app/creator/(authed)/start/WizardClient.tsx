"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import Notice, { type NoticeState } from "@/components/creator/Notice";
import OnePager from "@/components/creator/OnePager";
import PaceLine from "@/components/creator/PaceLine";
import { api, ApiError, errText } from "@/lib/creator/client";
import { PHASES, phaseById } from "@/lib/creator/phases";
import { isUnlocked, missingFor, nextStep, STEPS, stepById, type Step, type StepId } from "@/lib/creator/wizard-map";
import { BRANCHES, whyCheck, type AudienceProfile, type TwoWeekDraft, type WizardAnswers, type WizardPillar, type WizardState } from "@/lib/creator/wizard-types";
import type { OnePagerData } from "@/lib/creator/one-pager-types";
import type { Pace } from "@/lib/creator/pace";
import PlumbingTask from "../setup/PlumbingTask";

/*
  The four-phase wizard. One question or task per screen, a progress bar by
  phase, save and resume (every Next saves), skip and come back. Gates come
  from lib/creator/wizard-map.ts; a locked step says what is missing and
  links to it. Approving a step writes it into its real tab.
*/

type SitePillar = { id: string; name: string; message: string; angles: string[] };
type LogRow = { kind: string; subject: string; sentAt: string; opened: boolean; clicked: boolean; stepDone: boolean };
interface Props {
  initial: WizardState;
  initialStep: string | null;
  pillars: SitePillar[];
  onePager: OnePagerData;
  pace: Pace;
  log: LogRow[];
  reader: string;
  site: { name: string; owner: string; offer: string; bookCallUrl: string; ownerEmail: string };
}

const SUBS: Partial<Record<StepId, string[]>> = {
  why: ["proud", "started", "thanks", "pick"],
  how: ["different", "never", "principles"],
  audience: ["ideal", "location", "problems", "online", "profiles"],
};

const QUESTIONS: Record<string, { q: string; hint: string; get: (a: WizardAnswers) => string; set: (a: WizardAnswers, v: string) => WizardAnswers }> = {
  proud: { q: "Tell us 2-3 moments you were proudest of.", hint: "Real moments, not achievements. A customer, a day, a piece of work.", get: (a) => a.why?.proud ?? "", set: (a, v) => ({ ...a, why: { ...a.why, proud: v } }) },
  started: { q: "Why did you start? What bugged you about how others did it?", hint: "The thing that made you say: I can do this better, or kinder, or more honestly.", get: (a) => a.why?.started ?? "", set: (a, v) => ({ ...a, why: { ...a.why, started: v } }) },
  thanks: { q: "When a customer thanks you, what are they really thanking you for?", hint: "Not the product. What it did for them.", get: (a) => a.why?.thanks ?? "", set: (a, v) => ({ ...a, why: { ...a.why, thanks: v } }) },
  different: { q: "What do you do that others don't or won't?", hint: "The extra step, the slower way, the thing you refuse to skip.", get: (a) => a.how?.different ?? "", set: (a, v) => ({ ...a, how: { ...a.how, different: v } }) },
  never: { q: "What would you never compromise on?", hint: "Even if it cost you a sale.", get: (a) => a.how?.never ?? "", set: (a, v) => ({ ...a, how: { ...a.how, never: v } }) },
  ideal: { q: "Who is your ideal customer?", hint: "Picture one person. What's their life like when they find you?", get: (a) => a.audience?.ideal ?? "", set: (a, v) => ({ ...a, audience: { ...a.audience, ideal: v } }) },
  location: { q: "Where are they?", hint: "Towns, a radius, or online anywhere.", get: (a) => a.audience?.location ?? "", set: (a, v) => ({ ...a, audience: { ...a.audience, location: v } }) },
  problems: { q: "What problems do they have when they come to you?", hint: "In their words, not yours.", get: (a) => a.audience?.problems ?? "", set: (a, v) => ({ ...a, audience: { ...a.audience, problems: v } }) },
  online: { q: "Where do they spend time online?", hint: "Facebook groups, Instagram, Google searches, newsletters, Nextdoor…", get: (a) => a.audience?.online ?? "", set: (a, v) => ({ ...a, audience: { ...a.audience, online: v } }) },
};

const LockIcon = () => <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;

export default function WizardClient({ initial, initialStep, pillars, onePager, pace, log, reader, site }: Props) {
  const router = useRouter();
  const [w, setW] = useState<WizardState>(initial);
  const [a, setA] = useState<WizardAnswers>(initial.answers);
  const [cur, setCur] = useState<StepId | null>(stepById(initialStep ?? "")?.id ?? null);
  const [sub, setSub] = useState(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<NoticeState>(null);
  const [opts, setOpts] = useState<string[]>([]);
  const [preview, setPreview] = useState(false);

  const step = cur ? stepById(cur) : null;
  const phase = step ? phaseById(step.phase) : null;
  const subs = step ? SUBS[step.id] ?? ["main"] : [];
  const subKey = subs[sub] ?? "main";
  const productNames = useMemo(() => [site.offer, ...(a.what?.items ?? []).map((i) => i.name)], [a.what, site.offer]);
  const principles = a.how?.principles ?? [];

  function go(id: StepId | null, s = 0) {
    setCur(id);
    setSub(s);
    setOpts([]);
    setNotice(null);
    const url = id ? `/creator/start?step=${id}` : "/creator/start";
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  }

  async function put(body: Record<string, unknown>): Promise<WizardState | null> {
    try {
      const s = await api<WizardState>("/api/creator/wizard", { method: "PUT", json: body });
      setW(s);
      return s;
    } catch (e) {
      setNotice({ kind: "err", text: e instanceof ApiError && e.status === 503 ? "No database connected, so answers can't be saved here yet." : errText(e) });
      return null;
    }
  }

  const save = (patch: Partial<WizardAnswers>) => put({ answers: patch });

  async function approve(id: StepId, patch?: Partial<WizardAnswers>) {
    setBusy("approve");
    const s = await put({ approve: id, answers: patch ?? {} });
    setBusy("");
    if (!s) return;
    router.refresh();
    const n = nextStep(s.done, s.skipped);
    setNotice({ kind: "ok", text: `${stepById(id)!.title} approved${stepById(id)!.tab ? ` and saved to ${stepById(id)!.tabLabel}` : ""}.` });
    if (n) go(n.id); else go(null);
  }

  async function skip() {
    if (!step) return;
    await put({ skip: step.id, answers: a });
    const n = STEPS.find((s) => s.id !== step.id && !w.done[s.id] && isUnlocked(s, w.done) && !w.skipped.includes(s.id) && STEPS.indexOf(s) > STEPS.indexOf(step));
    go(n?.id ?? null);
  }

  async function ai<T>(kind: string, extra: Record<string, unknown> = {}): Promise<T | null> {
    setBusy(kind);
    try {
      await save(a);
      return await api<T>("/api/creator/wizard/ai", { method: "POST", json: { kind, ...extra } });
    } catch (e) {
      setNotice({ kind: "err", text: errText(e) });
      return null;
    } finally {
      setBusy("");
    }
  }

  async function next() {
    await save(a);
    if (sub < subs.length - 1) setSub(sub + 1);
  }

  /* ───────── progress by phase ───────── */
  const bar = (
    <nav className="wz-bar" aria-label="Progress by phase">
      {PHASES.map((p) => {
        const steps = STEPS.filter((s) => s.phase === p.id && s.id !== "finish");
        const n = steps.filter((s) => w.done[s.id]).length;
        return (
          <button key={p.id} type="button" className={`wz-bar__seg${phase?.id === p.id ? " is-on" : ""}`} onClick={() => go(steps.find((s) => !w.done[s.id])?.id ?? steps[0].id)}>
            <span className="wz-bar__l"><b>{p.n}</b> {p.label}<small>{n}/{steps.length}</small></span>
            <span className="wz-bar__track"><i style={{ width: `${(n / steps.length) * 100}%` }} /></span>
          </button>
        );
      })}
    </nav>
  );

  const header = (
    <div className="wz-top">
      <div>
        <div className="tl-eyebrow">Start here</div>
        <h1>Set up your studio</h1>
      </div>
      <div className="ui-row">
        <button type="button" className={`btn ui-btn-xs${preview ? " is-on" : ""}`} onClick={() => setPreview(!preview)}>{preview ? "Hide one-pager" : "Preview one-pager"}</button>
        {cur && <button type="button" className="tl-quiet" onClick={() => go(null)}>All steps</button>}
      </div>
    </div>
  );

  const body = cur && step && phase ? renderStep(step) : renderOverview();

  return (
    <div className={`wz${preview ? " has-preview" : ""}`}>
      {header}
      {bar}
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {!w.db && <div className="ui-notice ui-notice--warn">No database connected. You can look around, but answers won&rsquo;t save.</div>}
      <div className="wz-main">
        <div className="wz-body">{body}</div>
        {preview && <aside className="wz-preview"><OnePager d={onePager} /></aside>}
      </div>
    </div>
  );

  /* ───────── overview ───────── */
  function renderOverview() {
    const n = nextStep(w.done, w.skipped);
    return (
      <>
        <div className="wz-continue tl-card">
          {n ? (
            <>
              <div><small>Next up · {phaseById(n.phase).label}</small><b>{n.title}</b><span>{n.task} About {n.minutes} min.</span></div>
              <button type="button" className="btn btn--gold" onClick={() => go(n.id)}>Continue</button>
            </>
          ) : <div><b>Everything is set up.</b><span>Your one-pager has it all.</span></div>}
        </div>
        {PHASES.map((p) => (
          <section key={p.id} className="tl-card wz-phase">
            <header className="wz-phase__h"><span className="wz-n">{p.n}</span><h2>{p.label}</h2></header>
            <PhaseLines problem={p.problem} fix={p.fix} />
            <ul className="wz-steps">
              {STEPS.filter((s) => s.phase === p.id).map((s) => {
                const missing = missingFor(s, w.done);
                const state = w.done[s.id] ? "done" : missing.length ? "locked" : w.skipped.includes(s.id) ? "skipped" : "open";
                return (
                  <li key={s.id} className={`wz-step is-${state}`}>
                    <button type="button" onClick={() => go(s.id)}>
                      <span className="wz-step__ic" aria-hidden="true">{state === "done" ? "✓" : state === "locked" ? <LockIcon /> : ""}</span>
                      <span className="wz-step__t">{s.title}{!s.tab && <em className="wz-flag">no tab yet</em>}</span>
                      <span className="wz-step__s">{state === "done" ? w.doneFrom[s.id] ?? "Approved" : state === "locked" ? `Needs ${missing.map((m) => m.title).join(", ")}` : state === "skipped" ? "Skipped, come back" : `${s.minutes} min`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <Homework w={w} site={site} log={log} put={put} setNotice={setNotice} />
      </>
    );
  }

  /* ───────── one step ───────── */
  function renderStep(s: Step) {
    const p = phaseById(s.phase);
    const missing = missingFor(s, w.done);
    return (
      <section className="tl-card wz-screen">
        <div className="wz-screen__phase">Phase {p.n} · {p.label}</div>
        <PhaseLines problem={p.problem} fix={p.fix} />
        <h2 className="wz-screen__t">{s.title}{w.done[s.id] && <span className="wz-done">Done</span>}</h2>
        {s.tab ? (
          <p className="wz-where">Saved to <Link href={s.tab}>{s.tabLabel} →</Link></p>
        ) : (
          <p className="wz-where wz-where--flag">No tab for this yet. Your answer is kept here and on the one-pager.</p>
        )}
        {missing.length > 0 ? (
          <div className="wz-locked">
            <LockIcon />
            <div>
              <b>Locked until {missing.map((m) => m.title).join(" and ")} {missing.length > 1 ? "are" : "is"} approved.</b>
              <p>Filling it in on its tab counts too.</p>
              <div className="ui-row">{missing.map((m) => <button key={m.id} type="button" className="btn" onClick={() => go(m.id)}>Go to {m.title}</button>)}</div>
            </div>
          </div>
        ) : (
          <>
            {subs.length > 1 && <div className="wz-dots" aria-label={`Question ${sub + 1} of ${subs.length}`}>{subs.map((k, i) => <i key={k} className={i === sub ? "is-on" : i < sub ? "is-past" : ""} />)}</div>}
            {renderScreen(s)}
          </>
        )}
        <footer className="wz-nav">
          <button type="button" className="tl-quiet" onClick={() => (sub > 0 ? setSub(sub - 1) : go(null))}>Back</button>
          {!w.done[s.id] && missing.length === 0 && <button type="button" className="tl-quiet" onClick={() => void skip()}>Skip for now</button>}
        </footer>
      </section>
    );
  }

  function question(k: string) {
    const q = QUESTIONS[k];
    return (
      <div className="wz-q">
        <label className="wz-q__q" htmlFor={`q-${k}`}>{q.q}</label>
        <p className="wz-hint">{q.hint}</p>
        <textarea id={`q-${k}`} className="ui-input" rows={5} value={q.get(a)} onChange={(e) => setA(q.set(a, e.target.value))} autoFocus />
        <div className="ui-row wz-actions"><button type="button" className="btn btn--gold" onClick={() => void next()}>Next</button></div>
      </div>
    );
  }

  function approveBtn(id: StepId, o: { patch?: Partial<WizardAnswers>; disabled?: boolean; label?: string } = {}) {
    const { patch, disabled, label = "Approve" } = o;
    return <button type="button" className="btn btn--gold" disabled={disabled || busy === "approve" || !w.db} onClick={() => void approve(id, patch ?? a)}>{busy === "approve" ? "Saving…" : label}</button>;
  }

  function renderScreen(s: Step): ReactNode {
    if (QUESTIONS[subKey]) return question(subKey);

    if (s.id === "why") {
      const statement = a.why?.statement ?? "";
      return (
        <div className="wz-q">
          <div className="wz-q__q">Why you exist, in one line</div>
          <p className="wz-hint">Inspired by Simon Sinek&rsquo;s Golden Circle: start with why. Pick one, or write your own.</p>
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "why" || !w.ai} onClick={async () => { const r = await ai<{ options: string[] }>("why"); if (r) setOpts(r.options); }}>{busy === "why" ? "Drafting…" : "Draft 3 versions"}</button></div>
          {opts.length > 0 && <div className="wz-opts">{opts.map((o) => <button key={o} type="button" className={`cr-option${o === statement ? " is-selected" : ""}`} onClick={() => setA({ ...a, why: { ...a.why, statement: o } })}>{o}</button>)}</div>}
          <label className="ui-label">We exist to ___ so that ___.</label>
          <textarea className="ui-input" rows={3} value={statement} onChange={(e) => setA({ ...a, why: { ...a.why, statement: e.target.value } })} />
          <div className="ui-row wz-actions">{approveBtn("why", { disabled: !statement.trim() })}</div>
        </div>
      );
    }

    if (s.id === "how") {
      return (
        <div className="wz-q">
          <div className="wz-q__q">Your principles</div>
          <p className="wz-hint">Three or four short lines about how you work. Edit them until they sound like you.</p>
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "how" || !w.ai} onClick={async () => { const r = await ai<{ principles: string[] }>("how"); if (r) setA({ ...a, how: { ...a.how, principles: r.principles } }); }}>{busy === "how" ? "Writing…" : principles.length ? "Rewrite them" : "Turn my answers into principles"}</button></div>
          <textarea className="ui-input" rows={5} value={principles.join("\n")} onChange={(e) => setA({ ...a, how: { ...a.how, principles: e.target.value.split("\n") } })} placeholder="One per line" />
          <div className="ui-row wz-actions">{approveBtn("how", { patch: { ...a, how: { ...a.how, principles: principles.map((p) => p.trim()).filter(Boolean) } }, disabled: !principles.some((p) => p.trim()) })}</div>
        </div>
      );
    }

    if (s.id === "what") {
      const items = a.what?.items?.length ? a.what.items : [{ name: "", tie: "" }];
      const setItems = (next: Array<{ name: string; tie: string }>) => setA({ ...a, what: { items: next } });
      return (
        <div className="wz-q">
          <div className="wz-q__q">What you sell, in plain words</div>
          <p className="wz-hint">One line each. Then tie each one back to your why: what does it do for the person?</p>
          {items.map((it, i) => (
            <div key={i} className="wz-what">
              <input className="ui-input" placeholder="Product or service" value={it.name} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input className="ui-input" placeholder="How it serves your why" value={it.tie} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, tie: e.target.value } : x)))} />
              <button type="button" className="tl-quiet" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <div className="ui-row">
            <button type="button" className="btn ui-btn-xs" onClick={() => setItems([...items, { name: "", tie: "" }])}>Add another</button>
            <button type="button" className="btn ui-btn-xs" disabled={busy === "what" || !w.ai || !items.some((i) => i.name.trim())} onClick={async () => { await save({ what: { items: items.filter((i) => i.name.trim()) } }); const r = await ai<{ items: Array<{ name: string; tie: string }> }>("what"); if (r) setItems(r.items); }}>{busy === "what" ? "Tying…" : "Tie each to my why"}</button>
          </div>
          <div className="ui-row wz-actions">{approveBtn("what", { patch: { ...a, what: { items: items.filter((i) => i.name.trim()) } }, disabled: !items.some((i) => i.name.trim()) })}</div>
        </div>
      );
    }

    if (s.id === "essence") {
      const para = a.essence?.paragraph ?? "";
      return (
        <div className="wz-q">
          <div className="wz-gc">
            <div><b>Why</b><span>{a.why?.statement || "—"}</span></div>
            <div><b>How</b><span>{principles.filter(Boolean).join(" · ") || "—"}</span></div>
            <div><b>What</b><span>{(a.what?.items ?? []).map((i) => i.name).join(" · ") || "—"}</span></div>
          </div>
          <div className="wz-q__q">Your essence, in one paragraph</div>
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "essence" || !w.ai} onClick={async () => { const r = await ai<{ paragraph: string }>("essence"); if (r) setA({ ...a, essence: { paragraph: r.paragraph } }); }}>{busy === "essence" ? "Writing…" : para ? "Write it again" : "Put it together"}</button></div>
          <textarea className="ui-input" rows={6} value={para} onChange={(e) => setA({ ...a, essence: { paragraph: e.target.value } })} />
          <div className="ui-row wz-actions">{approveBtn("essence", { disabled: !para.trim() })}</div>
        </div>
      );
    }

    if (s.id === "pillars") {
      const list: WizardPillar[] = a.pillars?.proposed?.length ? a.pillars.proposed : pillars.slice(0, 4).map((p) => ({ id: p.id, name: p.name, description: p.message, link: a.pillars?.links?.[p.id] ?? "", ideas: p.angles.slice(0, 5) }));
      const setList = (next: WizardPillar[]) => setA({ ...a, pillars: { ...a.pillars, proposed: next, links: Object.fromEntries(next.filter((p) => p.id).map((p) => [p.id!, p.link])) } });
      const links = ["Why", ...principles.filter(Boolean)];
      return (
        <div className="wz-q">
          <div className="wz-q__q">Four pillars: what you&rsquo;ll talk about, again and again</div>
          <p className="wz-hint">Each one ties to your why or one of your principles. Rename, rewrite, reorder, or have one redone.</p>
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "pillars" || !w.ai} onClick={async () => { const r = await ai<{ pillars: WizardPillar[] }>("pillars"); if (r) setList(r.pillars); }}>{busy === "pillars" ? "Thinking…" : list.length ? "Propose four new ones" : "Propose four pillars"}</button></div>
          <div className="wz-pillars">
            {list.map((p, i) => (
              <div key={i} className="wz-pillar">
                <input className="ui-input wz-pillar__name" value={p.name} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <textarea className="ui-input" rows={2} value={p.description} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <label className="ui-label">Tied to</label>
                <select className="ui-input ui-input--sm" value={links.includes(p.link) ? p.link : ""} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))}>
                  <option value="">{p.link && !links.includes(p.link) ? p.link : "Choose…"}</option>
                  {links.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
                <label className="ui-label">Ideas that lead with why</label>
                <textarea className="ui-input" rows={5} value={p.ideas.join("\n")} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, ideas: e.target.value.split("\n") } : x)))} />
                <div className="ui-row">
                  <button type="button" className="tl-quiet" disabled={i === 0} onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setList(n); }}>↑</button>
                  <button type="button" className="tl-quiet" disabled={i === list.length - 1} onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setList(n); }}>↓</button>
                  {w.ai && <button type="button" className="btn ui-btn-xs" disabled={busy === "pillars"} onClick={async () => { await save({ pillars: { ...a.pillars, proposed: list } }); const r = await ai<{ pillars: WizardPillar[] }>("pillars", { replace: i }); if (r?.pillars[0]) setList(list.map((x, j) => (j === i ? r.pillars[0] : x))); }}>Swap this one</button>}
                </div>
              </div>
            ))}
          </div>
          <p className="wz-hint">Approving makes these your four active pillars in Essence. Any others are switched off, not deleted.</p>
          <div className="ui-row wz-actions">{approveBtn("pillars", { patch: { ...a, pillars: { ...a.pillars, proposed: list.map((p) => ({ ...p, ideas: p.ideas.map((x) => x.trim()).filter(Boolean) })) } }, disabled: list.length !== 4 || list.some((p) => !p.name.trim()) })}</div>
        </div>
      );
    }

    if (s.id === "audience") {
      const au = a.audience ?? {};
      const profiles = au.profiles ?? [];
      const setP = (next: AudienceProfile[]) => setA({ ...a, audience: { ...au, profiles: next } });
      return (
        <div className="wz-q">
          <div className="wz-q__q">Who you&rsquo;re for</div>
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "audience" || !w.ai} onClick={async () => { const r = await ai<{ reader: string; profiles: AudienceProfile[] }>("audience"); if (r) setA({ ...a, audience: { ...au, reader: r.reader, profiles: r.profiles } }); }}>{busy === "audience" ? "Building…" : profiles.length ? "Build them again" : "Build my audience profiles"}</button></div>
          <label className="ui-label">The reader every piece is written to</label>
          <textarea className="ui-input" rows={3} value={au.reader ?? reader} onChange={(e) => setA({ ...a, audience: { ...au, reader: e.target.value } })} />
          {profiles.map((p, i) => (
            <div key={i} className="wz-profile">
              <input className="ui-input wz-pillar__name" value={p.name} onChange={(e) => setP(profiles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <p>{p.who}</p>
              <dl><div><dt>Bugs them</dt><dd>{p.problems}</dd></div><div><dt>Online</dt><dd>{p.where}</dd></div><div><dt>Meta targeting</dt><dd>{p.meta}</dd></div><div><dt>Google targeting</dt><dd>{p.google}</dd></div></dl>
            </div>
          ))}
          <p className="wz-hint">Approving sets the reader on Audience and adds these as suggested audience cards there.</p>
          <div className="ui-row wz-actions">{approveBtn("audience", { disabled: !(au.reader ?? reader).trim() })}</div>
        </div>
      );
    }

    if (s.phase === "plumbing") {
      return <PlumbingTask key={s.id} step={s} done={!!w.done[s.id]} doneFrom={w.doneFrom[s.id] ?? null} note={a.plumbing?.[s.id]?.note ?? ""} ai={w.ai} db={w.db} onDone={(st) => { setW(st); router.refresh(); }} />;
    }

    if (s.id === "umbrella") {
      return (
        <div className="wz-q">
          <p className="wz-hint">One theme over everything. Your essence and pillars sit on top; every blog, email, post and ad comes from under it.</p>
          <div className="wz-umbrella">
            <div className="wz-umbrella__top">
              <b>{a.essence?.paragraph ? a.why?.statement : onePager.messaging.line || a.why?.statement}</b>
              <div>{pillars.slice(0, 4).map((p) => <span key={p.id}>{p.name}</span>)}</div>
            </div>
            <div className="wz-umbrella__stem" />
            <div className="wz-umbrella__branches">{BRANCHES.map((b) => <span key={b.id}>{b.label}</span>)}</div>
          </div>
          <div className="ui-row wz-actions">{approveBtn("umbrella", { label: "Yes, this is the umbrella" })}</div>
        </div>
      );
    }

    if (s.id === "two-weeks") return twoWeeks();

    if (s.id === "list-building") {
      const lb = a.listBuilding ?? {};
      const set = (k: "magnet" | "offer" | "campaign", v: string) => setA({ ...a, listBuilding: { ...lb, [k]: v } });
      return (
        <div className="wz-q">
          <div className="ui-row"><button type="button" className="btn" disabled={busy === "list-building" || !w.ai} onClick={async () => { const r = await ai<{ magnet: string; offer: string; campaign: string }>("list-building"); if (r) setA({ ...a, listBuilding: r }); }}>{busy === "list-building" ? "Drafting…" : "Draft from my pillars and audience"}</button></div>
          <label className="ui-label">Lead magnet: something useful people trade an email for</label>
          <textarea className="ui-input" rows={2} value={lb.magnet ?? ""} onChange={(e) => set("magnet", e.target.value)} />
          <label className="ui-label">Signup offer: the line on your site&rsquo;s form</label>
          <input className="ui-input" value={lb.offer ?? ""} onChange={(e) => set("offer", e.target.value)} />
          <label className="ui-label">First list-growth campaign</label>
          <textarea className="ui-input" rows={5} value={lb.campaign ?? ""} onChange={(e) => set("campaign", e.target.value)} />
          <div className="ui-row wz-actions">{approveBtn("list-building", { disabled: !lb.magnet?.trim() || !lb.offer?.trim() })}</div>
        </div>
      );
    }

    if (s.id === "channels") {
      const ch = a.channels ?? { email: true, blog: true, paidSocial: false, paidSearch: false, organicSearch: true };
      const rows: Array<[keyof typeof ch, string, string]> = [["email", "Email", "Your list, on a steady rhythm"], ["blog", "Blog", "Long form that Google can find"], ["paidSocial", "Paid social", "Facebook and Instagram ads"], ["paidSearch", "Paid search", "Google Ads for the phrases people type"], ["organicSearch", "Organic search", "Being found without paying"]];
      return (
        <div className="wz-q">
          <div className="wz-q__q">Where you&rsquo;ll show up</div>
          <div className="wz-checks">{rows.map(([k, l, h]) => <label key={k}><input type="checkbox" checked={!!ch[k]} onChange={(e) => setA({ ...a, channels: { ...ch, [k]: e.target.checked } })} /> <b>{l}</b> <span>{h}</span></label>)}</div>
          <div className="ui-row wz-actions">{approveBtn("channels", { patch: { ...a, channels: ch } })}</div>
        </div>
      );
    }

    if (s.id === "trajectory") {
      const t = { posts: 3, emails: 1, asks: 2, ...a.targets };
      const set = (k: "posts" | "emails" | "asks", v: number) => setA({ ...a, targets: { ...t, [k]: Math.max(0, Math.min(30, v)) } });
      return (
        <div className="wz-q">
          <div className="wz-q__q">Weekly targets</div>
          <p className="wz-hint">Small and steady beats big and rare. The pace line on Plan tracks these, and you&rsquo;ll get a nudge if you fall behind.</p>
          <div className="wz-targets">
            {([["posts", "Posts"], ["emails", "Emails"], ["asks", "Testimonial asks"]] as const).map(([k, l]) => (
              <label key={k}><span>{l} a week</span><input className="ui-input" type="number" min={0} max={30} value={t[k]} onChange={(e) => set(k, Number(e.target.value))} /></label>
            ))}
          </div>
          {pace.set && <PaceLine line={pace.line} />}
          <div className="ui-row wz-actions">{approveBtn("trajectory", { patch: { ...a, targets: { ...t, startedAt: a.targets?.startedAt ?? new Date().toISOString() } } })}</div>
        </div>
      );
    }

    if (s.id === "testimonials") {
      return (
        <div className="wz-q">
          <p>Turn on your testimonial link and ask three recent customers. Everyone gets asked, not just the happy ones. 1 to 3 stars come to you privately.</p>
          <div className="ui-row wz-actions">
            <Link className="btn btn--gold" href="/creator/testimonials">Open Testimonials</Link>
            {!w.done.testimonials && approveBtn("testimonials", { label: "I've asked my first customers" })}
          </div>
        </div>
      );
    }

    if (s.id === "finish") {
      const doneList = STEPS.filter((x) => x.id !== "finish" && w.done[x.id]);
      const open = STEPS.filter((x) => x.id !== "finish" && !w.done[x.id]);
      return (
        <div className="wz-q">
          <div className="wz-finish">
            <div><h3>Set up ({doneList.length})</h3><ul>{doneList.map((x) => <li key={x.id}>✓ {x.title}</li>)}</ul></div>
            <div><h3>Still open ({open.length})</h3><ul>{open.map((x) => <li key={x.id}><button type="button" className="ui-linkbtn" onClick={() => go(x.id)}>{x.title}</button></li>)}</ul>{!open.length && <p>Nothing. Well done.</p>}</div>
          </div>
          <div className="ui-row wz-actions">
            <Link className="btn" href="/creator/one-pager">Your one-pager</Link>
            <a className="btn btn--gold" href={site.bookCallUrl} target="_blank" rel="noreferrer">Book a call with Built with AI</a>
            {!w.done.finish && approveBtn("finish", { label: "Finish" })}
          </div>
        </div>
      );
    }
    return null;
  }

  /* ───────── Messaging: the first two weeks ───────── */
  function twoWeeks() {
    const tw = a.twoWeeks ?? {};
    const drafts = tw.drafts ?? [];
    const setDraft = (id: string, patch: Partial<TwoWeekDraft>) => setA({ ...a, twoWeeks: { ...tw, drafts: drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) } });
    const start = tw.startsOn ? new Date(tw.startsOn) : new Date();
    const dayLabel = (n: number) => new Date(start.getTime() + n * 86400000).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    const pending = drafts.filter((d) => !d.approvedAt);

    async function approveDraft(d: TwoWeekDraft) {
      setBusy(`d-${d.id}`);
      await save({ twoWeeks: { ...tw, drafts } });
      const s = await put({ draft: { id: d.id, title: d.title, body: d.body, approve: true } });
      if (s) setA(s.answers);
      setBusy("");
    }

    return (
      <div className="wz-q">
        <p className="wz-hint">Two weeks across all four branches, filled onto your calendar. Nothing posts or sends until you approve it. Every draft should open with your why or a principle, not the product; the Why check flags the ones that don&rsquo;t.</p>
        <div className="ui-row">
          <button type="button" className="btn" disabled={busy === "two-weeks" || !w.ai || drafts.some((d) => d.approvedAt)} onClick={async () => { const r = await ai<{ drafts: TwoWeekDraft[] }>("two-weeks"); if (r) { const next = { ...a, twoWeeks: { startsOn: new Date().toISOString(), drafts: r.drafts } }; setA(next); await save({ twoWeeks: next.twoWeeks }); } }}>{busy === "two-weeks" ? "Drafting two weeks… (about a minute)" : drafts.length ? "Draft them again" : "Draft my first two weeks"}</button>
          {pending.length > 0 && <button type="button" className="btn" disabled={!!busy} onClick={async () => { for (const d of pending.filter((x) => whyCheck(x.body, productNames).ok && x.opensWith !== "product")) await approveDraft(d); }}>Approve all that pass the Why check</button>}
        </div>
        <div className="wz-drafts">
          {[...drafts].sort((x, y) => x.day - y.day).map((d) => {
            const wc = whyCheck(d.body, productNames);
            const flagged = !wc.ok || d.opensWith === "product";
            return (
              <article key={d.id} className={`wz-draft is-${d.branch}${d.approvedAt ? " is-approved" : ""}`}>
                <header><span className="wz-draft__b">{BRANCHES.find((b) => b.id === d.branch)?.label}</span><span>{dayLabel(d.day)}</span>{d.pillarId && <span>{pillars.find((p) => p.id === d.pillarId)?.name}</span>}<span className={`wz-why${flagged ? " is-bad" : ""}`}>{flagged ? (wc.ok ? "Opens with the product. Lead with why first." : wc.reason) : "Why first ✓"}</span></header>
                {d.approvedAt ? (
                  <><b>{d.title}</b><p className="wz-draft__body">{d.body}</p><small>Approved · saved to {d.branch === "blog" ? "Blog drafts" : d.branch === "email" ? "Email drafts" : d.branch === "post" ? "Posts queue" : "Ad drafts"} and the Plan calendar</small></>
                ) : (
                  <>
                    <input className="ui-input" value={d.title} onChange={(e) => setDraft(d.id, { title: e.target.value })} />
                    <textarea className="ui-input" rows={d.branch === "blog" ? 8 : 4} value={d.body} onChange={(e) => setDraft(d.id, { body: e.target.value, opensWith: whyCheck(e.target.value, productNames).ok ? "why" : d.opensWith })} />
                    <div className="ui-row">
                      <button type="button" className="btn btn--gold ui-btn-xs" disabled={busy === `d-${d.id}`} onClick={() => void approveDraft(d)}>{busy === `d-${d.id}` ? "Saving…" : "Approve"}</button>
                      <button type="button" className="tl-quiet" onClick={() => setA({ ...a, twoWeeks: { ...tw, drafts: drafts.filter((x) => x.id !== d.id) } })}>Remove</button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
        <div className="ui-row wz-actions">{approveBtn("two-weeks", { label: pending.length ? `Approve the rest first (${pending.length} left)` : "Done with the first two weeks", disabled: !drafts.length || pending.length > 0 })}</div>
      </div>
    );
  }

}

/* ───────── homework email settings ───────── */
function Homework({ w, site, log, put, setNotice }: { w: WizardState; site: Props["site"]; log: LogRow[]; put: (b: Record<string, unknown>) => Promise<WizardState | null>; setNotice: (n: NoticeState) => void }) {
const router = useRouter();
const [busy, setBusy] = useState("");
  const hw = w.homework;
  const [to, setTo] = useState(hw.to ?? site.ownerEmail);
  const [every, setEvery] = useState(hw.everyDays ?? 2);
  const [paused, setPaused] = useState(!!hw.paused);
  return (
    <section className="tl-card wz-hw">
      <h2>Homework emails</h2>
      <p className="wz-hint">One email per next step, with the task, the time it takes and a link straight to it. Done steps are skipped; it stops once you&rsquo;re set up.</p>
      <div className="wz-hw__row">
        <label><span>Send to</span><input className="ui-input" type="email" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label><span>Every</span><select className="ui-input" value={every} onChange={(e) => setEvery(Number(e.target.value))}>{[1, 2, 3, 4, 7].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""}</option>)}</select></label>
        <label className="wz-hw__pause"><input type="checkbox" checked={paused} onChange={(e) => setPaused(e.target.checked)} /> Paused</label>
      </div>
      <div className="ui-row">
        <button type="button" className="btn" disabled={!w.db} onClick={async () => { const s = await put({ homework: { to: to.trim(), everyDays: every, paused } }); if (s) setNotice({ kind: "ok", text: "Homework settings saved." }); }}>Save</button>
        <button type="button" className="btn btn--ghost" disabled={!w.db || busy === "send"} onClick={async () => { setBusy("send"); try { const r = await api<{ homework: { sent: string | null; reason?: string } }>("/api/creator/outreach/run", { method: "POST" }); setNotice({ kind: r.homework.sent ? "ok" : "warn", text: r.homework.sent ? `Sent the ${r.homework.sent} email.` : `Nothing sent: ${r.homework.reason ?? "not due"}.` }); router.refresh(); } catch (e) { setNotice({ kind: "err", text: errText(e) }); } setBusy(""); }}>Send the next one now</button>
      </div>
      {log.length > 0 && (
        <table className="ui-table wz-hw__log">
          <thead><tr><th>Sent</th><th>Email</th><th>Opened</th><th>Clicked</th><th>Step done</th></tr></thead>
          <tbody>{log.map((r) => <tr key={r.sentAt}><td>{new Date(r.sentAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td><td>{r.subject}</td><td>{r.opened ? "Yes" : "—"}</td><td>{r.clicked ? "Yes" : "—"}</td><td>{r.stepDone ? "Yes" : "—"}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

function PhaseLines({ problem, fix }: { problem: string; fix: string }) {
  return (
    <div className="wz-pf">
      <p className="wz-pf__p"><b>Problem</b> {problem}</p>
      <p className="wz-pf__f"><b>Fix</b> {fix}</p>
    </div>
  );
}
