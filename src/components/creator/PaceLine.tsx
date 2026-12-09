/*
  The pace line: running total of posts, emails and testimonial asks against
  the running weekly target. Pure SVG, server- or client-rendered.
*/

export default function PaceLine({ line, height = 90, accent = "currentColor" }: { line: Array<{ start: string; target: number; actual: number }>; height?: number; accent?: string }) {
  if (!line.length) return null;
  const W = 320;
  const max = Math.max(1, ...line.map((p) => Math.max(p.target, p.actual)));
  const x = (i: number) => (line.length === 1 ? W / 2 : (i / (line.length - 1)) * (W - 8) + 4);
  const y = (v: number) => height - 6 - (v / max) * (height - 14);
  const path = (k: "target" | "actual") => line.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const last = line[line.length - 1];
  return (
    <figure className="pace">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" aria-label={`Pace: ${last.actual} done against a target of ${last.target}`}>
        <path d={path("target")} fill="none" stroke="#9aa3ae" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={path("actual")} fill="none" stroke={accent} strokeWidth="2.5" />
        {line.map((p, i) => <circle key={p.start} cx={x(i)} cy={y(p.actual)} r="2.6" fill={accent} />)}
      </svg>
      <figcaption className="pace__key"><span className="pace__k pace__k--t">Target {last.target}</span><span className="pace__k" style={{ color: accent }}>Done {last.actual}</span></figcaption>
    </figure>
  );
}
