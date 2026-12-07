import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Coffee, X } from 'lucide-react';
import TOUR_STOPS from '../../config/cafeTourStops';
import FoxGuide from './FoxGuide';

/**
 * A first-time visitor is looking at a room and does not know why. This is the guide:
 * six short stops, each one moving the same room camera slowly to the thing being
 * talked about. Nothing auto-advances — a guide waits for you — and every stop can be
 * skipped, so nobody is trapped in a tour they did not ask for.
 *
 * The card is a small cartoon: Finnegan stands in a punched ticket stub holding the prop
 * for the stop, the copy sits in its own paper bubble with a tail pointing back at him,
 * and the whole card re-enters each time the stop changes. The camera work itself lives
 * in CafeScene; this file only decides where to look next, what to say, and which
 * drawing to show while the room glides there.
 */

const CafeTour = ({ step, onNext, onBack, onClose, onOrder }) => {
  const stop = TOUR_STOPS[step];
  const isLast = step === TOUR_STOPS.length - 1;
  const total = TOUR_STOPS.length;
  const headingRef = useRef(null);

  // Arriving focus, not per-step focus: a reader pressing Next should stay on Next.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNext, onBack, onClose]);

  if (!stop) return null;

  return (
    <aside
      className="cafe-tour"
      role="region"
      aria-label="Guided tour of the café"
      data-stop={stop.key}
    >
      <span className="cafe-tour-tab" aria-hidden="true">The real room</span>

      <div className="cafe-tour-top">
        <span className="cafe-tour-count">
          <i aria-hidden="true" />
          Walkthrough · <b>{String(step + 1).padStart(2, '0')}</b>
          <span>/ {String(total).padStart(2, '0')}</span>
        </span>
        <button type="button" className="cafe-tour-close" onClick={onClose} aria-label="Hide the walkthrough">
          Hide
          <X size={14} />
        </button>
      </div>

      <div className="cafe-tour-body" key={stop.key}>
        <div className="cafe-tour-stub" aria-hidden="true">
          <span className="cafe-tour-ribbon">{String(step + 1).padStart(2, '0')}</span>
          <div className="cafe-tour-art">
            <FoxGuide stop={stop.key} />
          </div>
        </div>
        {/* Keyed on the stop so the copy is remounted and its little entrance replays. */}
        <div className="cafe-tour-copy" key={stop.key}>
          <h2 tabIndex={-1} ref={headingRef}>
            {stop.title}
            <svg className="cafe-tour-underline" viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
              <path d="M1.5 5.4C22 2.2 44 6.8 66 4.2 86 1.9 104 5.6 118.5 3.2" pathLength="1" />
            </svg>
          </h2>
          <p>{stop.body}</p>
        </div>
      </div>

      <ol className="cafe-tour-meter" aria-label={`Stop ${step + 1} of ${total}`}>
        {TOUR_STOPS.map((item, index) => (
          <li
            key={item.key}
            className={index === step ? 'is-on' : index < step ? 'is-done' : ''}
            data-label={item.key}
            aria-current={index === step ? 'step' : undefined}
          >
            <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <i aria-hidden="true" />
          </li>
        ))}
      </ol>

      <div className="cafe-tour-actions">
        <button type="button" className="cafe-tour-back" onClick={onBack} disabled={step === 0}>
          <ArrowLeft size={14} />
          Back
        </button>
        {isLast ? (
          <>
            <button type="button" className="cafe-tour-done" onClick={onClose}>Done</button>
            <button type="button" className="cafe-tour-next" onClick={onOrder}>
              <Coffee size={15} />
              Order as a guest
            </button>
          </>
        ) : (
          <button type="button" className="cafe-tour-next" onClick={onNext}>
            Next
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      <small className="cafe-tour-hint">← → to step through the real room · Esc to leave</small>
      <p className="cafe-sr" aria-live="polite">{`Stop ${step + 1} of ${total}: ${stop.title}`}</p>
    </aside>
  );
};

export default CafeTour;
