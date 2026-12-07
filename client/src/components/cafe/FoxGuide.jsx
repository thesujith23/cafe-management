/**
 * Finnegan, drawn flat for the guided tour.
 *
 * The same face the launcher and the chat header use (`common/fox/FoxFaceIcon`) — same
 * palette, same geometry — but with shoulders, an arm and one prop per stop, so the guide
 * card has somebody in it instead of a paragraph floating over a room.
 *
 * Everything that moves is its own group, because the card animates these with CSS only:
 * `cafe-guide-body` bobs, `cafe-guide-ear` twitches, the eyes blink, and the prop for the
 * current stop (steam, bell, paw) has its own loop. Nothing here is a bitmap and nothing
 * needs a renderer, so the card stays cheap on a phone.
 */

const FUR = '#ef8f3c';
const FUR_DEEP = '#d4702a';
const CREAM = '#f9e8ce';
const INK = '#2a1a12';
const APRON = '#2f4a3a';
const PROP_INK = '#2f4634';

const Prop = ({ stop }) => {
  if (stop === 'counter') {
    return (
      <g className="cafe-guide-prop" transform="translate(58 70)">
        <path d="M1 3h16l-2 11a3 3 0 0 1-3 2.4H6a3 3 0 0 1-3-2.4Z" fill={CREAM} stroke={FUR_DEEP} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M17 5.5h2.2a3.2 3.2 0 0 1 0 6.4H16" fill="none" stroke={FUR_DEEP} strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="9" cy="17.4" rx="10" ry="2.3" fill={CREAM} stroke={FUR_DEEP} strokeWidth="1.2" />
        <path className="cafe-guide-steam is-a" d="M6 0c1.6-2 .4-3.6-1-5" fill="none" stroke="#cbbf9f" strokeWidth="1.4" strokeLinecap="round" />
        <path className="cafe-guide-steam is-b" d="M11 -1c1.6-2 .4-3.6-1-5" fill="none" stroke="#cbbf9f" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }

  if (stop === 'tables') {
    return (
      <g className="cafe-guide-prop" transform="translate(58 72)">
        <rect x="0" y="0" width="19" height="17" rx="1.6" fill={CREAM} stroke={PROP_INK} strokeWidth="1.4" />
        <rect x="3" y="3" width="7" height="7" rx="0.6" fill={PROP_INK} opacity="0.75" />
        <path d="M13 4h3M13 7h3M3 13h13" stroke={PROP_INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </g>
    );
  }

  if (stop === 'kitchen') {
    return (
      <g className="cafe-guide-prop" transform="translate(56 71)">
        <ellipse cx="10" cy="12" rx="9.5" ry="4.6" fill={PROP_INK} />
        <ellipse cx="10" cy="11" rx="7.4" ry="3.2" fill="#5b7360" />
        <path d="M19 10.4h5" stroke={PROP_INK} strokeWidth="2.4" strokeLinecap="round" />
        <path className="cafe-guide-steam is-a" d="M6 6c1.4-2 .3-3.4-.8-4.6" fill="none" stroke="#cbbf9f" strokeWidth="1.4" strokeLinecap="round" />
        <path className="cafe-guide-steam is-b" d="M12 5c1.4-2 .3-3.4-.8-4.6" fill="none" stroke="#cbbf9f" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }

  if (stop === 'pass') {
    return (
      <g className="cafe-guide-prop" transform="translate(58 71)">
        <g className="cafe-guide-bell">
          <path d="M10 0c5 0 7.4 4 7.4 8.6h-14.8C2.6 4 5 0 10 0Z" fill="#e6b45c" stroke="#9d7a3c" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M1.6 8.6h16.8" stroke="#9d7a3c" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="10" cy="11.6" r="2" fill="#9d7a3c" />
        </g>
        <ellipse cx="10" cy="17" rx="11" ry="2.4" fill={CREAM} stroke={FUR_DEEP} strokeWidth="1.1" />
      </g>
    );
  }

  if (stop === 'back') {
    return (
      <g className="cafe-guide-prop cafe-guide-paw" transform="translate(60 66)">
        <circle cx="9" cy="10" r="6.4" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.3" />
        <circle cx="3.4" cy="3.6" r="2.5" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.2" />
        <circle cx="9" cy="1.6" r="2.5" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.2" />
        <circle cx="14.8" cy="4" r="2.5" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.2" />
      </g>
    );
  }

  // The room stop: a little compass, so the first thing the guide shows you is "we are here".
  return (
    <g className="cafe-guide-prop" transform="translate(58 71)">
      <circle cx="10" cy="10" r="9" fill={CREAM} stroke={PROP_INK} strokeWidth="1.5" />
      <circle cx="10" cy="10" r="6.2" fill="none" stroke={PROP_INK} strokeWidth="0.8" opacity="0.35" />
      <path d="M13.4 6.6 8 8l-1.4 5.4L12 12Z" fill="#ff7a5c" stroke="#c2412a" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M10 1.4v1.4M10 17.2v1.4" stroke={PROP_INK} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
};

const FoxGuide = ({ stop = 'room', label = 'Finnegan, the café guide' }) => (
  <svg
    className="cafe-guide"
    viewBox="0 0 88 96"
    role="img"
    aria-label={label}
    focusable="false"
  >
    <g className="cafe-guide-shadow">
      <ellipse cx="44" cy="94" rx="27" ry="3.4" fill="rgba(38,49,42,.16)" />
    </g>

    <g className="cafe-guide-body">
      {/* Apron and shoulders, in the room's own green. */}
      <path d="M14 96V85c0-11 9-19 20-19h20c11 0 20 8 20 19v11Z" fill={APRON} />
      <path d="M30 66h28v10a14 14 0 0 1-28 0Z" fill={CREAM} />
      <path d="M44 76v20" stroke={APRON} strokeWidth="1.4" opacity="0.22" />
      <rect x="48" y="82" width="10" height="8" rx="1.2" fill={APRON} opacity="0.16" />

      {/* The arm, drawn behind the prop. */}
      <path
        className="cafe-guide-arm"
        d="M74 78c6 1 9 5 9 10v8"
        fill="none"
        stroke={APRON}
        strokeWidth="9"
        strokeLinecap="round"
      />

      {/* A neck, so the head sits on the shoulders instead of floating over them. */}
      <rect x="38" y="50" width="12" height="18" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.2" />

      <g transform="translate(12 4)">
        <g className="cafe-guide-ear is-left">
          <path d="M14 26 9 7l17 9Z" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M15.5 23.5 12.6 12l9.6 5.4Z" fill={CREAM} />
        </g>
        <g className="cafe-guide-ear is-right">
          <path d="M50 26 55 7 38 16Z" fill={FUR} stroke={FUR_DEEP} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M48.5 23.5 51.4 12l-9.6 5.4Z" fill={CREAM} />
        </g>
        <path
          d="M32 15c11.6 0 20 7.6 20 18.8C52 45.6 43.4 55 32 55S12 45.6 12 33.8C12 22.6 20.4 15 32 15Z"
          fill={FUR}
          stroke={FUR_DEEP}
          strokeWidth="1.6"
        />
        <path d="M12.6 36c3.6-3.4 9.2-3 12.4.6-2.4 5.8-7.4 8.4-11.6 6.8-2.4-1-2.8-5.2-.8-7.4Z" fill={CREAM} />
        <path d="M51.4 36c-3.6-3.4-9.2-3-12.4.6 2.4 5.8 7.4 8.4 11.6 6.8 2.4-1 2.8-5.2.8-7.4Z" fill={CREAM} />
        <path d="M32 30c5.6 0 9.6 3.4 9.6 8.2 0 5.6-4.2 10-9.6 10s-9.6-4.4-9.6-10c0-4.8 4-8.2 9.6-8.2Z" fill={CREAM} />
        <path d="M32 39.4c2 0 3.4 1.2 3.4 2.7S33.7 45 32 45s-3.4-1.4-3.4-2.9 1.4-2.7 3.4-2.7Z" fill={INK} />
        <g className="cafe-guide-eye is-left">
          <ellipse cx="24" cy="30.6" rx="3.1" ry="3.7" fill="#43240f" />
          <circle cx="25.1" cy="29.3" r="1.15" fill="#fffaf0" />
        </g>
        <g className="cafe-guide-eye is-right">
          <ellipse cx="40" cy="30.6" rx="3.1" ry="3.7" fill="#43240f" />
          <circle cx="41.1" cy="29.3" r="1.15" fill="#fffaf0" />
        </g>
        <path d="M20.4 24.6c1.8-1.2 4.4-1.2 6 0" stroke={FUR_DEEP} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <path d="M37.6 24.6c1.6-1.2 4.2-1.2 6 0" stroke={FUR_DEEP} strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </g>

      <Prop stop={stop} />
    </g>
  </svg>
);

export default FoxGuide;
