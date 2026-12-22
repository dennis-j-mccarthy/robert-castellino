import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookFlip } from "@/app/book/BookFlip";
import { PixelEvent } from "@/components/meta-pixel";
import { BOULDER_BOOKS, getBoulderBook } from "@/data/books";
import { BookInterest } from "./BookInterest";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return BOULDER_BOOKS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = getBoulderBook((await params).slug);
  if (!book) return {};
  const title = `${book.title} — ${book.subtitle} | Robert Castellino`;
  const url = `/books/${book.slug}`;
  return {
    title: { absolute: title },
    description: book.description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description: book.description, images: [{ url: book.cover, alt: book.coverAlt }] },
    twitter: { card: "summary_large_image", title, description: book.description, images: [book.cover] },
  };
}

export default async function BoulderBookPage({ params }: Props) {
  const book = getBoulderBook((await params).slug);
  if (!book) notFound();
  const [lead, rest] = book.title.split(": ");
  const others = [
    { href: "/book", title: "Colorado: Life & Light on the Land", cover: "/gift-series/book-cover-hi.jpg" },
    ...BOULDER_BOOKS.filter((b) => b.slug !== book.slug).map((b) => ({ href: `/books/${b.slug}`, title: b.title, cover: b.cover })),
  ];
  const ld = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: `${book.title} — ${book.subtitle}`,
    author: { "@type": "Person", name: "Robert Castellino" },
    inLanguage: "en",
    isbn: book.specs.find(([k]) => k === "ISBN")?.[1],
    image: `https://robertcastellino.com${book.cover}`,
    url: `https://robertcastellino.com/books/${book.slug}`,
  };

  return (
    <section className="route route--book">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <PixelEvent event="ViewContent" params={{ content_name: book.title, content_type: "product" }} />
      <div className="book book--landing book--boulder">
        <div className="book__bg" aria-hidden="true" style={{ backgroundImage: `url('${book.background}')` }} />
        <div className="book__scrim" aria-hidden="true" />
        <div className="book__art">
          <div className="book__halo" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={book.cover} alt={book.coverAlt} className="book__cover" />
          <BookFlip
            spreads={book.spreads}
            pageRatio={book.pageRatio}
            note={book.previewNote}
            orderLabel="Ask for a copy"
            focusSelector=".offer-card input"
          />
        </div>
        <div className="book__copy">
          <span className="page-head__index">A book by Robert Castellino</span>
          <h1 className="book__title"><em>{lead}</em><br />{rest}.</h1>
          <p className="book__deck">{book.subtitle}. {book.deck}</p>
          <BookInterest title={book.title} source={book.source} />
          <dl className="book__specs">
            {book.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </div>

      <section className="bookfacts">
        <span className="kicker kicker--gold">— About the book</span>
        <h2 className="bob__title">{book.insideTitle}</h2>
        <p className="bob__lede">{book.insideLede}</p>
        <div className="bookfacts__about">
          <div>{book.about.map((t) => <p key={t} className="bob__p">{t}</p>)}</div>
          <blockquote className="bookfacts__quote">
            <p>&ldquo;{book.quote.text}&rdquo;</p>
            <cite>{book.quote.by}</cite>
          </blockquote>
        </div>
        <h3 className="toc__status">Chapters</h3>
        <ul className="bookfacts__list">{book.inside.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <section className="bob bob--face">
        <div className="bob__media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/books/robert-castellino.jpg" alt="Robert Castellino with his camera" loading="lazy" />
        </div>
        <div className="bob__copy">
          <span className="kicker kicker--gold">— About Robert</span>
          <h2 className="bob__title">Robert <em>Castellino.</em></h2>
          <p className="bob__lede">
            Robert has photographed Boulder, Colorado and the West since 1985. A workshop in 1991 with{" "}
            <em>National Geographic</em> photographer Sam Abell changed the way he sees.
          </p>
          {book.robert.map((t) => <p key={t} className="bob__p">{t}</p>)}
          <Link href="/about" className="btn btn--ghost">More about Robert</Link>
        </div>
      </section>

      <section className="morebooks">
        <div className="morebooks__head">
          <span className="kicker kicker--gold">— Also by Robert</span>
          <Link href="/books">All three books</Link>
        </div>
        {others.map((b) => (
          <Link key={b.href} href={b.href} className="morebooks__card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.cover} alt="" />
            <span>{b.title}</span>
          </Link>
        ))}
      </section>
    </section>
  );
}
