import { NextResponse, after } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { FREE_BOOK_SOURCES } from "@/lib/free-book";
import { sendFreeBookEmail } from "@/lib/free-book-email";

export const runtime = "nodejs";

/** New signups per hour from one address that still get the book emailed, so the form can't be used to mail strangers. */
const EMAILS_PER_HOUR = 5;

const Body = z.object({
  email: z.string().trim().email().max(160),
  source: z.string().trim().max(40).optional(),
});

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Buffer.from(digest).toString("hex").slice(0, 24);
}

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }
  const email = parsed.data.email.toLowerCase();
  const source = parsed.data.source ?? "popup";

  // No DB in this environment (e.g. local dev) — accept gracefully so the
  // client still shows its confirmation state.
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: true, stored: false });
  }

  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    const ipHash = ip ? await hashIp(ip) : null;
    const userAgent = req.headers.get("user-agent") ?? null;
    const isNew = !(await prisma.subscriber.findUnique({ where: { email }, select: { id: true } }));
    const sendBook =
      isNew &&
      FREE_BOOK_SOURCES.includes(source) &&
      (!ipHash ||
        (await prisma.subscriber.count({
          where: { ipHash, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
        })) < EMAILS_PER_HOUR);
    // Upsert so a repeat signup is idempotent and re-activates a lapsed one.
    await prisma.subscriber.upsert({
      where: { email },
      create: { email, source, ipHash, userAgent },
      // Asking about a particular book is worth knowing even from someone
      // already on the list, so it replaces their earlier source.
      update: source.startsWith("book-") ? { active: true, source } : { active: true },
    });
    if (sendBook) after(() => sendFreeBookEmail(email));
    return NextResponse.json({ ok: true, stored: true });
  } catch (err) {
    console.error("[subscribe] DB write failed:", err);
    return NextResponse.json(
      { error: "Something went wrong — please try again." },
      { status: 500 },
    );
  }
}
