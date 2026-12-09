import Link from "next/link";
import type { WizardAnswers } from "@/lib/creator/wizard-types";

/*
  Essence → Why · How · What. The wizard's Identity answers, shown where
  the essence lives (inspired by Simon Sinek's Golden Circle: why at the
  center). Edit them in the wizard; the Why also fills Purpose below.
*/
export default function GoldenCircleCard({ answers: a, purpose }: { answers: WizardAnswers; purpose: string }) {
  const why = a.why?.statement || purpose;
  const how = (a.how?.principles ?? []).filter(Boolean);
  const what = (a.what?.items ?? []).filter((i) => i.name);
  return (
    <section className="tl-card gc-card">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
        <circle cx="100" cy="100" r="64" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="2" />
        <circle cx="100" cy="100" r="32" fill="var(--accent)" />
        <text x="100" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">WHY</text>
        <text x="100" y="58" textAnchor="middle" fontSize="11" fill="currentColor">HOW</text>
        <text x="100" y="22" textAnchor="middle" fontSize="11" fill="currentColor">WHAT</text>
      </svg>
      <div>
        <dl>
          <div><dt>Why</dt><dd>{why || "Not written yet."}</dd></div>
          <div><dt>How</dt><dd>{how.length ? how.join("\n") : "Not written yet."}</dd></div>
          <div><dt>What</dt><dd>{what.length ? what.map((i) => (i.tie ? `${i.name}: ${i.tie}` : i.name)).join("\n") : "Not written yet."}</dd></div>
          {a.essence?.paragraph && <div><dt>Essence</dt><dd>{a.essence.paragraph}</dd></div>}
        </dl>
        <p style={{ margin: "10px 0 0" }}><Link className="btn ui-btn-xs" href="/creator/start?step=why">Work through it in the wizard</Link> <small>Inspired by Simon Sinek&rsquo;s Golden Circle: start with why.</small></p>
      </div>
    </section>
  );
}
