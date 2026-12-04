"use client";

import type { ReactNode } from "react";
import TwoAccordion from "@/components/creator/TwoAccordion";
import { BLOG_ONE, BLOG_MANY } from "@/lib/creator/blog-words";

// Blog: ① Write a post ② My posts (shown as "Musings" on the public site) (cards, stars, Make newsletter).
export default function BlogAccordion({ write, musings, live, drafts }: { write: ReactNode; musings: ReactNode; live: number; drafts: number }) {
  return (
    <TwoAccordion panels={[
      { id: "write", n: 1, title: `Write a ${BLOG_ONE}`, sub: "tone · title · write · publish", body: write },
      { id: "musings", n: 2, title: `My ${BLOG_MANY}`, sub: `${live} live${drafts ? ` · ${drafts} draft${drafts === 1 ? "" : "s"}` : ""} · star ${BLOG_MANY} for the newsletter`, body: musings },
    ]} />
  );
}
