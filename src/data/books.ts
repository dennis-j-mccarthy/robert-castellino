import type { FlipSpread } from "@/app/book/BookFlip";

// The two out-of-print Boulder books. Colorado: Life & Light on the Land has its
// own page (/book) and pricing (src/data/pricing.ts).
//
// Facts come from the books' own copyright and contents pages. Preview pages are
// rendered from Robert's PDFs, which stay out of this repo.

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
  about: string[];
  quote: { text: string; by: string };
  inside: string[];
  /** What Robert did for this book in particular. */
  robert: string[];
  specs: [label: string, value: string][];
  /** Saved on the subscriber, so interest in each book can be counted. */
  source: string;
  spreads: FlipSpread[];
  pageRatio: number;
  previewNote: string;
};

const page = (slug: string, no: number) => ({
  src: `/books/${slug}/p${String(no).padStart(3, "0")}.jpg`,
  no,
});

const HEART_AND_SOUL = "boulder-heart-and-soul";
const YESTERDAY_AND_TODAY = "boulder-yesterday-and-today";

/** Left-hand page of each previewed spread; the right-hand page follows it. */
const spreadsFrom = (slug: string, lefts: number[]): FlipSpread[] =>
  lefts.map((n) => [page(slug, n), page(slug, n + 1)]);

export const BOULDER_BOOKS: BoulderBook[] = [
  {
    slug: HEART_AND_SOUL,
    title: "Boulder: Heart & Soul",
    subtitle: "People & Place",
    cover: "/books/boulder-heart-and-soul/cover.jpg",
    coverAlt: "Cover of Boulder: Heart & Soul, People & Place, by Robert L. Castellino",
    background: "/gift-series/flatirons-chautauqua.jpg",
    description:
      "Boulder: Heart & Soul — People & Place. The story of Boulder, Colorado, written and photographed by Robert Castellino.",
    deck: "The town and the people who make it, written and photographed by Robert Castellino.",
    insideTitle: "A story interwoven with a photo-essay.",
    insideLede: "A photo-essay about Boulder, its people and its natural surroundings, written and photographed by Robert.",
    about: [
      "Boulder began as a miners' supply town on the western frontier. Before that it was open plains below the Rockies, where the Southern Arapaho and Cheyenne wintered. The book tells how it became the city it is, and how its citizens made ecology matter as much as commerce.",
      "Robert sees the heart of Boulder in the people who work for a healthy, well-balanced community, and its soul in the mountain parks, the open spaces and the earth that sustains them.",
    ],
    quote: {
      text: "Join us on a journey through the open spaces and streets in this unique photographic essay of our home—Boulder.",
      by: "From the book's jacket",
    },
    inside: [
      "Imagine This Place: Boulder's Brief History",
      "The Seasons",
      "Heart & Soul: People & Place",
      "Ecology & Commerce",
      "Our Greater Surroundings",
    ],
    robert: [
      "Boulder: Heart & Soul was the first book Robert wrote, photographed and published himself. Its pictures come from his Boulder portfolio, made over several years.",
      "His aerial photograph of the Flatirons was chosen for the geology hall of the Smithsonian's National Museum of Natural History.",
    ],
    specs: [
      ["Foreword", "Josie Heath & Will Toor"],
      ["Format", "Hardcover"],
      ["Printing", "Third printing, 2004"],
      ["ISBN", "1-879914-95-6"],
    ],
    source: "book-heart-and-soul",
    spreads: [
      [null, { src: "/books/boulder-heart-and-soul/cover.jpg", alt: "Cover of Boulder: Heart & Soul" }],
      ...spreadsFrom(HEART_AND_SOUL, [18, 50, 52, 56, 58, 66, 76, 78, 84, 88, 96, 98]),
    ],
    pageRatio: 1.024,
    previewNote: "A 24-page preview of the book.",
  },
  {
    slug: YESTERDAY_AND_TODAY,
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
    about: [
      "Robert searched the archives of the Carnegie Branch Library, the Boulder Daily Camera and the Chautauqua Association for the photographs that recorded early Boulder. Then he set them beside his own, made at or near the same spots.",
      "Between the pictures are the lives behind them: pioneer photographers Joseph “Rocky Mountain Joe” Sturtevant and Ed Tangen, and people who shaped the town, from professor Mary Rippon to Mayor Penfield Tate and Celestial Seasonings' Mo Siegel.",
    ],
    quote: {
      text: "Time travelers, every one. Collected here in a single volume by photographer, writer—and time machine!—Robert Castellino.",
      by: "Clay Evans, Boulder Daily Camera, in the foreword",
    },
    inside: [
      "Boulder City Town Company",
      "Mountain Mining Towns & Switzerland Trail",
      "Downtown & Pearl Street",
      "University of Colorado",
      "Chautauqua Park",
      "Mountain Parks and Open Space",
    ],
    robert: [
      "For this book he was a researcher as much as a photographer. He dug through public and private archives, interviewed people who had shaped Boulder, and wrote their profiles.",
      "The modern photographs are ones he had made around town over the twenty years before it was published.",
    ],
    specs: [
      ["Foreword", "Clay Evans, Boulder Daily Camera"],
      ["Profiles", "Rocky Mountain Joe, Mary Rippon, Vern Walker and others"],
      ["Printing", "First printing, 2005"],
      ["ISBN", "0-9748258-4-0"],
    ],
    source: "book-yesterday-and-today",
    spreads: [
      [
        { src: "/books/boulder-yesterday-and-today/iv.jpg", alt: "Boulder from Sunset Hill, September 2005" },
        { src: "/books/boulder-yesterday-and-today/v.jpg", alt: "Boulder from Sunset Hill, summer 1905" },
      ],
      ...spreadsFrom(YESTERDAY_AND_TODAY, [6, 10, 12, 24, 34, 40, 48, 64, 72, 88, 96, 108, 114, 116]),
    ],
    pageRatio: 1.273,
    previewNote: "A 30-page preview of the book.",
  },
];

export const getBoulderBook = (slug: string) => BOULDER_BOOKS.find((b) => b.slug === slug);
