import { notFound } from "next/navigation";
import OnePager from "@/components/creator/OnePager";
import { loadOnePager } from "@/lib/creator/one-pager";
import { wizardByShareToken } from "@/lib/creator/wizard-store";

/*
  The read-only one-pager behind a share link. A site mounts it with a
  one-line route (src/app/one-pager/[token]/page.tsx re-exports this).
  An unknown or replaced token is a 404.
*/
export default async function OnePagerShare({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await wizardByShareToken(token))) notFound();
  const d = await loadOnePager();
  return (
    <main style={{ background: "#f2f3f5", minHeight: "100vh", padding: "32px 12px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <OnePager d={d} />
      <a href={`/api/creator/one-pager/png?token=${encodeURIComponent(token)}`} download="one-pager.png" style={{ fontSize: 13, color: "#45505f" }}>Download as PNG</a>
    </main>
  );
}
