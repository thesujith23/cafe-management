import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Clock3, Phone, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import CountUp from '../animations/CountUp';
import { hoursLabel, serviceSlots } from '../../config/cafeProfile';
import { formatTimeOnly, toLocalInput } from '../../utils/formatters';

/**
 * The host's chart.
 *
 * The booking section has been a tile grid and then a top-down cartoon room. Both drew a
 * café that did not exist: the room has six tables in two rows of three, all inside, and
 * the page kept saying "four inside, two in the garden".
 *
 * This is the object a host actually works from: a framed plan with a brass plate pinned
 * at each table. The positions are the room's own — `TABLE_SPOTS` in `CafeScene.jsx`:
 * x −7.6 / 0 / 7.6, rows at z 1.2 and z 6.3 — normalised to 22 / 50 / 78 across, with the
 * counter row above the back row, the kitchen and pass across the top, the courtyard
 * windows down the left and the garden outside the right edge. Numbering matches the 3D
 * room, so TBL-001–003 are the counter row and TBL-004–006 the back row.
 *
 * Picking a plate lifts it and clips a copy into the reservation card, which then takes
 * the table number, then the time. The live floor is the same socket data the hero, the
 * 3D room and the console read, and a pick that goes stale still releases during render.
 */

const STATUS = {
  available: 'Free',
  occupied: 'Seated',
  reserved: 'Reserved',
  maintenance: 'Closed',
  unknown: 'Checking',
};

const TAG = {
  available: 'Free',
  occupied: 'Seated',
  reserved: 'Held',
  maintenance: 'Closed',
  unknown: '…',
};

// The 3D room's own coordinates, normalised. Two rows of three, back row below.
const SPOTS = [
  { x: 22, y: 45 }, { x: 50, y: 45 }, { x: 78, y: 45 },
  { x: 22, y: 73 }, { x: 50, y: 73 }, { x: 78, y: 73 },
];

const ROW_LABEL = ['counter row', 'back row'];

const FloorPlanner = ({ tables, floor, profile, onBook }) => {
  const [picked, setPicked] = useState('');
  const [slot, setSlot] = useState('');
  const [hint, setHint] = useState('');
  const [nudged, setNudged] = useState('');
  const nudgeTimer = useRef(0);

  const list = tables && tables.length
    ? tables
    : Array.from({ length: 6 }, (_, index) => ({
      tableId: `TBL-00${index + 1}`,
      displayName: `Table ${index + 1}`,
      status: 'unknown',
      capacity: 4,
    }));

  const slots = useMemo(() => serviceSlots(profile?.hours), [profile]);

  useEffect(() => () => window.clearTimeout(nudgeTimer.current), []);

  const freeCount = floor ? floor.free : null;
  const chosen = picked ? list.find((table) => table.tableId === picked) : null;
  // If the floor changes under the pick — someone sits down, a booking lands — the pick
  // lets go during render rather than in an effect, and says why, so the button never
  // opens a form for a table that is no longer free.
  const stale = Boolean(chosen && chosen.status && chosen.status !== 'available' && chosen.status !== 'unknown');
  const pickedTable = stale ? null : chosen;
  const pickId = pickedTable ? picked : '';
  const hintText = hint || (stale
    ? `${chosen.displayName || chosen.tableId} is no longer free — pick another table.`
    : '');

  const pickedIndex = pickedTable ? list.indexOf(pickedTable) : -1;
  const pickedNumber = pickedTable
    ? String(pickedTable.displayName || '').replace(/\D/g, '') || String(pickedIndex + 1)
    : '';
  const pickedRow = pickedTable ? ROW_LABEL[pickedIndex < 3 ? 0 : 1] : '';
  const slotLabel = slot ? formatTimeOnly(new Date(slot)) : '';

  const choose = (table) => {
    const status = table.status || 'unknown';
    // An unreachable API says "checking", not "taken": the chart stays pickable rather
    // than dead-ending every guest on a failed socket.
    if (status === 'available' || status === 'unknown') {
      setHint('');
      setPicked((current) => (current === table.tableId ? '' : table.tableId));
      return;
    }
    const label = table.displayName || table.tableId;
    const nearest = list.find((entry) => entry.status === 'available');
    setHint(status === 'occupied'
      ? `${label} is seated right now.${nearest ? ` ${nearest.displayName || nearest.tableId} is free.` : ''}`
      : status === 'reserved'
        ? `${label} is held for a booking later today.${nearest ? ` ${nearest.displayName || nearest.tableId} is free.` : ''}`
        : `${label} is not in service today.`);
    setNudged(table.tableId);
    window.clearTimeout(nudgeTimer.current);
    nudgeTimer.current = window.setTimeout(() => setNudged(''), 620);
  };

  const book = () => {
    if (!pickedTable || !slot) return;
    onBook(pickedTable.tableId, slot);
  };

  return (
    <section className="lwc-book" id="book" aria-labelledby="lwc-book-title" data-reveal>
      <div className="lwc-book-head">
        <div>
          <span className="lwc-kicker">Book a table</span>
          <h2 id="lwc-book-title">Pick your corner of the room.</h2>
        </div>
        <p>The same six tables as the 3D room. Pick one, then a time.</p>
      </div>

      <div className="lwc-book-grid">
        <figure className="lwc-chart" aria-label="The café's seating chart, six tables in two rows of three">
          <div className="lwc-chart-frame">
            <div className="lwc-chart-stage">
              <span className="lwc-chart-floor" aria-hidden="true" />
              <span className="lwc-chart-kitchen" aria-hidden="true"><b>Kitchen</b><small>pass</small></span>
              <span className="lwc-chart-counter" aria-hidden="true"><b>Counter</b></span>
              <span className="lwc-chart-windows" aria-hidden="true"><i /><i /><i /></span>
              <span className="lwc-chart-garden" aria-hidden="true"><i /></span>
              <span className="lwc-chart-rowline is-a" aria-hidden="true"><b>counter row</b></span>
              <span className="lwc-chart-rowline is-b" aria-hidden="true"><b>back row</b></span>

              {list.map((table, index) => {
                const status = table.status || 'unknown';
                const spot = SPOTS[index % SPOTS.length];
                const isPicked = pickId === table.tableId;
                const number = String(table.displayName || '').replace(/\D/g, '') || String(index + 1);
                const seats = Number(table.capacity || 4);
                const row = index < 3 ? 'counter' : 'back';
                return (
                  <button
                    key={table.tableId || index}
                    type="button"
                    className={'lwc-plate' + (isPicked ? ' is-picked' : '') + (nudged === table.tableId ? ' is-nudged' : '') + (pickId && !isPicked ? ' is-dim' : '')}
                    style={{ '--px': `${spot.x}%`, '--py': `${spot.y}%` }}
                    data-state={status}
                    data-row={row}
                    aria-pressed={isPicked}
                    aria-label={`${table.displayName || table.tableId}, ${seats} seats, ${STATUS[status] || status}`}
                    onClick={() => choose(table)}
                  >
                    <span className="lwc-plate-pin" aria-hidden="true" />
                    <span className="lwc-plate-hole" aria-hidden="true" />
                    <span className="lwc-plate-face" aria-hidden="true">
                      <b>{number}</b>
                      <small>{seats} seats</small>
                      <i className="lwc-plate-dot" />
                    </span>
                    <span className="lwc-plate-tag" aria-hidden="true">{TAG[status] || '…'}</span>
                  </button>
                );
              })}

              <span className="lwc-chart-plaque" aria-hidden="true">Six tables · two rows of three</span>
            </div>
            <span className="lwc-chart-glass" aria-hidden="true" />
          </div>
          <figcaption>
            <span>Drawn from the room you can walk through in 3D</span>
            <Link to="/cafe">
              Walk the real room
              <ArrowUpRight size={12} />
            </Link>
          </figcaption>
        </figure>

        <aside className="lwc-reserve">
          <div className="lwc-reserve-head">
            <span>Reservation</span>
            <b>{freeCount === null ? '—' : <CountUp to={freeCount} duration={0.9} />} free now</b>
          </div>

          <ol className="lwc-reserve-steps">
            <li data-done={pickedTable ? 'true' : undefined}>
              <span aria-hidden="true">1</span>
              <div>
                <b>Pick a table</b>
                <small>{pickedTable ? `Table ${pickedNumber} · ${pickedRow}` : 'Six tables · two rows of three'}</small>
              </div>
            </li>
            <li data-done={slot ? 'true' : undefined}>
              <span aria-hidden="true">2</span>
              <div>
                <b>Pick a time</b>
                <small>{slotLabel || 'Half-hour slots until closing'}</small>
              </div>
            </li>
          </ol>

          <div className="lwc-reserve-slot" data-filled={pickedTable ? 'true' : undefined} aria-hidden="true">
            <span className="lwc-slot-clip" />
            <b>{pickedTable ? pickedNumber : '—'}</b>
            <small>{pickedTable ? pickedRow : 'No table yet'}</small>
          </div>

          <div className="lwc-chips" role="group" aria-label="Choose a time">
            {slots.map((date) => {
              const value = toLocalInput(date);
              return (
                <button
                  key={value}
                  type="button"
                  className="lwc-chip"
                  aria-pressed={slot === value}
                  disabled={!pickedTable}
                  onClick={() => setSlot(value)}
                >
                  {formatTimeOnly(date)}
                </button>
              );
            })}
          </div>

          <button className="lwc-btn lwc-book-cta" type="button" onClick={book} disabled={!pickedTable || !slot}>
            {pickedTable && slot
              ? `Hold table ${pickedNumber} at ${slotLabel}`
              : pickedTable
                ? 'Choose a time'
                : 'Pick a table'}
            <ArrowRight size={17} />
          </button>

          <p className="lwc-book-hint" role="status" aria-live="polite">{hintText}</p>

          <ul className="lwc-book-facts">
            <li><Clock3 size={14} />{hoursLabel(profile.hours)}</li>
            <li><Phone size={14} /><a href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a></li>
            <li><Users size={14} />Tables seat up to four</li>
          </ul>
        </aside>
      </div>
    </section>
  );
};

export default FloorPlanner;
