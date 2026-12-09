import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { adapters } from "@/studio.adapters";
import { loadOnePager } from "@/lib/creator/one-pager";
import { wizardByShareToken } from "@/lib/creator/wizard-store";
import { PHASES } from "@/lib/creator/phases";

/*
  GET /api/creator/one-pager/png[?token=<share token>] — the one-pager as a
  letter-size PNG (1275 x 1650, 150 dpi). Admin session, or a valid share
  token for the read-only link. Same sections as the page, drawn with the
  flex-only layout the image renderer supports.
*/
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const W = 1275;
const H = 1650;

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const ok = (await adapters.auth.getSession()) || (token && (await wizardByShareToken(token)));
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const d = await loadOnePager();
  const A = d.accent;
  const lockText = (t: string) => <div style={{ display: "flex", color: "#8a929c", fontSize: 20, border: "2px dashed #c6ccd3", borderRadius: 10, padding: "10px 14px" }}>{`Finish ${t} to unlock`}</div>;
  const head = (n: number, t: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, marginBottom: 10 }}>
      <div style={{ display: "flex", width: 32, height: 32, borderRadius: 16, background: A, color: "#fff", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{String(n)}</div>
      {t}
    </div>
  );
  const band = { display: "flex", flexDirection: "column" as const, border: "2px solid #e3e6ea", borderRadius: 12, padding: "16px 20px" };
  const label = { display: "flex", fontSize: 15, letterSpacing: 2, textTransform: "uppercase" as const, color: A, fontWeight: 700 };
  const id = d.identity;

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", gap: 18, padding: "60px 70px", background: "#fff", color: "#1d2430", fontSize: 21, lineHeight: 1.4 }}>
        <div style={{ display: "flex", flexDirection: "column", borderBottom: `5px solid ${A}`, paddingBottom: 14 }}>
          <div style={{ display: "flex", fontSize: 16, letterSpacing: 3, textTransform: "uppercase", color: "#6b7480" }}>Business identity</div>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>{d.name}</div>
        </div>

        <div style={band}>
          {head(1, PHASES[0].label)}
          {id.why ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={label}>Why</div><div style={{ display: "flex" }}>{id.why}</div>
              {id.how.length > 0 && <><div style={label}>How</div><div style={{ display: "flex" }}>{id.how.join(" · ")}</div></>}
              {id.what.length > 0 && <><div style={label}>What</div><div style={{ display: "flex" }}>{id.what.join(" · ")}</div></>}
            </div>
          ) : id.lock ? lockText(id.lock.title) : null}
          {id.pillars.length ? (
            <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
              {id.pillars.map((p) => (
                <div key={p.name} style={{ display: "flex", flexDirection: "column", flex: 1, borderTop: `5px solid ${A}`, background: "#f7f8fa", padding: "10px 12px", fontSize: 17 }}>
                  <div style={{ display: "flex", fontWeight: 700 }}>{p.name}</div>
                  <div style={{ display: "flex" }}>{p.description}</div>
                </div>
              ))}
            </div>
          ) : id.pillarsLock ? lockText(id.pillarsLock.title) : null}
          {id.reader ? <div style={{ display: "flex", flexDirection: "column", marginTop: 12 }}><div style={label}>Who it&apos;s for</div><div style={{ display: "flex" }}>{id.reader}</div></div> : null}
        </div>

        <div style={band}>
          {head(2, PHASES[1].label)}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {d.plumbing.map((c) => (
              <div key={c.id} style={{ display: "flex", width: 350, alignItems: "center", gap: 8, fontSize: 18 }}>
                <div style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: c.done ? "#2f8f74" : "#fff", border: `3px solid ${c.done ? "#2f8f74" : "#b6bdc6"}` }} />
                {`${c.title} · ${c.done ? "connected" : "not yet"}`}
              </div>
            ))}
          </div>
        </div>

        <div style={band}>
          {head(3, PHASES[2].label)}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: A, color: "#fff", borderRadius: "90px 90px 12px 12px", padding: "16px 24px" }}>
            <div style={{ display: "flex", fontWeight: 700 }}>{d.messaging.line || id.why || d.name}</div>
            <div style={{ display: "flex", gap: 10, fontSize: 16, marginTop: 6 }}>{d.messaging.pillars.map((p) => <div key={p} style={{ display: "flex" }}>{p}</div>)}</div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
            {["Blog", "Email", "Posts", "Paid social ads"].map((b) => <div key={b} style={{ display: "flex", flex: 1, justifyContent: "center", borderTop: `3px solid ${A}`, paddingTop: 8, fontWeight: 700 }}>{b}</div>)}
          </div>
        </div>

        <div style={band}>
          {head(4, PHASES[3].label)}
          {d.outreach.magnet ? (
            <div style={{ display: "flex", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}><div style={label}>Lead magnet</div><div style={{ display: "flex" }}>{d.outreach.magnet}</div></div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}><div style={label}>Signup offer</div><div style={{ display: "flex" }}>{d.outreach.offer}</div></div>
            </div>
          ) : d.outreach.lock ? lockText(d.outreach.lock.title) : null}
          {d.outreach.line.length ? <div style={{ display: "flex", marginTop: 10 }}>{`Each week: ${d.outreach.targets.posts} posts, ${d.outreach.targets.emails} emails, ${d.outreach.targets.asks} testimonial asks. Done so far: ${d.outreach.line[d.outreach.line.length - 1].actual} of ${d.outreach.line[d.outreach.line.length - 1].target}.`}</div> : null}
        </div>

        <div style={band}>
          <div style={{ display: "flex", fontSize: 22, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, marginBottom: 10 }}>Proof</div>
          {d.proof.quotes.length ? (
            <div style={{ display: "flex", gap: 16 }}>
              {d.proof.quotes.map((q, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", flex: 1, borderLeft: `4px solid ${A}`, paddingLeft: 12, fontSize: 18 }}>
                  <div style={{ display: "flex", fontStyle: "italic" }}>{`"${q.quote}"`}</div>
                  <div style={{ display: "flex", color: "#6b7480", fontSize: 15 }}>{`${q.who}${q.role ? `, ${q.role}` : ""}`}</div>
                </div>
              ))}
            </div>
          ) : d.proof.lock ? lockText(d.proof.lock.title) : null}
        </div>
      </div>
    ),
    { width: W, height: H },
  );
}
