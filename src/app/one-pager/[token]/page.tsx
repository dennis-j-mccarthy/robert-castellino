import type { Metadata } from "next";
import OnePagerShare from "@/components/creator/OnePagerShare";

// The read-only business identity one-pager behind a share link (creator studio → One-pager).
export const metadata: Metadata = { title: "Business identity", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default OnePagerShare;
