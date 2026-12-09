import { NextResponse } from "next/server";
import { creatorDbGuard, creatorGuard, errorResponse, readJson } from "@/lib/creator/guard";
import { getWizard, saveWizard, type WizardPatch } from "@/lib/creator/wizard-store";
import { applyApproval, writeDraft } from "@/lib/creator/wizard-apply";
import { runHomework } from "@/lib/creator/homework";
import { missingFor, stepById, type StepId } from "@/lib/creator/wizard-map";
import type { HomeworkSettings, WizardAnswers } from "@/lib/creator/wizard-types";

/*
  /api/creator/wizard — the four-phase wizard's state.

    GET → WizardState (answers, approvals, done map, homework settings)
    PUT { answers?, homework?, approve?, unapprove?, skip?, unskip?, shareToken?: "new",
          draft?: { id, title, body, approve? } }
        → WizardState

  Approving checks the gates in lib/creator/wizard-map.ts and writes the
  answer into its real tab (lib/creator/wizard-apply.ts).
*/

export const runtime = "nodejs";

type Body = {
  answers?: Partial<WizardAnswers>;
  homework?: Partial<HomeworkSettings>;
  approve?: string;
  unapprove?: string;
  skip?: string;
  unskip?: string;
  shareToken?: "new";
  draft?: { id: string; title?: string; body?: string; approve?: boolean };
};

const asStep = (v: unknown): StepId | undefined => (typeof v === "string" && stepById(v) ? (v as StepId) : undefined);

export async function GET() {
  const blocked = await creatorGuard();
  if (blocked) return blocked;
  return NextResponse.json(await getWizard());
}

export async function PUT(req: Request) {
  const blocked = await creatorDbGuard();
  if (blocked) return blocked;
  const b = await readJson<Body>(req);
  if (!b) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  try {
    const patch: WizardPatch = {
      answers: b.answers,
      homework: b.homework,
      unapprove: asStep(b.unapprove),
      skip: asStep(b.skip),
      unskip: asStep(b.unskip),
      shareToken: b.shareToken === "new" ? "new" : undefined,
    };

    if (b.draft?.id) {
      const cur = await getWizard();
      const tw = cur.answers.twoWeeks ?? {};
      const drafts = [...(tw.drafts ?? [])];
      const i = drafts.findIndex((d) => d.id === b.draft!.id);
      if (i < 0) return NextResponse.json({ error: "No such draft" }, { status: 404 });
      const d = { ...drafts[i], title: b.draft.title ?? drafts[i].title, body: b.draft.body ?? drafts[i].body };
      if (b.draft.approve && !d.approvedAt) {
        d.writtenTo = await writeDraft(d, tw.startsOn ?? new Date().toISOString());
        d.approvedAt = new Date().toISOString();
      }
      drafts[i] = d;
      patch.answers = { ...(patch.answers ?? {}), twoWeeks: { ...tw, drafts } };
    }

    const approve = asStep(b.approve);
    if (approve) {
      const cur = await saveWizard(patch);
      const missing = missingFor(stepById(approve)!, cur.done);
      if (missing.length) return NextResponse.json({ error: `Finish ${missing.map((m) => m.title).join(" and ")} first.`, state: cur }, { status: 409 });
      await applyApproval(approve, cur.answers);
      return NextResponse.json(await saveWizard({ approve }));
    }
    const saved = await saveWizard(patch);
    // Signup: the first time a homework address is saved, the welcome email goes now.
    if (b.homework?.to && !saved.homework.welcomeSentAt && !saved.homework.paused) {
      const r = await runHomework().catch(() => null);
      if (r?.sent) return NextResponse.json(await getWizard());
    }
    return NextResponse.json(saved);
  } catch (err) {
    return errorResponse(err, "Couldn't save the wizard.");
  }
}
