import { FREE_BOOK } from "@/lib/free-book";

const SITE = "https://robertcastellino.com";

/** Emails a new subscriber the link to the free book. Never throws: the signup page also has the download. */
export async function sendFreeBookEmail(to: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!key || !from) {
    console.warn("[free-book] not sent: RESEND_API_KEY or CONTACT_FROM_EMAIL is not set");
    return false;
  }
  const pdf = SITE + FREE_BOOK.pdf;
  const text = [
    "Thank you for signing up.",
    `Here is your copy of ${FREE_BOOK.title} ${FREE_BOOK.subtitle}:`,
    pdf,
    "It opens on a phone, tablet or computer. I hope you enjoy the walk.",
    "Robert Castellino\nrobertcastellino.com",
    "You're receiving this because you asked for the book at robertcastellino.com. You'll also get my occasional studio letter. To come off the list, just reply and say so.",
  ].join("\n\n");
  const html = `<div style="background:#f7f2e7;padding:32px 16px;font-family:Georgia,serif;color:#26262b;">
<div style="max-width:480px;margin:0 auto;text-align:center;">
<p style="font-size:18px;line-height:1.5;margin:0 0 20px;">Thank you for signing up. Here is your book.</p>
<a href="${pdf}"><img src="${SITE}${FREE_BOOK.cover}" width="260" alt="${FREE_BOOK.title}, by Robert Castellino" style="width:260px;height:auto;border:0;"></a>
<p style="margin:24px 0;"><a href="${pdf}" style="display:inline-block;background:#26262b;color:#f7f2e7;padding:14px 24px;border-radius:4px;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;">Open the book (PDF, 7 MB)</a></p>
<p style="font-size:17px;line-height:1.5;margin:0 0 20px;">It opens on a phone, tablet or computer. I hope you enjoy the walk.</p>
<p style="font-size:17px;line-height:1.5;margin:0 0 28px;">Robert Castellino<br><a href="${SITE}" style="color:#8d6d2c;">robertcastellino.com</a></p>
<p style="font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#6b6557;margin:0;">You're receiving this because you asked for the book at robertcastellino.com. You'll also get my occasional studio letter. To come off the list, just reply and say so.</p>
</div></div>`;
  try {
    const { Resend } = await import("resend");
    // Resend reports a refused send in `error` instead of throwing.
    const { error } = await new Resend(key).emails.send({
      from,
      to,
      replyTo: process.env.CONTACT_TO_EMAIL || undefined,
      subject: "Your free book from Robert Castellino",
      text,
      html,
    });
    if (error) {
      console.error("[free-book] Resend refused the email:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[free-book] send failed:", err);
    return false;
  }
}
