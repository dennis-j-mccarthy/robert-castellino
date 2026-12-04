"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

// Google Ads tag for the Robert Castellino account (229-109-6027). The id is
// public (it ships in every page's source) so it is a constant here, with
// NEXT_PUBLIC_GOOGLE_ADS_ID as an override. Like the Meta pixel it only loads
// on the live domain so previews and localhost never record conversions.
const FALLBACK_ADS_ID = "AW-18596018273";
export const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || FALLBACK_ADS_ID;
// Conversion action "Book purchase" (Purchase, transaction-specific value, count every).
export const GOOGLE_ADS_PURCHASE_LABEL =
  process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL || "iV_lCL7r5MQdEOHwoqNF";

function onLiveSite(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "robertcastellino.com" || h === "www.robertcastellino.com";
}

type Gtag = (...args: unknown[]) => void;
function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { gtag?: Gtag }).gtag) ?? null;
}

/** Base Google tag. Rendered once in the root layout. */
export function GoogleAdsTag() {
  if (!GOOGLE_ADS_ID) return null;
  return (
    <>
      <Script
        id="gads-src"
        src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
        strategy="afterInteractive"
      />
      <Script id="gads-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config','${GOOGLE_ADS_ID}');`}
      </Script>
    </>
  );
}

/**
 * Fires the "Book purchase" conversion once per Stripe session on the receipt
 * page. The session id is the transaction_id, so Google dedupes a refresh and
 * localStorage stops a second send from this browser.
 */
export function GoogleAdsPurchase({
  value,
  currency,
  transactionId,
}: {
  value: number;
  currency: string;
  transactionId: string;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !onLiveSite()) return;
    sent.current = true;
    const key = `gads:purchase:${transactionId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Storage blocked: rely on transaction_id dedupe in Google Ads.
    }
    let tries = 0;
    const id = window.setInterval(() => {
      const g = gtag();
      if (g || ++tries > 20) {
        window.clearInterval(id);
        g?.("event", "conversion", {
          send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_PURCHASE_LABEL}`,
          value,
          currency: currency.toUpperCase(),
          transaction_id: transactionId,
        });
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [value, currency, transactionId]);
  return null;
}
