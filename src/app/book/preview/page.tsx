import type { Metadata } from "next";
import { BookLanding } from "../BookLanding";

// Review copy of /book with the price in the first screen. Not indexed, not
// canonical: it exists so the layout can be looked at live before it replaces /book.
export const metadata: Metadata = {
  title: { absolute: "Preview — Colorado: Life & Light on the Land" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: "/book" },
};

export default async function BookPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  return <BookLanding searchParams={searchParams} pricingFirst />;
}
