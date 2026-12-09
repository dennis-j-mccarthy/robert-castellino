import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { QUESTIONS } from "@/lib/creator/testimonials";
import { TENANT } from "@/lib/creator/wizard-store";
import { studio } from "@/studio.config";
import SayForm from "@/components/creator/SayForm";

/*
  The public testimonial form, mobile-first, no login. A site mounts it at
  /say and /say/[token] with one-line routes. A token is one customer's ask;
  it prefills their name and stops the reminders once they reply.
*/
export default async function SayPage({ params }: { params?: Promise<{ token?: string }> }) {
  const token = (await params)?.token;
  const ask = token && isDatabaseConfigured() ? await prisma.testimonialAsk.findUnique({ where: { token } }).catch(() => null) : null;
  const valid = ask && ask.tenant === TENANT ? ask : null;
  return (
    <main className="say">
      <SayForm
        business={studio.site.name}
        owner={studio.site.owner}
        logo={studio.brand.logo}
        accent={studio.brand.accent || "#c8543f"}
        token={valid?.token ?? null}
        name={valid?.name ?? ""}
        questions={QUESTIONS.map((q) => ({ key: q.key, q: q.q }))}
      />
    </main>
  );
}
