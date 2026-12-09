import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { loadPillars } from "@/lib/creator/pillar-store";
import { getTone } from "@/lib/creator/tone-store";
import { getBrandEssence } from "@/lib/creator/essence-store";
import { getPace } from "@/lib/creator/pace";
import { getWizard, TENANT } from "@/lib/creator/wizard-store";
import { STEPS, type StepId } from "@/lib/creator/wizard-map";
import { publicName, type OnePagerData } from "@/lib/creator/one-pager-types";
import { studio } from "@/studio.config";

/*
  Everything the Business Identity one-pager shows, gathered once. SERVER
  ONLY. Sections fill in as steps are approved; a section whose step is not
  done carries a lock that names the step and links to it. Lines the owner
  edited on the one-pager (answers.onePager) win over the generated ones.
*/

export async function loadOnePager(): Promise<OnePagerData> {
  const w = await getWizard();
  const a = w.answers;
  const o = a.onePager ?? {};
  const [pillars, tone, essence, pace, proof] = await Promise.all([
    loadPillars(),
    getTone(),
    getBrandEssence(),
    getPace(a),
    isDatabaseConfigured()
      ? prisma.testimonial.findMany({ where: { tenant: TENANT, status: "approved", quoteApprovedAt: { not: null } }, orderBy: [{ starred: "desc" }, { createdAt: "desc" }], take: 3 }).catch(() => [])
      : Promise.resolve([]),
  ]);
  const lock = (id: StepId) => (w.done[id] ? null : { step: id, title: STEPS.find((s) => s.id === id)!.title, href: `/creator/start?step=${id}` });
  const pick = (key: string, v: string | undefined | null) => (o[key] ?? v ?? "").trim();

  return {
    name: studio.site.name,
    logo: studio.brand.logo,
    accent: studio.brand.og?.accent ?? studio.brand.accent,
    colours: (studio.brandKit?.colours ?? []).slice(0, 5).map((c) => c.hex),
    identity: {
      lock: lock("essence"),
      why: pick("why", a.why?.statement || essence.purpose),
      how: (o.how ? o.how.split("\n") : a.how?.principles ?? []).filter(Boolean),
      what: (o.what ? o.what.split("\n") : (a.what?.items ?? []).map((i) => i.name)).filter(Boolean),
      essence: pick("essence", a.essence?.paragraph),
      pillarsLock: lock("pillars"),
      pillars: pillars.slice(0, 4).map((p) => ({ name: p.name, description: p.message, link: a.pillars?.links?.[p.id] ?? a.pillars?.proposed?.find((x) => x.name === p.name)?.link ?? "" })),
      audienceLock: lock("audience"),
      reader: pick("reader", a.audience?.reader || tone.tone.audience),
      profiles: (a.audience?.profiles ?? []).map((p) => p.name),
    },
    plumbing: STEPS.filter((s) => s.phase === "plumbing").map((s) => ({ id: s.id, title: s.title, done: !!w.done[s.id] })),
    messaging: {
      lock: lock("umbrella"),
      line: pick("line", essence.line),
      pillars: pillars.slice(0, 4).map((p) => p.name),
    },
    outreach: {
      lock: lock("list-building"),
      magnet: pick("magnet", a.listBuilding?.magnet),
      offer: pick("offer", a.listBuilding?.offer),
      targetsLock: lock("trajectory"),
      targets: pace.targets,
      line: pace.line,
      behind: pace.behind.map((b) => b.what),
    },
    proof: {
      lock: proof.length ? null : lock("testimonials"),
      quotes: proof.map((t) => ({ quote: t.quote, who: publicName(t.name, t.consent), role: t.role, stars: t.stars })),
    },
  };
}
