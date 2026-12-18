import type { Metadata } from "next";
import { getAllCollections } from "@/lib/data-source";
import GalleryClient, { type CollectionData } from "./GalleryClient";

// Each page names itself as canonical (the root layout no longer points every page at "/").
export const metadata: Metadata = { alternates: { canonical: "/gallery" } };


export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  // Published collections from the database (cached, src/lib/public-cache.ts),
  // or the static ones when it has none or is unavailable.
  const collections: CollectionData[] = (await getAllCollections()).map((c) => ({
    slug: c.slug,
    label: c.label,
    intro: c.intro,
    photos: c.photos.map((p) => ({ img: p.img, title: p.title, loc: p.loc, blurb: p.blurb })),
  }));

  return <GalleryClient collections={collections} />;
}
