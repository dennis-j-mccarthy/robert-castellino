import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PixelEvent } from "@/components/meta-pixel";
import { getSession } from "@/lib/auth";
import { choosePrints, getGalleryPrints, isPrintPage } from "@/lib/print-page";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { cachedPublic } from "@/lib/public-cache";
import PrintAdClient from "./PrintAdClient";

// A landing page for print ads (see src/lib/print-page.ts). Drafts show only
// to a signed-in admin. Never indexed: these pages repeat gallery prints and
// exist for ad traffic.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ art?: string | string[] }> };

const readPublished = cachedPublic("print-page", async (slug: string) => {
  const page = await prisma.landingPage.findUnique({ where: { slug }, select: { h1: true, intro: true, sections: true, published: true } });
  return page?.published ? page : null;
});

async function load({ params, searchParams }: Props) {
  if (!isDatabaseConfigured()) return null;
  const { slug } = await params;
  let page = await readPublished(slug).catch(() => null);
  const preview = !page;
  if (!page && (await getSession())) {
    page = await prisma.landingPage.findUnique({ where: { slug }, select: { h1: true, intro: true, sections: true, published: true } }).catch(() => null);
  }
  if (!page || !isPrintPage(page.sections)) return null;
  const { art } = await searchParams;
  const prints = choosePrints(await getGalleryPrints(), page.sections.prints, Array.isArray(art) ? art[0] : art);
  if (prints.length === 0) return null;
  return { slug, h1: page.h1, intro: page.intro, eyebrow: page.sections.eyebrow, prints, preview };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const hit = await load(props);
  if (!hit) return {};
  const lead = hit.prints[0];
  return {
    title: { absolute: `${hit.h1} | Robert Castellino` },
    description: hit.intro.slice(0, 155),
    alternates: { canonical: `/prints/${hit.slug}` },
    openGraph: { type: "website", url: `/prints/${hit.slug}`, title: hit.h1, description: hit.intro, images: [{ url: lead.img, alt: lead.title }] },
    robots: { index: false, follow: true },
  };
}

export default async function PrintAdPage(props: Props) {
  const hit = await load(props);
  if (!hit) notFound();
  return (
    <section className="route pa">
      {hit.preview && <div className="lp-draft" role="status">Draft preview. Only signed-in admins see this page until it is published in the studio.</div>}
      {!hit.preview && <PixelEvent event="ViewContent" params={{ content_name: hit.prints[0].title, content_category: "print", content_type: "product" }} />}
      <PrintAdClient slug={hit.slug} eyebrow={hit.eyebrow} h1={hit.h1} intro={hit.intro} prints={hit.prints} />
    </section>
  );
}
