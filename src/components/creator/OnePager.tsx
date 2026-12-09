import type { ReactNode } from "react";
import type { Lock, OnePagerData } from "@/lib/creator/one-pager-types";
import { PHASES } from "@/lib/creator/phases";
import PaceLine from "@/components/creator/PaceLine";
import "./one-pager.css";

/*
  The Business Identity one-pager, letter size, laid out in the four phases
  plus Proof. Pure presentation: the Studio tab, the wizard preview and the
  read-only share page all render this. Pass `onEdit` to let the owner edit
  a line in place (it fires on blur with the line's key and new text).
*/

type Edit = ((key: string, value: string) => void) | undefined;

function Line({ k, v, onEdit, as = "p", className }: { k: string; v: string; onEdit: Edit; as?: "p" | "div" | "span"; className?: string }) {
  const Tag = as;
  if (!onEdit) return <Tag className={className}>{v}</Tag>;
  return (
    <Tag
      className={`${className ?? ""} op-edit`}
      contentEditable
      suppressContentEditableWarning
      title="Click to edit"
      onBlur={(e) => { const t = (e.currentTarget.innerText ?? "").trim(); if (t !== v) onEdit(k, t); }}
    >
      {v}
    </Tag>
  );
}

function Locked({ lock }: { lock: Lock }) {
  return (
    <a className="op-lock" href={lock.href}>
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      Finish {lock.title} to unlock
    </a>
  );
}

function Band({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="op-band">
      <h3 className="op-band__h"><span>{n}</span>{title}</h3>
      {children}
    </section>
  );
}

export default function OnePager({ d, onEdit }: { d: OnePagerData; onEdit?: (key: string, value: string) => void }) {
  const id = d.identity;
  const [p1, p2, p3, p4] = PHASES;
  return (
    <article className="op" style={{ ["--op-accent" as string]: d.accent }}>
      <header className="op-head">
        {d.logo ? <img src={d.logo} alt="" className="op-logo" /> : null}
        <div>
          <div className="op-eyebrow">Business identity</div>
          <h2 className="op-name">{d.name}</h2>
        </div>
        <div className="op-swatches">{d.colours.map((c) => <i key={c} style={{ background: c }} />)}</div>
      </header>

      <Band n={1} title={p1.label}>
        {id.lock && !id.why ? <Locked lock={id.lock} /> : (
          <div className="op-id">
            <div className="op-circle" aria-label="Why, how, what">
              <svg viewBox="0 0 200 200" width="150" height="150" aria-hidden="true">
                <circle cx="100" cy="100" r="96" fill="none" stroke="var(--op-accent)" strokeOpacity=".35" strokeWidth="2" />
                <circle cx="100" cy="100" r="64" fill="none" stroke="var(--op-accent)" strokeOpacity=".6" strokeWidth="2" />
                <circle cx="100" cy="100" r="32" fill="var(--op-accent)" />
                <text x="100" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">WHY</text>
                <text x="100" y="58" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">HOW</text>
                <text x="100" y="22" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">WHAT</text>
              </svg>
              <small>After the Golden Circle idea: why at the center.</small>
            </div>
            <div className="op-gc">
              <div><b>Why</b><Line k="why" v={id.why} onEdit={onEdit} /></div>
              {id.how.length > 0 && <div><b>How</b><Line k="how" v={id.how.join("\n")} onEdit={onEdit} className="op-pre" /></div>}
              {id.what.length > 0 && <div><b>What</b><Line k="what" v={id.what.join("\n")} onEdit={onEdit} className="op-pre" /></div>}
              {id.essence && <div className="op-essence"><b>Essence</b><Line k="essence" v={id.essence} onEdit={onEdit} /></div>}
            </div>
          </div>
        )}
        {id.pillarsLock && !id.pillars.length ? <Locked lock={id.pillarsLock} /> : (
          <div className="op-pillars">
            {id.pillars.map((p) => (
              <div key={p.name} className="op-pillar">
                <b>{p.name}</b>
                <span>{p.description}</span>
                {p.link && <small>Tied to: {p.link}</small>}
              </div>
            ))}
          </div>
        )}
        {id.audienceLock && !id.reader ? <Locked lock={id.audienceLock} /> : (
          <div className="op-aud"><b>Who it&rsquo;s for</b><Line k="reader" v={id.reader} onEdit={onEdit} />{id.profiles.length > 0 && <small>{id.profiles.join(" · ")}</small>}</div>
        )}
      </Band>

      <Band n={2} title={p2.label}>
        <ul className="op-plumb">
          {d.plumbing.map((c) => <li key={c.id} className={c.done ? "is-on" : ""}><i aria-hidden="true" />{c.title}<span>{c.done ? "Connected" : "Not yet"}</span></li>)}
        </ul>
      </Band>

      <Band n={3} title={p3.label}>
        {d.messaging.lock && !d.messaging.pillars.length ? <Locked lock={d.messaging.lock} /> : (
          <div className="op-umbrella">
            <div className="op-umbrella__top">
              <Line k="line" v={d.messaging.line || id.why} onEdit={onEdit} as="div" className="op-umbrella__line" />
              <div className="op-umbrella__pillars">{d.messaging.pillars.map((p) => <span key={p}>{p}</span>)}</div>
            </div>
            <div className="op-umbrella__branches">{["Blog", "Email", "Posts", "Paid social ads"].map((b) => <span key={b}>{b}</span>)}</div>
          </div>
        )}
      </Band>

      <Band n={4} title={p4.label}>
        {d.outreach.lock && !d.outreach.magnet ? <Locked lock={d.outreach.lock} /> : (
          <div className="op-out">
            <div><b>Lead magnet</b><Line k="magnet" v={d.outreach.magnet} onEdit={onEdit} /></div>
            <div><b>Signup offer</b><Line k="offer" v={d.outreach.offer} onEdit={onEdit} /></div>
          </div>
        )}
        {d.outreach.targetsLock && !d.outreach.line.length ? <Locked lock={d.outreach.targetsLock} /> : (
          <div className="op-pace">
            <div className="op-targets">
              <b>Each week</b>
              <span>{d.outreach.targets.posts} posts</span><span>{d.outreach.targets.emails} emails</span><span>{d.outreach.targets.asks} testimonial asks</span>
              {d.outreach.behind.length > 0 && <em>Behind on {d.outreach.behind.join(" and ")}</em>}
            </div>
            <PaceLine line={d.outreach.line} height={70} accent={d.accent} />
          </div>
        )}
      </Band>

      <section className="op-band op-proof">
        <h3 className="op-band__h"><span>&#10003;</span>Proof</h3>
        {d.proof.lock && !d.proof.quotes.length ? <Locked lock={d.proof.lock} /> : (
          <div className="op-quotes">
            {d.proof.quotes.map((q, i) => (
              <blockquote key={i}><p>&ldquo;{q.quote}&rdquo;</p><cite>{q.who}{q.role ? `, ${q.role}` : ""} · {"★".repeat(q.stars)}</cite></blockquote>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
