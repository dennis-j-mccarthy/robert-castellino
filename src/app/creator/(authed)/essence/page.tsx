import { getBrandEssence } from "@/lib/creator/essence-store";
import { loadAllPillars } from "@/lib/creator/pillar-store";
import { getTone } from "@/lib/creator/tone-store";
import { isDatabaseConfigured } from "@/lib/prisma";
import { hasAnthropicKey } from "@/lib/creator/ai";
import EssenceClient from "./EssenceClient";
import { BLOG_ONE } from "@/lib/creator/blog-words";
import GoldenCircleCard from "@/components/creator/GoldenCircleCard";
import { getWizard } from "@/lib/creator/wizard-store";

export const dynamic = "force-dynamic";

// Strategy → Essence: the one line, purpose, promise, do / don't, voice
// dials, CTA, the five pillars, the ten core messages and the six audiences.
// Every generator on the Creator page reads from here.
export default async function EssencePage() {
  const [essence, pillars, tone, w] = await Promise.all([getBrandEssence(), loadAllPillars(), getTone(), getWizard()]);
  return (
    <section className="admin-page cr-page">
      <div className="tl-eyebrow">Essence</div>
      <h1>Who you are, in your words</h1>
      <p>Five sections, top to bottom. Everything the studio writes starts here; change a word and the next caption, {BLOG_ONE} and newsletter follow it.</p>
      <GoldenCircleCard answers={w.answers} purpose={essence.purpose} />
      <EssenceClient essence={essence} pillars={pillars} tone={tone.tone} db={isDatabaseConfigured()} ai={hasAnthropicKey()} />
    </section>
  );
}
