"use client";

import { useState } from "react";
import OnePager from "@/components/creator/OnePager";
import Notice, { type NoticeState } from "@/components/creator/Notice";
import { api, copyText, errText } from "@/lib/creator/client";
import type { OnePagerData } from "@/lib/creator/one-pager-types";
import type { WizardState } from "@/lib/creator/wizard-types";

/*
  The one-pager tab: edit any line in place, save as PDF (the browser's
  print, letter size), download a PNG, and make a read-only share link.
*/
export default function OnePagerClient({ initial, shareToken, sharePath, db }: { initial: OnePagerData; shareToken: string | null; sharePath: string; db: boolean }) {
  const [token, setToken] = useState(shareToken);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});

  async function onEdit(key: string, value: string) {
    const next = { ...edits, [key]: value };
    setEdits(next);
    try {
      const w = await api<WizardState>("/api/creator/wizard");
      await api("/api/creator/wizard", { method: "PUT", json: { answers: { onePager: { ...(w.answers.onePager ?? {}), [key]: value } } } });
      setNotice({ kind: "ok", text: "Saved." });
    } catch (e) {
      setNotice({ kind: "err", text: errText(e) });
    }
  }

  async function share() {
    try {
      const w = await api<WizardState>("/api/creator/wizard", { method: "PUT", json: { shareToken: "new" } });
      setToken(w.shareToken);
      const url = `${window.location.origin}${sharePath}/${w.shareToken}`;
      setNotice({ kind: "ok", text: (await copyText(url)) ? `Link copied: ${url}` : url });
    } catch (e) {
      setNotice({ kind: "err", text: errText(e) });
    }
  }

  const url = token ? `${sharePath}/${token}` : null;
  return (
    <div className="opc">
      <div className="ui-row" style={{ margin: "10px 0 14px" }}>
        <button type="button" className="btn" onClick={() => window.print()}>Save as PDF</button>
        <a className="btn" href="/api/creator/one-pager/png" download="one-pager.png">Download PNG</a>
        {url ? (
          <>
            <a className="btn btn--ghost" href={url} target="_blank" rel="noreferrer">Open share link ↗</a>
            <button type="button" className="tl-quiet" disabled={!db} onClick={() => void share()}>New link (old one stops working)</button>
          </>
        ) : (
          <button type="button" className="btn" disabled={!db} onClick={() => void share()}>Make a share link</button>
        )}
      </div>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <OnePager d={initial} onEdit={db ? (k, v) => void onEdit(k, v) : undefined} />
    </div>
  );
}
