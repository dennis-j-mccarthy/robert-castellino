import type { Metadata } from "next";
import { FreeBookForm } from "@/components/free-book-form";
import { FREE_BOOK } from "@/lib/free-book";

const description =
  "A free 33-page PDF book by Boulder photographer Robert Castellino: thirteen favorite photographs, from Maroon Bells to Maui, and the story behind each one.";

export const metadata: Metadata = {
  title: "Free Book: Thirteen Favorite Photographs",
  description,
  alternates: { canonical: "/free-book" },
  openGraph: {
    title: `Free book: ${FREE_BOOK.title}`,
    description,
    url: "/free-book",
    images: [{ url: FREE_BOOK.cover, alt: `Cover of ${FREE_BOOK.title}` }],
  },
};

const PAGES = [
  { img: "/free-book/maroon-bells.jpg", alt: "Page: Autumn Reflection, Maroon Bells" },
  { img: "/free-book/mesa-arch.jpg", alt: "Page: Mesa Arch Sunrise, Canyonlands" },
  { img: "/free-book/tetons.jpg", alt: "Page: Adrift in a Teton Reflection" },
];

export default function FreeBookPage() {
  return (
    <section className="route freebook">
      <div className="freebook__top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="freebook__cover" src={FREE_BOOK.cover} alt={`Cover of ${FREE_BOOK.title}`} width={900} height={1200} />
        <div>
          <div className="freebook__by">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FREE_BOOK.portrait} alt="Robert Castellino" width={1100} height={882} />
            <span className="kicker kicker--gold">A free book from Robert Castellino</span>
          </div>
          <h1 className="display">{FREE_BOOK.title}</h1>
          <p className="freebook__lede">
            The hour on a rock at Maroon Lake. The race to Glacier Point. The bullfrog at Marshall Wetlands.
            Thirteen photographs, and what was happening on the other side of the camera.
          </p>
          <FreeBookForm source="free-book" />
        </div>
      </div>
      <figure className="freebook__bob">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FREE_BOOK.portrait} alt="Robert Castellino with his camera beside a mountain creek" width={1100} height={882} loading="lazy" />
        <figcaption>
          <blockquote>
            &ldquo;It inspires me to rise early and stay late. Every day is an adventure, as a photographer, no matter the subject.&rdquo;
          </blockquote>
          <span className="kicker">Robert Castellino, from the book</span>
        </figcaption>
      </figure>
      <div className="freebook__pages">
        {PAGES.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.img} src={p.img} alt={p.alt} width={900} height={1200} loading="lazy" />
        ))}
      </div>
    </section>
  );
}
