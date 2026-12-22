import type { Metadata } from "next";
import Link from "next/link";
import { BOULDER_BOOKS } from "@/data/books";
import { BOOK } from "@/data/pricing";

const TITLE = "Books by Robert Castellino — Colorado and Boulder";
const DESCRIPTION =
  "Three books by Boulder photographer Robert Castellino: Colorado: Life & Light on the Land, Boulder: Heart & Soul, and Boulder: Yesterday & Today.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/books" },
  openGraph: { type: "website", url: "/books", title: TITLE, description: DESCRIPTION, images: ["/gift-series/book-cover-hi.jpg"] },
};

const CONTENTS = [
  {
    href: "/book",
    title: "Colorado",
    subtitle: "Life & Light on the Land",
    cover: "/gift-series/book-cover-hi.jpg",
    coverAlt: "Cover of Colorado: Life and Light on the Land, by Robert Castellino",
    deck: "Fifty years of Colorado in one 116-page volume of 84 plates, signed by Robert.",
    status: `Signed copy · $${BOOK.promo.price}`,
    cta: "Open the book",
  },
  ...BOULDER_BOOKS.map((b) => ({
    href: `/books/${b.slug}`,
    title: b.title,
    subtitle: b.subtitle,
    cover: b.cover,
    coverAlt: b.coverAlt,
    deck: b.deck,
    status: "Out of print · ask for a copy",
    cta: b.spreads.length ? "Look inside" : "See the book",
  })),
];
const NUMERALS = ["i.", "ii.", "iii."];

export default function BooksPage() {
  return (
    <section className="route">
      <header className="page-head">
        <span className="page-head__index">Books by Robert Castellino</span>
        <h1 className="page-head__title">Contents.</h1>
        <p className="page-head__sub">Three books: one on the whole of Colorado, two on Boulder.</p>
      </header>
      <ol className="toc">
        {CONTENTS.map((b, i) => (
          <li className="toc__item" key={b.href}>
            <span className="toc__num" aria-hidden="true">{NUMERALS[i]}</span>
            <Link href={b.href} className="toc__cover" tabIndex={-1} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.cover} alt={b.coverAlt} />
            </Link>
            <div>
              <h2 className="toc__title">
                <Link href={b.href}>{b.title}<br /><em>{b.subtitle}</em></Link>
              </h2>
              <p className="toc__deck">{b.deck}</p>
              <div className="toc__foot">
                <Link href={b.href} className="btn btn--gold">{b.cta}</Link>
                <span className="toc__status">{b.status}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
