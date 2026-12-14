// The dated note at the top of Ads: where things stand, what changed on the
// last decision day, and what we are watching. Static copy,
// edited by hand when the next decision lands. Plain language for Bob.

const UPDATED = "Monday, December 14, 2026";
const PERIOD = "Nov 14 to Dec 13";
const CHANGED_ON = "What changed on Dec 14";

const WHAT_HAPPENED = [
  { k: "Warm audience", v: "9 sales by Meta's count in the last 30 days, about $55 each. People who already follow Bob are still the best buyers." },
  { k: "New Colorado audience", v: "4 sales at about $73 each, more than the book's price. Turned off on December 7." },
  { k: "Since the cut", v: "From December 7, at $12 a day on the warm audience only: no sales. The three older ads had run their course." },
  { k: "Google Search", v: "Running since December 3 at $5 a day: 194 views, 19 clicks, $42.15 spent, 1 book sold. The cheapest sale so far." },
];

const WHAT_CHANGED = [
  "Meta's advertiser check is done. Robert Castellino Photography LLC is verified and set as the advertiser, so new ads can publish again.",
  "Six new “Still time for Christmas” ads are live in the warm audience: book cover inset, signed by Robert, order by December 16. They share the same $12 a day with the three older ads.",
  "This page now runs the live sales campaign instead of the paused traffic campaign.",
  "Google Search keeps running at $5 a day.",
];

const WATCH = [
  { k: "The number", v: "Christmas ad sales in Meta and in Stripe, December 14 to 18." },
  { k: "Order-by date", v: "December 16 for Christmas delivery. Bob to confirm he can ship that fast." },
  { k: "Meta pause", v: "The sales campaign pauses Thursday, December 18, at 9:30 PM MT." },
  { k: "Google", v: "Advertiser verification is due by January 6, or the search ads may pause." },
];

export default function PhaseUpdate() {
  return (
    <section className="cr-next cr-upd" aria-labelledby="cr-upd-title">
      <header className="cr-next__head">
        <div>
          <div className="cr-next__kicker">Update</div>
          <h2 id="cr-upd-title">Where the ads stand, and what changed today</h2>
          <p className="cr-next__goal">Updated {UPDATED}.</p>
        </div>
      </header>

      <div className="cr-upd__cols">
        <div>
          <h3 className="cr-upd__h">{PERIOD}</h3>
          <dl className="cr-upd__dl">
            {WHAT_HAPPENED.map((r) => (
              <div key={r.k}><dt>{r.k}</dt><dd>{r.v}</dd></div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="cr-upd__h">{CHANGED_ON}</h3>
          <ol className="cr-upd__ol">
            {WHAT_CHANGED.map((t) => <li key={t}>{t}</li>)}
          </ol>
        </div>
        <div>
          <h3 className="cr-upd__h">What we are watching</h3>
          <dl className="cr-upd__dl">
            {WATCH.map((r) => (
              <div key={r.k}><dt>{r.k}</dt><dd>{r.v}</dd></div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
