import type { Metadata } from "next";
import SayPage from "@/components/creator/SayPage";

// One customer's testimonial ask (the token stops their reminders once they reply).
export const metadata: Metadata = { title: "Share how it went", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default SayPage;
