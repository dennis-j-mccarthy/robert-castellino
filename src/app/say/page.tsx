import type { Metadata } from "next";
import SayPage from "@/components/creator/SayPage";

// The public testimonial form (creator studio → Testimonials). The page lives in the shared studio.
export const metadata: Metadata = { title: "Share how it went", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default SayPage;
