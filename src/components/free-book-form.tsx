"use client";

import { useState, type RefObject } from "react";
import { FREE_BOOK } from "@/lib/free-book";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email form for the free book. Once signed up, it is replaced by the download. */
export function FreeBookForm({
  source,
  inputRef,
  onDone,
}: {
  source: "popup" | "free-book";
  inputRef?: RefObject<HTMLInputElement | null>;
  onDone?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setErr("Please enter a valid email address.");
      return;
    }
    setStatus("sending");
    setErr("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: value, source }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Something went wrong. Please try again.");
      }
      setStatus("done");
      onDone?.();
    } catch (e) {
      setStatus("idle");
      setErr(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div className="freebook__ready" role="status">
        <p>Thank you. Your book is ready.</p>
        <a className="btn btn--gold" href={FREE_BOOK.pdf} target="_blank" rel="noopener">
          Open the book
        </a>
        <p className="freebook__note">PDF, 7 MB. If you&apos;re new to the list, we&apos;ll email you the link too.</p>
      </div>
    );
  }

  return (
    <>
      <form className="submodal__form" onSubmit={submit} noValidate>
        <input
          ref={inputRef}
          type="email"
          inputMode="email"
          autoComplete="email"
          className="submodal__input"
          placeholder="you@email.com"
          aria-label="Email address"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErr("");
          }}
        />
        <button type="submit" className="btn btn--gold" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send me the free book"}
        </button>
      </form>
      {err && <p className="submodal__err" role="alert">{err}</p>}
      <p className="freebook__note">You&apos;ll also get Robert&apos;s occasional studio letter.</p>
    </>
  );
}
