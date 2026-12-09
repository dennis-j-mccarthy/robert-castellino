import { getWizard } from "@/lib/creator/wizard-store";
import { STEPS } from "@/lib/creator/wizard-map";
import PlumbingTask from "./PlumbingTask";

export const dynamic = "force-dynamic";

// Plumbing → Setup. Every connection a small business needs, each with plain
// steps, AI help and a done check. The wizard's Plumbing steps open these.
export default async function SetupPage() {
  const w = await getWizard();
  const tasks = STEPS.filter((s) => s.phase === "plumbing");
  const done = tasks.filter((t) => w.done[t.id]).length;
  return (
    <section className="admin-page cr-page">
      <div className="tl-eyebrow">Setup · {done} of {tasks.length} connected</div>
      <h1>Every connection, made</h1>
      <p>Do these in any order. Each one has the steps, a place to ask for help, and a check that turns green when it&rsquo;s done. Do them even if you won&rsquo;t run ads yet: it&rsquo;s much easier now than in a hurry later.</p>
      <div className="pl-list">
        {tasks.map((t) => (
          <PlumbingTask key={t.id} step={t} done={!!w.done[t.id]} doneFrom={w.doneFrom[t.id] ?? null} note={w.answers.plumbing?.[t.id]?.note ?? ""} ai={w.ai} db={w.db} />
        ))}
      </div>
    </section>
  );
}
