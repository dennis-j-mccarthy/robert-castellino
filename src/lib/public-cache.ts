import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Cache for what the public pages read from the database.
 *
 * Every visit to /musings, a musing, /gallery, a /for landing page or the
 * sitemap used to query the database, so ad traffic and crawlers spent the
 * Prisma Postgres allowance (343K operations by Dec 18, over the 200K free
 * plan; the database was suspended). Reads now come from this cache, at
 * most one database read per page every PUBLIC_TTL seconds.
 *
 * Edits show at once: the Prisma client (src/lib/prisma.ts) calls
 * publicContentChanged() after any write to the public models.
 *
 * Cached values go through JSON, so cache plain data (strings, not Dates).
 * A function that throws is not cached: callers keep their static fallback.
 */
export const PUBLIC_TAG = "public-content";
export const PUBLIC_TTL = 300;

export function cachedPublic<A extends unknown[], R>(key: string, fn: (...args: A) => Promise<R>) {
  return unstable_cache(fn, ["public", key], { revalidate: PUBLIC_TTL, tags: [PUBLIC_TAG] });
}

/** Clear the public cache now. Outside a request (scripts) there is nothing to clear. */
export function publicContentChanged() {
  try {
    revalidateTag(PUBLIC_TAG, { expire: 0 });
  } catch {
    /* not in a Next request (seed scripts, tests) */
  }
}
