import { adapters } from "@/studio.adapters";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { fmtDay, fmtTime, getPlanSettings } from "@/lib/creator/plan";
import type { Win, WinKind } from "@/lib/creator/studio-adapters";
import { listPublishedPosts } from "@/lib/studio-meta/graph";
import { getConnection, isConnected } from "@/lib/studio-meta/store";
import { studio } from "@/studio.config";

/*
  The good-news email. SERVER ONLY. Run daily by the outreach cron.

  Gathers what worked since the last one (posts that went live, new pages,
  leads, sales) and emails it to the Plan's notifyEmail. A day with no news
  sends nothing.

  What has been reported is kept in the CreatorPlan row "wins", and that only
  moves once the email is accepted. A source that can't be read, or an email
  that bounces off the provider, is picked up again on the next run.
*/

const STATE_ID = "wins";
const DAY = 86400000;
const PER_KIND = 20;

interface WinsState {
  /** source → ISO time already reported up to */
  through: Record<string, string>;
  /** Pages already live. They carry no publish date, so new = not in this list. */
  livePages: string[] | null;
  /** Page posts already seen, by id: a scheduled post's date can predate the moment it went live. */
  seenPosts: string[] | null;
}

export interface WinsResult {
  emailed: boolean;
  wins: number;
  to: string | null;
  reason?: string;
  /** Sources that could not be read this time */
  unread: string[];
}

const KINDS: Array<[WinKind, string, string]> = [
  ["sale", "sale", "sales"],
  ["lead", "new lead", "new leads"],
  ["post", "post live", "posts live"],
  ["page", "page published", "pages published"],
  ["testimonial", "testimonial", "testimonials"],
];

async function getState(): Promise<WinsState> {
  const row = await prisma.creatorPlan.findUnique({ where: { id: STATE_ID } });
  const s = (row?.settings ?? {}) as Partial<WinsState>;
  return { through: s.through ?? {}, livePages: s.livePages ?? null, seenPosts: s.seenPosts ?? null };
}

/** Older unseen posts only surface when a newer one is deleted; they aren't news. */
const POST_MAX_AGE = 45 * DAY;

async function facebookPosts(seen: string[] | null, now: Date): Promise<{ wins: Win[]; seen: string[] }> {
  const conn = await getConnection();
  if (!isConnected(conn)) return { wins: [], seen: seen ?? [] };
  const posts = await listPublishedPosts(conn.pageId!, conn.pageToken!);
  const oldest = now.getTime() - (seen ? POST_MAX_AGE : DAY);
  const wins: Win[] = posts
    .filter((p) => p.createdAt && p.createdAt.getTime() > oldest && !seen?.includes(p.id))
    .map((p) => ({ kind: "post", at: p.createdAt!.toISOString(), title: p.message.split("\n")[0].slice(0, 120) || "Photo post", url: p.permalink ?? undefined }));
  return { wins, seen: [...new Set([...posts.map((p) => p.id), ...(seen ?? [])])].slice(0, 500) };
}

async function testimonials(since: Date): Promise<Win[]> {
  const rows = await prisma.testimonial.findMany({ where: { tenant: studio.site.tenant ?? "default", stars: { gte: 4 }, createdAt: { gt: since } }, orderBy: { createdAt: "asc" } });
  return rows.map((t) => ({ kind: "testimonial", at: t.createdAt.toISOString(), title: `${t.stars} stars from ${t.name}`, url: `${studio.site.url}/creator/testimonials` }));
}

async function livePages(): Promise<Map<string, { title: string; url: string }>> {
  const [posts, landing] = await Promise.all([
    adapters.content.list(),
    prisma.landingPage.findMany({ where: { published: true }, select: { slug: true, title: true } }),
  ]);
  const out = new Map<string, { title: string; url: string }>();
  for (const p of posts) if (p.published) out.set(`blog:${p.id}`, { title: p.title, url: adapters.content.url(p.id) });
  for (const l of landing) out.set(`landing:${l.slug}`, { title: l.title, url: `${studio.site.url}/for/${l.slug}` });
  return out;
}

export async function runWins(now = new Date()): Promise<WinsResult> {
  const settings = await getPlanSettings();
  const to = settings.notifyEmail || null;
  const nothing = (reason: string): WinsResult => ({ emailed: false, wins: 0, to, reason, unread: [] });
  if (!isDatabaseConfigured()) return nothing("no database");
  if (settings.wins === "off") return nothing("switched off in Plan");
  if (!to) return nothing("no address set in Plan");
  if (!adapters.notify) return nothing("email not configured");

  const state = await getState();
  const next: WinsState = { through: { ...state.through }, livePages: state.livePages, seenPosts: state.seenPosts };
  const wins: Win[] = [];
  const unread: string[] = [];

  const timed: Record<string, (since: Date) => Promise<Win[]>> = { Testimonials: testimonials, ...adapters.wins };
  await Promise.all([
    ...Object.entries(timed).map(async ([name, collect]) => {
      try {
        wins.push(...(await collect(new Date(state.through[name] ?? now.getTime() - DAY))));
        next.through[name] = now.toISOString();
      } catch (e) {
        console.error(`[wins] ${name} failed:`, e);
        unread.push(name);
      }
    }),
    (async () => {
      try {
        const fb = await facebookPosts(state.seenPosts, now);
        wins.push(...fb.wins);
        next.seenPosts = fb.seen;
      } catch (e) {
        console.error("[wins] Facebook failed:", e);
        unread.push("Facebook");
      }
    })(),
    (async () => {
      try {
        const live = await livePages();
        // The first run only learns what is already live; it isn't news.
        if (state.livePages) for (const [id, p] of live) if (!state.livePages.includes(id)) wins.push({ kind: "page", at: now.toISOString(), ...p });
        // Keep ids that were unpublished, so putting one back isn't news either.
        next.livePages = [...new Set([...(state.livePages ?? []), ...live.keys()])];
      } catch (e) {
        console.error("[wins] pages failed:", e);
        unread.push("Pages");
      }
    })(),
  ]);

  const result = { wins: wins.length, to, unread };
  if (wins.length) {
    try {
      if (!(await adapters.notify.sendEmail({ to, ...winsEmail(wins, unread) }))) return { ...result, emailed: false, reason: "email not configured" };
    } catch (e) {
      console.error("[wins] email failed:", e);
      return { ...result, emailed: false, reason: e instanceof Error ? e.message : "send failed" };
    }
  }
  const saved = next as unknown as object;
  await prisma.creatorPlan.upsert({ where: { id: STATE_ID }, create: { id: STATE_ID, settings: saved }, update: { settings: saved } });
  return wins.length ? { ...result, emailed: true } : { ...result, emailed: false, reason: "nothing new" };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function winsEmail(wins: Win[], unread: string[]): { subject: string; text: string; html: string } {
  const groups = KINDS.map(([kind, one, many]) => {
    const list = wins.filter((w) => w.kind === kind).sort((a, b) => a.at.localeCompare(b.at));
    return { list, heading: `${list.length} ${list.length === 1 ? one : many}` };
  }).filter((g) => g.list.length);
  const subject = `${studio.site.short}: ${groups.map((g) => g.heading).join(", ")}`;
  const missed = unread.length ? `Couldn't check this time: ${unread.join(", ")}. It will be tried again tomorrow.` : "";
  const more = (n: number) => (n > PER_KIND ? `and ${n - PER_KIND} more` : "");
  const when = (w: Win) => `${fmtDay(w.at)} ${fmtTime(w.at)}`;
  const home = `${studio.site.url}/creator`;

  const text = [
    ...groups.flatMap((g) => [
      g.heading.toUpperCase(),
      ...g.list.slice(0, PER_KIND).map((w) => `• ${w.title}${w.detail ? ` (${w.detail})` : ""}, ${when(w)}${w.url ? `\n  ${w.url}` : ""}`),
      ...(more(g.list.length) ? [more(g.list.length)] : []),
      "",
    ]),
    ...(missed ? [missed, ""] : []),
    `Open the creator studio: ${home}`,
  ].join("\n");

  const html =
    `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.55;color:#1b1b1f;max-width:560px">` +
    `<p style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#6b665a;margin:0 0 6px">${esc(studio.site.short)} · what worked</p>` +
    groups.map((g) =>
      `<h2 style="margin:18px 0 4px;font-size:20px;font-weight:600">${g.heading}</h2>` +
      g.list.slice(0, PER_KIND).map((w) => `<div style="padding:8px 0;border-top:1px solid #eee">${w.url ? `<a href="${esc(w.url)}" style="color:#1b1b1f">${esc(w.title)}</a>` : esc(w.title)}<br><span style="font-size:13px;color:#6b665a">${w.detail ? `${esc(w.detail)} · ` : ""}${when(w)}</span></div>`).join("") +
      (more(g.list.length) ? `<p style="font-size:13px;color:#6b665a;margin:4px 0">${more(g.list.length)}</p>` : ""),
    ).join("") +
    (missed ? `<p style="font-size:14px;color:#45505f;margin:16px 0">${esc(missed)}</p>` : "") +
    `<p style="margin:20px 0"><a href="${home}" style="display:inline-block;background:#15161c;color:#fff;text-decoration:none;padding:10px 16px;border-radius:6px;font-family:Arial,sans-serif;font-size:14px">Open the creator studio</a></p></div>`;
  return { subject, text, html };
}
