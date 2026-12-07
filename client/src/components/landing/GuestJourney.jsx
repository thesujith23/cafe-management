import { ArrowUpRight } from 'lucide-react';
import FoxFaceIcon from '../common/fox/FoxFaceIcon';

/**
 * One order, printed.
 *
 * The four-step explainer has been a step bar, a scrolling chapter, four dioramas on a
 * panning rail, and four more dioramas made of paper cut-outs. All of them drew the room
 * again and again, and the room was already on this page three times. This is the one
 * object the story actually happens on: the docket.
 *
 * The paper is pre-printed and blank; as you scroll, the paint loop marks each row as
 * printed, its copy feeds in, and a rubber stamp lands on it — OPENED, PAID, IN THE PAN,
 * READY. The scroll position is still `--how-p` on `.lwc-how-pin`, written by the landing
 * page, so this section costs no new listener. The pointer writes `--mx` / `--my` on the
 * same pin; the wall, the shelf and the counter read them at different rates.
 *
 * The docket sits under the clip on a counter, between a tiled wall and the cup. Finnegan
 * looks over its bottom edge. He is decoration: delete him and nothing else moves.
 */

const DEMO_TOKEN = 'demo-token-TBL-001';

const STOPS = [
  {
    key: 'sit',
    no: '01',
    label: 'Your table',
    line: 'The card on your table opens the menu.',
    meta: 'Table 03 · card scanned',
    stamp: 'Opened',
  },
  {
    key: 'pay',
    no: '02',
    label: 'The counter',
    line: 'Pay once, on your own phone.',
    meta: 'Paid on phone · one bill',
    stamp: 'Paid',
  },
  {
    key: 'cook',
    no: '03',
    label: 'The kitchen',
    line: 'Your ticket reaches the pans.',
    meta: 'Accepted at the pass',
    stamp: 'In the pan',
  },
  {
    key: 'pass',
    no: '04',
    label: 'The pass',
    line: 'Collect it while it is still hot.',
    meta: 'Ready · called by table',
    stamp: 'Ready',
  },
];

const BARS = Array.from({ length: 34 }, (_, index) => 1 + (index % 4 === 0 ? 2 : index % 3 === 0 ? 1 : 0));

function GuestJourney() {
  return (
    <section className="lwc-how" id="how" aria-labelledby="lwc-how-title" data-reveal>
      <div className="lwc-how-pin">
        <div className="lwc-how-stage">
          <div className="lwc-how-wall" aria-hidden="true">
            <span className="lwc-how-tiles" />
            <span className="lwc-how-ghost">03</span>
            <span className="lwc-how-lamp" />
            <span className="lwc-how-line">
              <i /><i /><i />
            </span>
            <span className="lwc-how-shelf">
              <i /><i /><i />
            </span>
          </div>

          <header className="lwc-how-head">
            <div>
              <span className="lwc-kicker">How ordering works</span>
              <h2 id="lwc-how-title">One ticket, four stops.</h2>
            </div>
            <p>Keep scrolling — the docket prints as the order moves through the café.</p>
          </header>

          <div className="lwc-how-scene">
            <span className="lwc-how-clip" aria-hidden="true" />

            <article className="lwc-docket">
              <header className="lwc-docket-brand">
                <b>Little Window Café</b>
                <span>Order 03 · Table 03</span>
              </header>

              <ol className="lwc-docket-rows">
                {STOPS.map((stop, index) => (
                  <li className="lwc-docket-row" key={stop.key} data-row={index}>
                    <span className="lwc-row-no" aria-hidden="true">{stop.no}</span>
                    <div className="lwc-row-body">
                      <b>{stop.label}</b>
                      <p>{stop.line}</p>
                      <small>{stop.meta}</small>
                      {index === STOPS.length - 1 && (
                        <a className="lwc-docket-cta" href={`/table/${DEMO_TOKEN}`} target="_blank" rel="noreferrer">
                          Try the guest menu
                          <ArrowUpRight size={14} />
                        </a>
                      )}
                    </div>
                    <span className="lwc-stamp" aria-hidden="true">
                      <b>{stop.stamp}</b>
                    </span>
                  </li>
                ))}
              </ol>

              <footer className="lwc-docket-total">
                <span>3 items · one bill</span>
                <b>₹348</b>
              </footer>

              <span className="lwc-docket-barcode" aria-hidden="true">
                {BARS.map((width, index) => (
                  <i key={index} style={{ width: `${width}px` }} />
                ))}
              </span>
              <span className="lwc-docket-tear" aria-hidden="true" />
            </article>

            <span className="lwc-how-counter" aria-hidden="true" />
            <span className="lwc-how-cup" aria-hidden="true"><i /><i /><i /></span>
            <span className="lwc-how-fox" aria-hidden="true">
              <FoxFaceIcon />
            </span>
          </div>

          <p className="lwc-how-tail">
            <span aria-hidden="true" />
            Four stops, one ticket — the kitchen reads the same one.
          </p>
        </div>
      </div>
    </section>
  );
}

export default GuestJourney;
