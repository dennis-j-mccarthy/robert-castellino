/*
  The one-pager's data shape and the consent-aware name. CLIENT-SAFE.
*/

export interface Lock { step: string; title: string; href: string }

export interface OnePagerData {
  name: string;
  logo: string | null;
  accent: string;
  colours: string[];
  identity: {
    lock: Lock | null;
    why: string;
    how: string[];
    what: string[];
    essence: string;
    pillarsLock: Lock | null;
    pillars: Array<{ name: string; description: string; link: string }>;
    audienceLock: Lock | null;
    reader: string;
    profiles: string[];
  };
  plumbing: Array<{ id: string; title: string; done: boolean }>;
  messaging: { lock: Lock | null; line: string; pillars: string[] };
  outreach: {
    lock: Lock | null;
    magnet: string;
    offer: string;
    targetsLock: Lock | null;
    targets: { posts: number; emails: number; asks: number };
    line: Array<{ start: string; target: number; actual: number }>;
    behind: string[];
  };
  proof: { lock: Lock | null; quotes: Array<{ quote: string; who: string; role: string; stars: number }> };
}

/** The name a testimonial may show, per the customer's consent. */
export function publicName(name: string, consent: string): string {
  const parts = name.trim().split(/\s+/);
  if (consent === "anonymous") return "A customer";
  if (consent === "initial") return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  return name.trim();
}
