import { NextResponse } from "next/server";
import { AI_NOT_CONFIGURED, aiErrorMessage, generateJson, hasAnthropicKey } from "@/lib/creator/ai";
import { brandSystemPrompt, loadBrandContext } from "@/lib/creator/brand-context";
import { creatorGuard, readJson } from "@/lib/creator/guard";
import { absoluteImageUrl, loadLibrary, normalizeSrc } from "@/lib/creator/library";
import { CAPTION_LIMITS, PLATFORM_BRIEF, PLATFORM_LABELS, clamp, isSocialPlatform, type SocialPlatform } from "@/lib/creator/social";
import { studio } from "@/studio.config";

/*
  POST /api/creator/social/assist — AI help on the caption in the Post maker.
  Body: { mode: "write" | "polish" | "shorter" | "warmer", caption?, platform?, pillarId?, imageSrc?, topic? }
  Returns: { caption }

  "write" drafts a caption from the picture, the pillar and the topic when
  the box is empty; the other modes rework what the owner already typed and
  keep their facts. Nothing is saved; the caption box takes the result.
*/
export const runtime = "nodejs";
export const maxDuration = 60;

const MODES = {
  write: "Write the caption for this post from scratch.",
  polish: "Polish this caption: keep every fact and the owner's meaning, fix rhythm and clarity, make the first line earn the stop. Do not add claims.",
  shorter: "Make this caption about half as long. Keep the strongest line and every fact that matters.",
  warmer: "Make this caption warmer and more personal, in the first person, without adding facts or exclamation marks.",
} as const;
type Mode = keyof typeof MODES;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["caption"],
  properties: { caption: { type: "string" } },
};

export async function POST(req: Request) {
  const blocked = await creatorGuard();
  if (blocked) return blocked;
  if (!hasAnthropicKey()) return NextResponse.json({ error: AI_NOT_CONFIGURED }, { status: 503 });
  const body = await readJson<{ mode?: string; caption?: string; platform?: string; pillarId?: string; imageSrc?: string; topic?: string }>(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const caption = String(body.caption ?? "").trim().slice(0, 3000);
  const mode: Mode = body.mode && body.mode in MODES ? (body.mode as Mode) : caption ? "polish" : "write";
  if (mode !== "write" && !caption) return NextResponse.json({ error: "Type a caption first, or press Write it." }, { status: 400 });
  const platform: SocialPlatform = isSocialPlatform(body.platform) ? body.platform : "facebook";
  const ctx = await loadBrandContext({ pillarId: typeof body.pillarId === "string" ? body.pillarId : null, messageId: null });
  const topic = String(body.topic ?? "").trim().slice(0, 600);

  let imageUrl: string | undefined;
  let image: string | null = null;
  const imageSrc = String(body.imageSrc ?? "").trim();
  if (imageSrc) {
    try {
      const lib = await loadLibrary();
      const it = lib.items.find((i) => i.src === normalizeSrc(imageSrc));
      if (it) {
        image = [it.title ?? it.label, it.loc, it.blurb].filter(Boolean).join(" — ");
        imageUrl = absoluteImageUrl(it.src);
      } else if (/^https?:\/\//i.test(imageSrc)) imageUrl = imageSrc;
    } catch { /* no image context */ }
  }

  try {
    const limit = CAPTION_LIMITS[platform];
    const data = await generateJson<{ caption?: string }>({
      system: brandSystemPrompt(ctx, {
        role: `You write ${studio.site.owner}'s social captions for ${PLATFORM_LABELS[platform]}.`,
        includePillars: !!ctx.pillar,
        extra: `PLATFORM:\n${PLATFORM_BRIEF[platform]}\n\nStay under ${limit} characters.`,
      }),
      user: `${MODES[mode]}${ctx.pillar ? `\n\nPILLAR: ${ctx.pillar.name}` : ""}${imageUrl ? `\n\nTHE PICTURE (attached) is on the post${image ? `: ${image}` : ""}. Only describe what is in it.` : ""}${topic ? `\n\nWHAT THIS POST IS ABOUT: ${topic}` : ""}${caption ? `\n\nTHE CAPTION NOW:\n${caption}` : ""}\n\nReturn the caption.`,
      schema: SCHEMA,
      imageUrl,
      maxTokens: 2000,
      effort: "low",
    });
    const out = clamp(String(data.caption ?? "").trim(), limit);
    if (!out) return NextResponse.json({ error: "Nothing came back — try again." }, { status: 502 });
    return NextResponse.json({ caption: out, mode });
  } catch (err) {
    console.error("[creator/social/assist]", err);
    return NextResponse.json({ error: aiErrorMessage(err) }, { status: 502 });
  }
}
