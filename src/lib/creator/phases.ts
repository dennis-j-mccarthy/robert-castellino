import type { ToolId } from "@/lib/creator/studio-types";

/*
  The four phases of the Built with AI method. CLIENT-SAFE.

  One list, one order, one set of words, read by the nav, the wizard, the
  homework emails and the one-pager. Change the wording here and it changes
  everywhere.
*/

export type PhaseId = "identity" | "plumbing" | "messaging" | "outreach";

export interface Phase {
  id: PhaseId;
  n: 1 | 2 | 3 | 4;
  label: string;
  problem: string;
  fix: string;
  /** The studio tabs grouped under this phase, in order */
  tools: ToolId[];
}

export const PHASES: Phase[] = [
  {
    id: "identity",
    n: 1,
    label: "Identity",
    problem: "You sort of know your essence, but you've never fully written it down.",
    fix: "This walks you through it and keeps it in front of you.",
    tools: ["essence", "library", "audience"],
  },
  {
    id: "plumbing",
    n: 2,
    label: "Plumbing",
    problem: "Plumbing is hard, so it feels like you have to hire someone just to start.",
    fix: "We set it up for you, because AI is really good at this. Every connection gets made, so you can do what the professionals do, on a regular basis.",
    tools: ["setup", "search"],
  },
  {
    id: "messaging",
    n: 3,
    label: "Messaging",
    problem: "When content gets made at all, it's infrequent and random, with little or no tie to your goals or your essence, the thing that makes you matter to people.",
    fix: "Every blog, email, post and ad flows from your essence and pillars, on a steady rhythm.",
    tools: ["blog", "email", "social", "ads"],
  },
  {
    id: "outreach",
    n: 4,
    label: "Outreach",
    problem: "Nobody does it. The site goes live, the posts go out, and no one is ever asked to look.",
    fix: "Weekly targets, a pace line, and a nudge when you fall behind.",
    tools: ["leads", "testimonials", "plan", "one-pager"],
  },
];

export function phaseOf(tool: ToolId): Phase | null {
  return PHASES.find((p) => p.tools.includes(tool)) ?? null;
}

export function phaseById(id: PhaseId): Phase {
  return PHASES.find((p) => p.id === id)!;
}
