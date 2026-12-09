import Link from "next/link";
import PaceLine from "@/components/creator/PaceLine";
import type { Pace } from "@/lib/creator/pace";

/*
  Outreach → the trajectory: weekly targets, the pace line, and a warning
  when the last full weeks fall under 80% of target. Shown on Plan and on
  This week. Targets are set in the wizard's Weekly targets step.
*/
const NOUN = { posts: "posts", emails: "emails", asks: "testimonial asks" } as const;

export default function PaceCard({ pace }: { pace: Pace }) {
  if (!pace.set) {
    return (
      <section className="tl-card pc">
        <h4>Pace</h4>
        <p className="tm-muted">No weekly targets yet. Set them once and this line tracks posts, emails and testimonial asks against them.</p>
        <div><Link className="btn ui-btn-xs" href="/creator/start?step=trajectory">Set weekly targets</Link></div>
      </section>
    );
  }
  const last = pace.weeks[pace.weeks.length - 1];
  return (
    <section className="tl-card pc">
      <h4>Pace · {pace.targets.posts} posts, {pace.targets.emails} emails, {pace.targets.asks} asks a week</h4>
      {pace.behind.length ? (
        <p className="pc-warn">Behind pace on {pace.behind.map((b) => `${NOUN[b.what]} (${b.have} of ${b.want})`).join(", ")}.</p>
      ) : (
        <p className="pc-ok">On pace.</p>
      )}
      <PaceLine line={pace.line} accent="var(--accent)" />
      {last && <p className="tm-muted">This week so far: {last.posts} posts, {last.emails} emails, {last.asks} asks.</p>}
      <div><Link className="tl-quiet" href="/creator/start?step=trajectory">Change targets</Link></div>
    </section>
  );
}
