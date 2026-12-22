import { redirect } from "next/navigation";

// Only the ad pages live under /prints; the full set of prints is the gallery.
export default function PrintsIndex() {
  redirect("/gallery");
}
