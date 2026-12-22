import type { FlipSpread } from "@/app/book/BookFlip";

// The two out-of-print Boulder books. Colorado: Life & Light on the Land has its
// own page (/book) and pricing (src/data/pricing.ts).
//
// Only state what the books or Robert have confirmed: no page counts, dates,
// prices or ISBNs until they are checked against the books themselves.

export type BoulderBook = {
  slug: string;
  title: string;
  subtitle: string;
  cover: string;
  coverAlt: string;
  background: string;
  description: string;
  deck: string;
  insideTitle: string;
  insideLede: string;
  inside: string[];
  /** Saved on the subscriber, so interest in each book can be counted. */
  source: string;
  /** Empty until preview pages exist; the "Look inside" button hides itself. */
  spreads: FlipSpread[];
  pageRatio: number;
  previewNote: string;
};

const yt = (name: string) => `/books/boulder-yesterday-and-today/${name}.jpg`;

export const BOULDER_BOOKS: BoulderBook[] = [
  {
    slug: "boulder-heart-and-soul",
    title: "Boulder: Heart & Soul",
    subtitle: "People & Place",
    cover: "/books/boulder-heart-and-soul/cover.jpg",
    coverAlt: "Cover of Boulder: Heart & Soul, People & Place, by Robert L. Castellino",
    background: "/gift-series/flatirons-chautauqua.jpg",
    description:
      "Boulder: Heart & Soul — People & Place. The story of Boulder, Colorado, written and photographed by Robert Castellino.",
    deck: "The town and the people who make it, written and photographed by Robert Castellino.",
    insideTitle: "People and place.",
    insideLede: "A portrait of Boulder in words and pictures, from the Flatirons to the people who live beneath them.",
    inside: [],
    source: "book-heart-and-soul",
    spreads: [],
    pageRatio: 1,
    previewNote: "",
  },
  {
    slug: "boulder-yesterday-and-today",
    title: "Boulder: Yesterday & Today",
    subtitle: "A Photographic Retrospective",
    cover: "/books/boulder-yesterday-and-today/cover.jpg",
    coverAlt: "Cover of Boulder: Yesterday & Today, A Photographic Retrospective, by Robert Castellino",
    background: "/gift-series/boulder-yt/sunset-hill-2005.jpg",
    description:
      "Boulder: Yesterday & Today — A Photographic Retrospective. Archival photographs of Boulder, Colorado beside Robert Castellino's own.",
    deck: "Archival photographs of early Boulder beside Robert Castellino's own. The town fills in; the Flatirons don't change.",
    insideTitle: "A town, then and now.",
    insideLede: "The book follows Boulder from its founding in 1859 through the places that still define it.",
    inside: [
      "Boulder City Town Company",
      "Downtown & Pearl Street",
      "University of Colorado",
      "Mountain mining towns & the Switzerland Trail",
      "Chautauqua Park",
      "Mountain Parks & Open Space",
    ],
    source: "book-yesterday-and-today",
    spreads: [
      [
        { src: yt("sunset-hill-1905"), caption: "Boulder from Sunset Hill, summer 1905. Carnegie Branch Library for Local History, Boulder Historical Society Collection" },
        { src: yt("sunset-hill-2005"), caption: "The same view, 2005. Robert Castellino" },
      ],
      [
        { src: yt("pearl-street-1890"), caption: "Pearl Street, circa 1890. Joseph B. Sturtevant, “Rocky Mountain Joe.” Carnegie Branch Library for Local History" },
        { src: yt("pearl-star-flagstaff-2003"), caption: "Pearl Street, December 2003. Robert Castellino" },
      ],
      [
        { src: yt("flagstaff-star-1980s"), caption: "The star on Flagstaff, circa 1980s. Vern Walker, Marsha Walker Collection" },
        { src: yt("pearl-holiday-lights-2004"), caption: "Snow and holiday lights, Pearl Street, 2004. Robert Castellino" },
      ],
      [
        { src: yt("beautiful-boulder-postcard"), caption: "“Beautiful Boulder, Colo.” Vintage hand-colored view, Pine & Coulson" },
        { src: yt("pearl-street-fountain"), caption: "Pearl Street fountain at dusk. Robert Castellino" },
      ],
    ],
    pageRatio: 1.2,
    previewNote: "Eight photographs from the book.",
  },
];

export const getBoulderBook = (slug: string) => BOULDER_BOOKS.find((b) => b.slug === slug);
