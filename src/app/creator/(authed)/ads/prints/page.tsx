import Link from "next/link";
import { getGalleryPrints, isPrintPage } from "@/lib/print-page";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import PrintPagesClient, { type PrintPage } from "./PrintPagesClient";
import "./prints.css";

export const dynamic = "force-dynamic";

// Ads → Print pages: choose which gallery prints an ad's landing page shows.
export default async function PrintPagesPage() {
  const db = isDatabaseConfigured();
  const [gallery, rows] = await Promise.all([
    getGalleryPrints(),
    db ? prisma.landingPage.findMany({ orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
  ]);
  const pages: PrintPage[] = rows.flatMap((r) =>
    isPrintPage(r.sections) ? [{ slug: r.slug, title: r.title, h1: r.h1, intro: r.intro, published: r.published, sections: r.sections }] : [],
  );
  return (
    <section className="admin-page cr-page">
      <div className="tl-eyebrow"><Link href="/creator/ads">Ads</Link> · Print pages</div>
      <h1>Print pages for ads</h1>
      <p>
        A page of signed prints to send an ad to. Pick the prints, put the one from the ad first, and swap them whenever
        the ad changes. The page address stays the same.
      </p>
      {!db && <p className="ui-notice ui-notice--warn">The database isn&rsquo;t connected, so pages can&rsquo;t be saved here.</p>}
      <PrintPagesClient initialPages={pages} gallery={gallery} db={db} />
    </section>
  );
}
