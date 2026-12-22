"use client";

import { useState } from "react";
import { PrintModal } from "@/components/print-modal";
import { PageHero } from "@/components/page-hero";
import { SELECTED_PLATES, collectionPrefix, makeNo, type Plate } from "@/data/plates";

export type CollectionData = {
  slug: string;
  label: string;
  intro: string;
  photos: { img: string; title: string; loc: string; blurb: string }[];
};

export default function GalleryClient({ collections }: { collections: CollectionData[] }) {
  const [filter, setFilter] = useState("all");
  const [openPlate, setOpenPlate] = useState<Plate | null>(null);

  const showArchive = filter === "all" || filter === "archive";

  const COLLECTION_FILTERS = [
    { key: "all",     label: "All Collections" },
    { key: "archive", label: "Selected Plates" },
    ...collections.map((c) => ({ key: c.slug, label: c.label })),
  ];

  return (
    <section className="route route--work">
      <PageHero
        img="/assets/mt-yale.jpg"
        alt="Mount Yale at last light"
        index="— Catching light for fifty years"
        title={<>The <em>Gallery.</em></>}
        sub={
          <>
            A gallery of nature photography — mountains, streams, light, land,
            sky — spanning half a century behind the lens.
          </>
        }
      />
      <header className="page-head page-head--compact">
        <div className="filters" role="tablist">
          {COLLECTION_FILTERS.map((f) => (
            <button
              key={f.key}
              className={`filter ${filter === f.key ? "is-active" : ""}`}
              onClick={() => setFilter(f.key)}
              type="button"
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      {showArchive && (
        <section className="collection">
          <header className="collection__head">
            <span className="collection__eyebrow">— Selected plates</span>
            <h2 className="collection__title">Selected Plates</h2>
            <p className="collection__intro">
              The seven plates Robert returns to most often — the spine of the working gallery.
            </p>
          </header>
          <div className="gallery">
            {SELECTED_PLATES.map((p) => (
              <PlateFigure key={p.no} plate={p} onOpen={setOpenPlate} />
            ))}
          </div>
        </section>
      )}

      {collections.map((collection) => {
        if (filter !== "all" && filter !== collection.slug) return null;
        const prefix = collectionPrefix(collection.slug);
        return (
          <section key={collection.slug} className="collection">
            <header className="collection__head">
              <span className="collection__eyebrow">— Collection</span>
              <h2 className="collection__title">{collection.label}</h2>
              <p className="collection__intro">{collection.intro}</p>
            </header>
            <div className="gallery">
              {collection.photos.map((photo, i) => {
                const plate: Plate = {
                  no: makeNo(prefix, i),
                  title: photo.title,
                  loc: photo.loc,
                  img: photo.img,
                  blurb: photo.blurb,
                };
                return (
                  <PlateFigure key={photo.img} plate={plate} onOpen={setOpenPlate} />
                );
              })}
            </div>
          </section>
        );
      })}

      <PrintModal
        open={openPlate !== null}
        onClose={() => setOpenPlate(null)}
        image={openPlate}
      />

      <div className="gallery-bar" role="note">
        <span className="gallery-bar__dot" aria-hidden="true" />
        <span className="gallery-bar__text">
          All images available for printing — from <strong>10×8</strong> to
          dramatic poster size. <em>Click an image for details.</em>
        </span>
      </div>
    </section>
  );
}

function PlateFigure({ plate, onOpen }: { plate: Plate; onOpen: (p: Plate) => void }) {
  return (
    <figure className="g">
      <button
        type="button"
        className="g__media"
        onClick={() => onOpen(plate)}
        aria-label={`View print options for ${plate.title}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={plate.img} alt={plate.title} loading="lazy" />
        <span className="g__hint">
          <span>View print</span>
          <svg viewBox="0 0 14 14" width="11" height="11" aria-hidden="true">
            <path d="M2 7h10M7 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </span>
      </button>
      <div className="g__caption">
        <div className="g__caption-head">
          <span className="g__no">{plate.no}</span>
          <span className="g__loc">{plate.loc}</span>
        </div>
        <h3 className="g__title">{plate.title}</h3>
        <p className="g__blurb">{plate.blurb}</p>
      </div>
    </figure>
  );
}
