"use client";

import { useState } from "react";
import { trackPixel } from "@/components/meta-pixel";

/** The book is out of print, so the page collects interest instead of an order. */
export function BookInterest({ title, source }: { title: string; source: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setErr(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      trackPixel("Lead", { content_name: title });
      setStatus("done");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  return (
    <div className="offer-card">
      <span className="offer-card__tag">Currently out of print</span>
      {status === "done" ? (
        <p className="offer-card__lede" role="status">Thank you. You&apos;ll hear from the studio if {title} becomes available again.</p>
      ) : (
        <>
          <p className="offer-card__lede">Would you like a copy? Leave your email and we&apos;ll write if it becomes available again.</p>
          <form className="interest" onSubmit={submit}>
            <input
              type="email"
              required
              autoComplete="email"
              className="submodal__input"
              placeholder="you@email.com"
              aria-label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn btn--gold btn--lg" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Tell me when it's available"}
            </button>
          </form>
          <p className="offer-card__note">You&apos;ll also get Robert&apos;s occasional studio letter.</p>
          {err && <p className="modal__error" role="alert">{err}</p>}
        </>
      )}
    </div>
  );
}
