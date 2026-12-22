import { SELECTED_PLATES, collectionPrefix, makeNo, type Plate } from "@/data/plates";
import type { LandingSections } from "@/lib/creator/landing";
import { getAllCollections } from "@/lib/data-source";

/*
  Print pages for ads, at /prints/<slug>. One page shows a chosen set of
  gallery prints, first one large, and the set can be swapped at any time in
  the studio (Ads → Print pages). An ad can also pick the opening print from
  its own link: /prints/<slug>?art=maroon-bells.

  They are stored as LandingPage rows whose `sections` also carry `prints`,
  the image paths in order. Titles, places and prices are always read from
  the gallery, so a page can only show prints that are really for sale.
*/
export type PrintPageSections = LandingSections & { prints: string[] };

export type GalleryPrint = Plate & {
  /** The ?art= value: the image's file name without its extension. */
  key: string;
  /** Collection label, for grouping in the studio. */
  group: string;
};

export const PRINT_PAGE_DEFAULTS = {
  eyebrow: "Signed prints from the studio",
  h1: "Photographs by Robert Castellino, printed for your wall",
  intro: "Choose a photograph and a size, from 10 × 8 to 48 × 40 inches. Robert signs every print, and it ships from Boulder.",
};

export function isPrintPage(sections: unknown): sections is PrintPageSections {
  return !!sections && typeof sections === "object" && Array.isArray((sections as { prints?: unknown }).prints);
}

export function artKey(img: string): string {
  return decodeURIComponent(img.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "").toLowerCase();
}

/** Every print for sale in the gallery, once each, numbered as the gallery numbers it. */
export async function getGalleryPrints(): Promise<GalleryPrint[]> {
  const all: GalleryPrint[] = SELECTED_PLATES.map((p) => ({ ...p, key: artKey(p.img), group: "Selected plates" }));
  for (const c of await getAllCollections()) {
    const prefix = collectionPrefix(c.slug);
    c.photos.forEach((p, i) => all.push({ no: makeNo(prefix, i), title: p.title, loc: p.loc, img: p.img, blurb: p.blurb, key: artKey(p.img), group: c.label }));
  }
  const seen = new Set<string>();
  return all.filter((p) => !seen.has(p.img) && seen.add(p.img));
}

/**
 * The prints a visitor sees, in order. `art` (from the ad's link) opens the
 * page with that print, even one that is not in the page's own set.
 */
export function choosePrints(gallery: GalleryPrint[], imgs: string[], art?: string): GalleryPrint[] {
  const chosen = imgs.map((img) => gallery.find((p) => p.img === img)).filter((p): p is GalleryPrint => !!p);
  const key = art?.trim().toLowerCase();
  const lead = key ? (chosen.find((p) => p.key === key) ?? gallery.find((p) => p.key === key)) : undefined;
  return lead ? [lead, ...chosen.filter((p) => p !== lead)] : chosen;
}
