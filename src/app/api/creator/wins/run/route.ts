import { NextResponse } from "next/server";
import { creatorDbGuard, errorResponse } from "@/lib/creator/guard";
import { runWins } from "@/lib/creator/wins";

// POST /api/creator/wins/run → WinsResult. "Send what's new now" on the Plan page.
// The daily send is part of /api/creator/outreach/run.
export const runtime = "nodejs";

export async function POST() {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  try {
    return NextResponse.json(await runWins());
  } catch (e) {
    return errorResponse(e, "Could not check for news.");
  }
}
