"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

export type FlipPage = {
  src: string;
  /** Printed page number. Leave out for unnumbered pages, and give those an alt. */
  no?: number;
  alt?: string;
};
/** The left side is null when the book is closed and only its cover shows. */
export type FlipSpread = [FlipPage | null, FlipPage];

// A look inside the real book: 15 two-page spreads rendered from the print PDF
// (resources/colorado-life-and-light-book.pdf, kept local) into
// public/book-preview. A preview only — about a quarter of the book.
const COLORADO_SPREADS: FlipSpread[] = (
  [
    [7, 8], [9, 10], [11, 12], [23, 24], [29, 30], [37, 38], [43, 44], [53, 54],
    [63, 64], [73, 74], [79, 80], [87, 88], [97, 98], [111, 112], [113, 114],
  ] as [number, number][]
).map(([l, r]) => [coloradoPage(l), coloradoPage(r)]);

function coloradoPage(n: number): FlipPage {
  return { src: `/book-preview/p${String(n).padStart(3, "0")}.jpg`, no: n };
}

function Face({ page, decorative }: { page: FlipPage; decorative?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={page.src} alt={decorative ? "" : page.alt ?? `Page ${page.no}`} />;
}

const TURN_MS = 700;

export function BookFlip({
  spreads = COLORADO_SPREADS,
  pageRatio = 1,
  note = "A 30-page preview of the book.",
  orderLabel = "Order a signed copy",
  focusSelector = ".offer-card__cta",
}: {
  spreads?: FlipSpread[];
  /** Page width ÷ height. */
  pageRatio?: number;
  note?: string;
  orderLabel?: string;
  /** What gets focus in the offer card when the reader is done looking. */
  focusSelector?: string;
}) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [turning, setTurning] = useState<null | "next" | "prev">(null);

  const go = useCallback(
    (dir: "next" | "prev") => {
      if (turning) return;
      const to = dir === "next" ? i + 1 : i - 1;
      if (to < 0 || to >= spreads.length) return;
      setTurning(dir);
      window.setTimeout(() => {
        setI(to);
        setTurning(null);
      }, TURN_MS);
    },
    [i, turning, spreads],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") go("next");
      if (e.key === "ArrowLeft") go("prev");
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, go]);

  // Warm the cache for the neighbouring spreads so a turn never shows a blank page.
  useEffect(() => {
    if (!open) return;
    for (const s of [spreads[i + 1], spreads[i - 1]]) {
      if (s) s.forEach((p) => { if (p) new Image().src = p.src; });
    }
  }, [open, i, spreads]);

  const [l, r] = spreads[i];
  const next = spreads[i + 1];
  const prev = spreads[i - 1];
  // What sits underneath the turning leaf.
  const leftUnder = turning === "prev" && prev ? prev[0] : l;
  const rightUnder = turning === "next" && next ? next[1] : r;

  // A cover on its own sits in the middle, and slides over as the book opens.
  const closed = turning ? turning === "prev" && !prev?.[0] : !l;

  function close() {
    setOpen(false);
  }

  function order() {
    setOpen(false);
    document.querySelector<HTMLElement>(focusSelector)?.focus({ preventScroll: true });
    document.querySelector(".offer-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <>
      <button type="button" className="flip-open" onClick={() => { setI(0); setOpen(true); }}>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          <circle cx="6.8" cy="6.8" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10.2 10.2L14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        Look inside the book
      </button>

      {open && createPortal(
        <div className="flip" role="dialog" aria-modal="true" aria-label="Look inside the book" onClick={close}>
          <div className="flip__stage" style={{ "--page-ratio": pageRatio } as CSSProperties} onClick={(e) => e.stopPropagation()}>
            <div className={`flip__spread${closed ? " flip__spread--closed" : ""}`}>
              {leftUnder ? (
                <div className="flip__page flip__page--left"><Face page={leftUnder} /></div>
              ) : <div />}
              <div className="flip__page flip__page--right"><Face page={rightUnder} /></div>

              {turning === "next" && next && (
                <div className="flip__leaf flip__leaf--next" style={{ animationDuration: `${TURN_MS}ms` }}>
                  <div className="flip__face flip__face--front"><Face page={r} decorative /></div>
                  <div className="flip__face flip__face--back">{next[0] && <Face page={next[0]} decorative />}</div>
                </div>
              )}
              {turning === "prev" && prev && (
                <div className="flip__leaf flip__leaf--prev" style={{ animationDuration: `${TURN_MS}ms` }}>
                  <div className="flip__face flip__face--front">{l && <Face page={l} decorative />}</div>
                  <div className="flip__face flip__face--back"><Face page={prev[1]} decorative /></div>
                </div>
              )}
            </div>

            <div className="flip__controls">
              <button type="button" onClick={() => go("prev")} disabled={i === 0 || !!turning} aria-label="Previous spread">←</button>
              <span>{!l ? "Cover · " : l.no && r.no ? `Pages ${l.no}–${r.no} · ` : ""}{i + 1} of {spreads.length}</span>
              <button type="button" onClick={() => go("next")} disabled={i === spreads.length - 1 || !!turning} aria-label="Next spread">→</button>
            </div>
            <div className="flip__foot">
              <span>{note}</span>
              <button type="button" className="flip__order" onClick={order}>{orderLabel}</button>
            </div>
            <button type="button" className="flip__close" onClick={close} aria-label="Close">×</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
