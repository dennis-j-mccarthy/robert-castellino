"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FreeBookForm } from "@/components/free-book-form";
import { FREE_BOOK } from "@/lib/free-book";

// Reusable email-capture modal.
//   - auto-arms on public pages: opens after a timer OR on desktop exit-intent,
//     whichever comes first, once per browser session.
//   - never auto-opens for a visitor who dismissed or subscribed within the
//     suppress window; that choice persists in localStorage across reloads.
//   - also opens on demand when anything dispatches `rc-open-subscribe`
//     (e.g. the "Get the letter" CTA on /musings).

const TIMER_MS = 20_000;
const SESSION_KEY = "rc_sub_shown"; // once per tab session (auto-open only)
const SUPPRESS_KEY = "rc_sub_v1"; // { state: "dismissed" | "subscribed", ts }
const SUPPRESS_DAYS = { dismissed: 14, subscribed: 365 } as const;
const OPEN_EVENT = "rc-open-subscribe";

function isSuppressed(): boolean {
  try {
    const raw = localStorage.getItem(SUPPRESS_KEY);
    if (!raw) return false;
    const { state, ts } = JSON.parse(raw) as { state: keyof typeof SUPPRESS_DAYS; ts: number };
    const days = SUPPRESS_DAYS[state] ?? 14;
    return Date.now() - ts < days * 86_400_000;
  } catch {
    return false;
  }
}

function remember(state: keyof typeof SUPPRESS_DAYS) {
  try {
    localStorage.setItem(SUPPRESS_KEY, JSON.stringify({ state, ts: Date.now() }));
  } catch {
    /* private mode — fine */
  }
}

export function SubscribeModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isAdmin = pathname?.startsWith("/admin") ?? false;
  // The /book landing page is the ad destination — no list-capture popup there.
  const isBook = pathname?.startsWith("/book") ?? false;
  // /free-book already has the same form on the page.
  const isFreeBook = pathname === "/free-book";

  const openModal = useCallback((auto: boolean) => {
    if (auto) {
      try {
        if (sessionStorage.getItem(SESSION_KEY)) return;
      } catch {
        /* ignore */
      }
    }
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(true);
  }, []);

  // On-demand open (CTA) — always allowed, even if suppressed.
  useEffect(() => {
    const onEvent = () => openModal(false);
    window.addEventListener(OPEN_EVENT, onEvent);
    return () => window.removeEventListener(OPEN_EVENT, onEvent);
  }, [openModal]);

  // Auto-arm: timer + desktop exit-intent, unless suppressed or on /admin.
  useEffect(() => {
    if (isAdmin || isBook || isFreeBook) return;
    let armed = true;
    try {
      if (sessionStorage.getItem(SESSION_KEY)) armed = false;
    } catch {
      /* ignore */
    }
    if (!armed || isSuppressed()) return;

    const timer = window.setTimeout(() => openModal(true), TIMER_MS);
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) openModal(true);
    };
    document.addEventListener("mouseout", onLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseout", onLeave);
    };
  }, [isAdmin, isBook, isFreeBook, openModal]);

  // Focus the field + wire Esc when open.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, joined]);

  function dismiss() {
    if (!joined) remember("dismissed");
    setOpen(false);
  }

  if (isAdmin || !open) return null;

  return (
    <div className="submodal" role="presentation" onMouseDown={dismiss}>
      <div
        className="submodal__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submodal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button type="button" className="submodal__close" aria-label="Close" onClick={dismiss}>
          <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>

        <div className="submodal__book">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={FREE_BOOK.cover} alt="" width={900} height={1200} />
          <div>
            <span className="kicker kicker--gold">Free book</span>
            <h3 className="display" id="submodal-title">{FREE_BOOK.title}</h3>
          </div>
        </div>
        <p className="submodal__lede">Robert&apos;s own stories of the mornings, the weather and the luck behind them.</p>
        <FreeBookForm
          source="popup"
          inputRef={inputRef}
          onDone={() => {
            remember("subscribed");
            setJoined(true);
          }}
        />
        <button type="button" className="submodal__skip" onClick={dismiss}>
          {joined ? "Close" : "No thanks"}
        </button>
      </div>
    </div>
  );
}
