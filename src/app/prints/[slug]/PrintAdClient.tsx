"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { PrintModal } from "@/components/print-modal";
import { PRINT_SIZES, SHIPPING } from "@/data/pricing";
import type { GalleryPrint } from "@/lib/print-page";

const FROM = Math.min(...PRINT_SIZES.map((s) => s.price)).toFixed(2);

export default function PrintAdClient({ slug, eyebrow, h1, intro, prints }: { slug: string; eyebrow: string; h1: string; intro: string; prints: GalleryPrint[] }) {
  const [open, setOpen] = useState<GalleryPrint | null>(null);
  const [lead, ...rest] = prints;

  return (
    <>
      <header className="pa-hero">
        <button type="button" className="pa-hero__media" onClick={() => setOpen(lead)} aria-label={`Order a print of ${lead.title}`}>
          <Image src={lead.img} alt={`${lead.title}, ${lead.loc}`} width={1600} height={1067} sizes="(max-width: 900px) 100vw, 60vw" preload />
        </button>
        <div className="pa-hero__copy">
          {eyebrow && <span className="kicker kicker--gold">{eyebrow}</span>}
          <h1 className="pa-hero__h1">{h1}</h1>
          {intro && <p className="pa-hero__intro">{intro}</p>}
          <div className="pa-hero__print">
            <h2>{lead.title}</h2>
            <span>{lead.loc}</span>
          </div>
          <button type="button" className="btn btn--gold btn--lg" onClick={() => setOpen(lead)}>Order this print</button>
          <p className="pa-hero__price">From ${FROM}, plus ${SHIPPING.print} shipping</p>
        </div>
      </header>

      {rest.length > 0 && (
        <section aria-labelledby="pa-more">
          <h2 id="pa-more" className="pa-more">More prints</h2>
          <div className="pa-grid">
            {rest.map((p) => (
              <button key={p.img} type="button" className="pa-print" onClick={() => setOpen(p)} aria-label={`Order a print of ${p.title}`}>
                <Image src={p.img} alt={`${p.title}, ${p.loc}`} width={800} height={600} sizes="(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 33vw" />
                <span className="pa-print__t">{p.title}</span>
                <span className="pa-print__l">{p.loc}</span>
                <span className="pa-print__p">From ${FROM}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="pa-all"><Link href="/gallery">See every print in the gallery</Link></p>

      <PrintModal open={open !== null} onClose={() => setOpen(null)} image={open} adPage={slug} />
    </>
  );
}
