import { loadOnePager } from "@/lib/creator/one-pager";
import { getWizard } from "@/lib/creator/wizard-store";
import { studio } from "@/studio.config";
import OnePagerClient from "./OnePagerClient";

export const dynamic = "force-dynamic";

// Outreach → One-pager. The business identity on one letter-size page, in
// the four phases plus Proof. It fills in as wizard steps are approved.
export default async function OnePagerPage() {
  const [data, w] = await Promise.all([loadOnePager(), getWizard()]);
  return (
    <section className="admin-page cr-page">
      <div className="tl-eyebrow">One-pager</div>
      <h1>Your business on one page</h1>
      <p>Who you are, what&rsquo;s connected, what you say and how you reach people. It fills in as you finish steps. Click any line to change it.</p>
      <OnePagerClient initial={data} shareToken={w.shareToken} sharePath={studio.site.onePagerPath ?? "/one-pager"} db={w.db} />
    </section>
  );
}
