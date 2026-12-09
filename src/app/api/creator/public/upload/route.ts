import { NextResponse } from "next/server";
import { adapters } from "@/studio.adapters";

/*
  POST /api/creator/public/upload (multipart "file") — a customer's optional
  photo for their testimonial. Images only, up to 4 MB. Goes through the
  site's uploads adapter.
*/
export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return NextResponse.json({ error: "Please choose a photo (JPG or PNG)." }, { status: 415 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "That photo is too large (4 MB max)." }, { status: 413 });
  try {
    return NextResponse.json(await adapters.uploads.upload(file));
  } catch {
    return NextResponse.json({ error: "Couldn't upload the photo. You can skip it." }, { status: 500 });
  }
}
