import { getWizard } from "@/lib/creator/wizard-store";
import { loadPillars } from "@/lib/creator/pillar-store";
import { loadOnePager } from "@/lib/creator/one-pager";
import { getPace } from "@/lib/creator/pace";
import { homeworkLog } from "@/lib/creator/homework";
import { getTone } from "@/lib/creator/tone-store";
import { studio } from "@/studio.config";
import WizardClient from "./WizardClient";

export const dynamic = "force-dynamic";

// Start here: the guided layer over the studio's tabs, in four phases. One
// question or task per screen; each answer is written into the tab it
// belongs to, so finishing the wizard leaves the studio set up.
export default async function StartPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const w = await getWizard();
  const [pillars, onePager, pace, log, tone] = await Promise.all([loadPillars(), loadOnePager(), getPace(w.answers), homeworkLog(), getTone()]);
  return (
    <section className="admin-page cr-page wz-page">
      <WizardClient
        initial={w}
        initialStep={step ?? null}
        pillars={pillars.map((p) => ({ id: p.id, name: p.name, message: p.message, angles: p.angles }))}
        onePager={onePager}
        pace={pace}
        log={log}
        reader={tone.tone.audience}
        site={{ name: studio.site.name, owner: studio.site.owner, offer: studio.offer.title, bookCallUrl: studio.site.bookCallUrl ?? "https://www.built-with-ai.site/contact", ownerEmail: studio.site.ownerEmail ?? "" }}
      />
    </section>
  );
}
