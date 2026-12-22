import type { Metadata } from "next";
import Link from "next/link";
import { BOOK } from "@/data/pricing";
import { FREE_BOOK } from "@/lib/free-book";

export const metadata: Metadata = {
  title: "Your Free Book",
  robots: { index: false },
};

const offer = `/book?code=${encodeURIComponent(BOOK.promo.code)}&utm_source=free-book&utm_medium=thank-you`;

export default function FreeBookThankYouPage() {
  return (
    <section className="route freebook freebook--thanks">
      <div className="freebook__bob">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FREE_BOOK.portrait} alt="Robert Castellino with his camera beside a mountain creek" width={1100} height={882} />
        <div>
          <span className="kicker kicker--gold">You&apos;re on the list</span>
          <h1 className="display">Thank you. Your book is ready.</h1>
          <p className="freebook__lede">Read it right here, or open the PDF to keep it.</p>
          <a className="btn btn--gold btn--lg" href={FREE_BOOK.pdf} target="_blank" rel="noopener">
            Open the PDF
          </a>
          <p className="freebook__note">9 MB. If you&apos;re new to the list, we&apos;ll email you the link too.</p>
        </div>
      </div>

      <div className="freebook__reader">
        <h2>{FREE_BOOK.title}</h2>
        <div className="freebook__strip" tabIndex={0} role="region" aria-label="Pages of the book. Scroll sideways to read.">
          {FREE_BOOK.pages.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={`Page ${i + 1} of ${FREE_BOOK.pages.length}`} width={720} height={960} loading={i < 3 ? "eager" : "lazy"} />
          ))}
        </div>
        <p className="freebook__note">Swipe or scroll sideways to turn the pages.</p>
      </div>

      <div className="freebook__offer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/book-cover.png" alt={`${BOOK.title}, the book`} />
        <div>
          <span className="kicker kicker--gold">The big book</span>
          <h2>{BOOK.title}</h2>
          <p className="freebook__lede">84 photographs across 116 pages, signed by Robert and shipped from Boulder.</p>
          <div className="offer-card__price">
            <s>${BOOK.listPrice}</s> <strong>${BOOK.promo.price}</strong>
          </div>
          <Link className="btn btn--gold btn--lg" href={offer}>
            Get the signed book
          </Link>
        </div>
      </div>
    </section>
  );
}
