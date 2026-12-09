import { loadPillars } from "@/lib/creator/pillar-store";
import { formUrl } from "@/lib/creator/testimonials";
import { hasAnthropicKey } from "@/lib/creator/ai";
import { isDatabaseConfigured } from "@/lib/prisma";
import { studio } from "@/studio.config";
import { googleReviewUrl } from "@/lib/creator/wizard-store";
import TestimonialsClient from "./TestimonialsClient";

export const dynamic = "force-dynamic";

// Outreach → Testimonials. Collect, ask, manage and use what customers say.
// The studio never writes a testimonial; it only asks, tidies with consent,
// and puts approved ones to work.
export default async function TestimonialsPage() {
  const [pillars, reviewUrl] = await Promise.all([loadPillars(), googleReviewUrl()]);
  return (
    <section className="admin-page cr-page">
      <div className="tl-eyebrow">Testimonials</div>
      <h1>What customers say</h1>
      <p>Share one link, or ask customers by email. 4 and 5 stars get a short quote to approve and your Google review link. 1 to 3 stars come to you privately and are never published.</p>
      <TestimonialsClient
        link={formUrl()}
        wallUrl={`${studio.site.url.replace(/\/$/, "")}/api/creator/public/wall`}
        pillars={pillars.map((p) => ({ id: p.id, name: p.name }))}
        db={isDatabaseConfigured()}
        ai={hasAnthropicKey()}
        reviewUrl={reviewUrl}
      />
    </section>
  );
}
