/**
 * Where the café is. The map is drawn here rather than embedded, so it needs no key, no
 * third-party request and no cookie banner.
 *
 * It is an aerial view, not a diagram: tarmac with seams and speckle, kerbs with a lit
 * and a shaded edge, cars seen from above, neighbours under pitched tiled roofs, the café
 * under its own roof with a chimney and the awning canopy spread over the pavement, and a
 * garden with mown stripes, layered tree canopies, a stone-edged pond and two parasols.
 * Every shadow falls the same way, because the light does.
 *
 * It stays usable: parking, the green door and the garden gate are real buttons (pointer,
 * keyboard, focus ring) that describe themselves in a detail card, and the whole plan
 * zooms without leaving the page. The café plot carries a live dot with the number of free
 * tables, from the same `floor` data as the hero.
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight, Check, Clipboard, Clock3, MapPin, Minus, Navigation, Phone, Plus, RotateCcw,
} from 'lucide-react';
import { directionsUrl, hoursLabel, isOpenNow } from '../../config/cafeProfile';

const MAP_SPOTS = {
  parking: {
    title: 'Parking on the side street',
    body: 'Three nose-in bays off the lane, a few steps from the door. The bays are drawn on the plan.',
    ring: { x: 36, y: 154, w: 94, h: 110, r: 6 },
  },
  door: {
    title: 'The green door',
    body: 'The way in, under the striped awning. Two minutes on foot from the main road.',
    ring: { x: 166, y: 184, w: 54, h: 64, r: 6 },
  },
  garden: {
    title: 'The garden gate',
    body: 'The garden opens off the back of the café: a gravel path, the pond, and two tables under the trees.',
    ring: { x: 362, y: 150, w: 188, h: 206, r: 8 },
  },
};

const ZOOM_STEP = 0.45;

const MapSpot = ({ id, active, onPick, children }) => {
  const spot = MAP_SPOTS[id];
  const ring = spot.ring;
  return (
    <g
      className={'lwc-map-spot' + (active ? ' is-on' : '')}
      role="button"
      tabIndex={0}
      aria-label={spot.title}
      aria-pressed={active}
      onClick={() => onPick(id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onPick(id);
        } else if (event.key === 'Escape') {
          onPick(null);
        }
      }}
      onFocus={() => onPick(id)}
      onBlur={() => onPick(null)}
    >
      {children}
      <rect
        className="lwc-map-spot-ring"
        x={ring.x}
        y={ring.y}
        width={ring.w}
        height={ring.h}
        rx={ring.r}
      />
    </g>
  );
};

const VisitSection = ({ profile, floor = null }) => {
  const [copied, setCopied] = useState(false);
  const [activeSpot, setActiveSpot] = useState(null);
  const [zoom, setZoom] = useState(0);
  const copyTimer = useRef(0);
  const open = isOpenNow(profile.hours);
  const free = floor && Number.isFinite(floor.free) ? floor.free : null;
  const spot = activeSpot ? MAP_SPOTS[activeSpot] : null;
  const zoomFactor = 1 + zoom * ZOOM_STEP;

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const copyAddress = async () => {
    try {
      await navigator.clipboard?.writeText(profile.address);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard access can be refused; the address is on screen either way.
      setCopied(false);
    }
  };

  // A tap or a focus shows the note; a tap on the paper puts it away. Hover only
  // highlights the marker, so a touch device never flashes a note on and off.
  const pickSpot = (id) => setActiveSpot(id);

  return (
    <section className="lwc-visit" id="visit" aria-labelledby="lwc-visit-title" data-reveal>
      <div className="lwc-visit-grid">
        <div className="lwc-visit-copy">
          <span className="lwc-kicker">Find us</span>
          <h2 id="lwc-visit-title">A little room off the main road.</h2>
          {open !== null && (
            <span className={'lwc-visit-open' + (open ? ' is-open' : '')}>
              <i aria-hidden="true" />
              {open ? 'Open now' : 'Closed right now'}
            </span>
          )}
          <address className="lwc-visit-address">
            <MapPin size={17} aria-hidden="true" />
            <span>{profile.address}</span>
          </address>
          <ul className="lwc-visit-facts">
            <li><Clock3 size={15} />{hoursLabel(profile.hours)}</li>
            <li><Phone size={15} /><a href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a></li>
          </ul>
          <div className="lwc-visit-actions">
            <a
              className="lwc-btn"
              href={directionsUrl(profile.address)}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation size={16} />
              Get directions
            </a>
            <a className="lwc-visit-call" href={`tel:${profile.phone.replace(/\s/g, '')}`}>
              Call the café
              <ArrowUpRight size={14} />
            </a>
            <button className="lwc-visit-copy-btn" type="button" onClick={copyAddress}>
              {copied ? <Check size={14} /> : <Clipboard size={14} />}
              {copied ? 'Address copied' : 'Copy address'}
            </button>
          </div>
          <p className="lwc-visit-note">
            Parking is on the side street; the garden entrance is the green door on the left.
          </p>
        </div>

        <figure className="lwc-map">
          <div className="lwc-map-stage">
            <svg
              viewBox="0 0 560 400"
              role="group"
              aria-labelledby="lwc-map-title"
              aria-describedby="lwc-map-desc"
              onClick={(event) => {
                if (!event.target.closest?.('.lwc-map-spot')) setActiveSpot(null);
              }}
            >
              <title id="lwc-map-title">An aerial view of Little Window Café</title>
              <desc id="lwc-map-desc">
                Main Road runs across the top, with a zebra crossing and Side Lane dropping south
                from it. The café sits on the lane under a tiled roof with a chimney and a striped
                awning over the green door; three parked cars, their shadows falling south-east, fill
                the bays opposite. The garden terrace and its stone-edged pond sit behind the café,
                with two tables under parasols. Parking, the door and the garden gate can each be
                selected to read a short note.
              </desc>

              <defs>
                <linearGradient id="lwc-map-asphalt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#7b7f74" />
                  <stop offset="1" stopColor="#6a6e64" />
                </linearGradient>
                <linearGradient id="lwc-map-lane" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#71756b" />
                  <stop offset="0.5" stopColor="#7d8176" />
                  <stop offset="1" stopColor="#6d716a" />
                </linearGradient>
                <linearGradient id="lwc-map-paving" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#d5d1c0" />
                  <stop offset="1" stopColor="#c4c0ae" />
                </linearGradient>
                <radialGradient id="lwc-map-water" cx="0.42" cy="0.34" r="0.78">
                  <stop offset="0" stopColor="#a4c8c0" />
                  <stop offset="0.62" stopColor="#7fa8a2" />
                  <stop offset="1" stopColor="#5d8480" />
                </radialGradient>
                <radialGradient id="lwc-map-canopy" cx="0.36" cy="0.3" r="0.78">
                  <stop offset="0" stopColor="#bcd3a4" />
                  <stop offset="0.58" stopColor="#93ad7c" />
                  <stop offset="1" stopColor="#6c8860" />
                </radialGradient>
                <radialGradient id="lwc-map-warm" cx="0.5" cy="0.5" r="0.5">
                  <stop offset="0" stopColor="#ffd79a" stopOpacity="0.95" />
                  <stop offset="1" stopColor="#ffd79a" stopOpacity="0" />
                </radialGradient>
                <pattern id="lwc-map-speck" width="16" height="16" patternUnits="userSpaceOnUse">
                  <circle cx="3" cy="5" r="0.7" fill="#ffffff" opacity="0.09" />
                  <circle cx="10" cy="11" r="0.6" fill="#1b201c" opacity="0.14" />
                  <circle cx="13" cy="3" r="0.5" fill="#ffffff" opacity="0.06" />
                  <circle cx="7" cy="14" r="0.45" fill="#1b201c" opacity="0.1" />
                </pattern>
                <pattern id="lwc-map-tiles" width="9" height="6" patternUnits="userSpaceOnUse">
                  <path d="M0 5.6h9" stroke="#000000" strokeOpacity="0.16" strokeWidth="0.9" />
                  <path d="M0 0.4h9" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="0.7" />
                  <path d="M4.5 0.4v5.2" stroke="#000000" strokeOpacity="0.05" strokeWidth="0.6" />
                </pattern>
                <pattern id="lwc-map-mown" width="20" height="20" patternUnits="userSpaceOnUse">
                  <rect width="10" height="20" fill="#ffffff" opacity="0.06" />
                  <rect x="10" width="10" height="20" fill="#1c2a1b" opacity="0.045" />
                </pattern>
                <filter id="lwc-map-soft" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="3" />
                </filter>
                <g id="lwc-map-car">
                  <rect x="-11" y="-20" width="22" height="40" rx="7.5" fill="#3d4a43" />
                  <rect x="-8.6" y="-16" width="17.2" height="32" rx="5.5" fill="#6d7a72" />
                  <path d="M-8.2 -7.5h16.4l-2.6 7.4h-11.2z" fill="#cddad4" opacity="0.82" />
                  <path d="M-8.2 8.6h16.4l-2.6-6.6h-11.2z" fill="#a2b2aa" opacity="0.72" />
                  <rect x="-8.6" y="-13" width="17.2" height="1.6" fill="#8b9790" opacity="0.55" />
                  <rect x="-13" y="-6.4" width="2.6" height="4.4" rx="1" fill="#2b332e" />
                  <rect x="10.4" y="-6.4" width="2.6" height="4.4" rx="1" fill="#2b332e" />
                  <rect x="-9" y="-21" width="5.6" height="2.4" rx="1" fill="#efe9d6" opacity="0.9" />
                  <rect x="3.4" y="-21" width="5.6" height="2.4" rx="1" fill="#efe9d6" opacity="0.9" />
                  <rect x="-9" y="18.6" width="5.6" height="2.4" rx="1" fill="#bd5f4a" opacity="0.9" />
                  <rect x="3.4" y="18.6" width="5.6" height="2.4" rx="1" fill="#bd5f4a" opacity="0.9" />
                </g>
                <g id="lwc-map-scooter">
                  <rect x="-5" y="-13" width="10" height="26" rx="4" fill="#4c5650" />
                  <rect x="-3.4" y="-9" width="6.8" height="9" rx="2.4" fill="#8b9992" />
                  <circle cx="0" cy="-13" r="3.4" fill="#2a312d" />
                  <circle cx="0" cy="13" r="3.4" fill="#2a312d" />
                  <rect x="-1.6" y="-3" width="3.2" height="7" rx="1.2" fill="#b5875f" />
                </g>
                <g id="lwc-map-parasol">
                  <ellipse cx="4" cy="6" rx="19" ry="12" fill="#2b3a2e" opacity="0.18" filter="url(#lwc-map-soft)" />
                  <circle r="17.5" fill="#e7e0cc" stroke="#b9b09a" strokeWidth="1.2" />
                  <g stroke="#bdb49f" strokeWidth="0.9" opacity="0.85">
                    <path d="M0 -17.5V17.5M-17.5 0H17.5M-12.4 -12.4L12.4 12.4M-12.4 12.4L12.4 -12.4" />
                  </g>
                  <circle r="3.4" fill="#8a9a7d" stroke="#6d7f5f" strokeWidth="0.9" />
                </g>
                <g id="lwc-map-tree">
                  <ellipse cx="6" cy="7" rx="17" ry="14" fill="#22301f" opacity="0.2" filter="url(#lwc-map-soft)" />
                  <circle r="18" fill="url(#lwc-map-canopy)" />
                  <circle cx="-5" cy="-4" r="11" fill="#c0d6a9" opacity="0.55" />
                  <circle cx="6" cy="4" r="9" fill="#7d9668" opacity="0.4" />
                  <circle r="1.6" fill="#5c6f4d" opacity="0.6" />
                </g>
                <g id="lwc-map-roof-tile">
                  <rect width="100%" height="100%" fill="#9a9081" />
                  <rect width="100%" height="100%" fill="url(#lwc-map-tiles)" />
                </g>
              </defs>

              {/* ---- Ground ------------------------------------------------ */}
              <rect width="560" height="400" fill="#c3c8b5" />
              <rect width="560" height="400" fill="url(#lwc-map-speck)" opacity="0.5" />

              <g className="lwc-map-plan" style={{ transform: `scale(${zoomFactor})` }}>
                {/* ---- Main Road -------------------------------------------- */}
                <g>
                  <rect x="0" y="76" width="560" height="50" fill="url(#lwc-map-asphalt)" />
                  <rect x="0" y="76" width="560" height="50" fill="url(#lwc-map-speck)" />
                  <path d="M0 84h560M0 118h560" stroke="#eceadb" strokeWidth="1.3" opacity="0.5" />
                  <path d="M0 101h560" stroke="#e6e3d2" strokeWidth="1.6" strokeDasharray="16 13" opacity="0.62" />
                  <path d="M0 90c60 4 120-3 180 1s120 6 180 2 140-5 200-1" stroke="#4f534b" strokeWidth="1.1" opacity="0.3" fill="none" />
                  <path d="M0 112c70-3 140 4 210 1s150-5 220-2 80 3 130 1" stroke="#4f534b" strokeWidth="0.9" opacity="0.22" fill="none" />
                  <g fill="#f2f0e4" opacity="0.82">
                    <rect x="292" y="84" width="6" height="34" />
                    <rect x="303" y="84" width="6" height="34" />
                    <rect x="314" y="84" width="6" height="34" />
                    <rect x="325" y="84" width="6" height="34" />
                    <rect x="336" y="84" width="6" height="34" />
                  </g>
                </g>

                {/* ---- Pavements -------------------------------------------- */}
                <g>
                  <rect x="0" y="62" width="560" height="14" fill="url(#lwc-map-paving)" />
                  <rect x="0" y="126" width="132" height="16" fill="url(#lwc-map-paving)" />
                  <rect x="168" y="126" width="392" height="16" fill="url(#lwc-map-paving)" />
                  <g stroke="#a8a697" strokeWidth="0.8" opacity="0.6">
                    <path d="M24 62v14M64 62v14M104 62v14M144 62v14M184 62v14M224 62v14M264 62v14M304 62v14M344 62v14M384 62v14M424 62v14M464 62v14M504 62v14" />
                    <path d="M24 126v16M64 126v16M104 126v16M196 126v16M236 126v16M276 126v16M316 126v16M356 126v16M396 126v16M436 126v16M476 126v16M516 126v16" />
                  </g>
                  <path d="M0 76h560M0 126h560" stroke="#b7b3a2" strokeWidth="1.1" />
                  <path d="M0 77.6h560M0 124.4h560" stroke="#e5e1d0" strokeWidth="0.9" opacity="0.7" />
                </g>

                {/* ---- Side Lane -------------------------------------------- */}
                <g>
                  <rect x="132" y="126" width="36" height="274" fill="url(#lwc-map-lane)" />
                  <rect x="132" y="126" width="36" height="274" fill="url(#lwc-map-speck)" />
                  <path d="M150 136v256" stroke="#e2dfd0" strokeWidth="1.2" strokeDasharray="10 11" opacity="0.5" />
                  <path d="M132 142v258M168 142v258" stroke="#c9c5b4" strokeWidth="1.2" opacity="0.75" />
                  <path d="M168 140c8 0 14 6 14 14" stroke="#e5e2d2" strokeWidth="1.4" fill="none" opacity="0.7" />
                  <path d="M132 140c-8 0-14 6-14 14" stroke="#d9d5c4" strokeWidth="1.4" fill="none" opacity="0.7" />
                </g>

                {/* ---- Neighbours: three pitched roofs ---------------------- */}
                <g className="lwc-map-shops">
                  {/* house one */}
                  <g>
                    <rect x="26" y="22" width="102" height="46" rx="1.5" fill="#2a312b" opacity="0.22" filter="url(#lwc-map-soft)" />
                    <rect x="20" y="14" width="102" height="46" fill="#9d9282" stroke="#6f675a" strokeWidth="1.4" />
                    <rect x="20" y="14" width="102" height="46" fill="url(#lwc-map-tiles)" />
                    <rect x="20" y="14" width="102" height="20" fill="#ffffff" opacity="0.1" />
                    <path d="M20 36h102" stroke="#7c7364" strokeWidth="2" />
                    <path d="M20 14h102" stroke="#c1b8a6" strokeWidth="1.1" />
                    <rect x="84" y="42" width="15" height="10" fill="#cbd4cb" stroke="#6f675a" strokeWidth="0.9" />
                    <rect x="86" y="44" width="11" height="6" fill="#dfe9e2" opacity="0.7" />
                    <rect x="102" y="18" width="11" height="9" fill="#8d938c" stroke="#5f655e" strokeWidth="0.8" />
                    <rect x="104" y="20" width="7" height="5" fill="#b4bab2" opacity="0.7" />
                    <rect x="34" y="17" width="9" height="9" fill="#8d6d5b" stroke="#5d4a3f" strokeWidth="0.9" />
                    <g fill="#f4f2e8" opacity="0.45">
                      <circle cx="39" cy="13" r="2.6" />
                      <circle cx="44" cy="8.4" r="3.6" />
                      <circle cx="50" cy="5" r="2.4" />
                    </g>
                  </g>
                  {/* house two */}
                  <g>
                    <rect x="196" y="24" width="104" height="42" rx="1.5" fill="#2a312b" opacity="0.2" filter="url(#lwc-map-soft)" />
                    <rect x="190" y="16" width="104" height="42" fill="#8f8779" stroke="#6b6357" strokeWidth="1.4" />
                    <rect x="190" y="16" width="104" height="42" fill="url(#lwc-map-tiles)" />
                    <rect x="190" y="16" width="14" height="42" fill="#ffffff" opacity="0.07" />
                    <path d="M242 16v42" stroke="#786f61" strokeWidth="2" />
                    <rect x="206" y="26" width="16" height="11" fill="#cfd8cf" stroke="#6b6357" strokeWidth="0.9" />
                    <rect x="208" y="28" width="12" height="7" fill="#e5eee6" opacity="0.65" />
                    <rect x="262" y="20" width="10" height="8" fill="#8d938c" stroke="#5f655e" strokeWidth="0.8" />
                  </g>
                  {/* house three */}
                  <g>
                    <rect x="386" y="22" width="138" height="46" rx="1.5" fill="#2a312b" opacity="0.22" filter="url(#lwc-map-soft)" />
                    <rect x="380" y="14" width="138" height="46" fill="#9b8a76" stroke="#6e6053" strokeWidth="1.4" />
                    <rect x="380" y="14" width="138" height="46" fill="url(#lwc-map-tiles)" />
                    <rect x="380" y="14" width="138" height="22" fill="#ffffff" opacity="0.09" />
                    <path d="M380 36h138" stroke="#7b6e60" strokeWidth="2" />
                    <rect x="396" y="40" width="18" height="12" fill="#ccd5cc" stroke="#6e6053" strokeWidth="0.9" />
                    <rect x="470" y="22" width="14" height="10" fill="#8d938c" stroke="#5f655e" strokeWidth="0.8" />
                    <rect x="492" y="18" width="10" height="10" fill="#8b6c59" stroke="#5c4a3f" strokeWidth="0.9" />
                    <g fill="#f4f2e8" opacity="0.42">
                      <circle cx="497" cy="14" r="2.4" />
                      <circle cx="502" cy="9.6" r="3.2" />
                      <circle cx="507" cy="6" r="2.2" />
                    </g>
                  </g>
                </g>

                {/* ---- Car park and workshop -------------------------------- */}
                <g className="lwc-map-parking">
                  <rect x="40" y="162" width="88" height="100" rx="2" fill="#6f736a" />
                  <rect x="40" y="162" width="88" height="100" rx="2" fill="url(#lwc-map-speck)" />
                  <rect x="40" y="162" width="88" height="100" rx="2" fill="none" stroke="#d9d6c6" strokeWidth="1.4" opacity="0.75" />
                  <path d="M41 212h86" stroke="#eceada" strokeWidth="1.6" opacity="0.8" />
                  <path d="M69 214v44M97 214v44" stroke="#eceada" strokeWidth="1.4" opacity="0.7" />
                  <path d="M54 214v44M82 214v44M110 214v44" stroke="#eceada" strokeWidth="1.1" opacity="0.45" />
                  <text x="84" y="180" textAnchor="middle" fill="#efece0" fontSize="17" fontFamily="'DM Mono', monospace" fontWeight="500" opacity="0.85">P</text>
                  <use href="#lwc-map-car" transform="translate(55 238)" />
                  <use href="#lwc-map-car" transform="translate(83 238)" />
                  <use href="#lwc-map-car" transform="translate(111 238)" />
                  <use href="#lwc-map-scooter" transform="translate(55 187)" />
                </g>

                <g className="lwc-map-shops">
                  <g>
                    <rect x="38" y="292" width="88" height="68" rx="1.5" fill="#2a312b" opacity="0.2" filter="url(#lwc-map-soft)" />
                    <rect x="32" y="284" width="88" height="68" fill="#8e8678" stroke="#696155" strokeWidth="1.4" />
                    <rect x="32" y="284" width="88" height="68" fill="url(#lwc-map-tiles)" />
                    <rect x="32" y="284" width="88" height="18" fill="#ffffff" opacity="0.08" />
                    <path d="M76 284v68" stroke="#776e60" strokeWidth="1.8" />
                    <rect x="42" y="312" width="16" height="12" fill="#ccd5cc" stroke="#696155" strokeWidth="0.9" />
                    <rect x="92" y="296" width="10" height="9" fill="#8d938c" stroke="#5f655e" strokeWidth="0.8" />
                  </g>
                </g>

                {/* ---- The garden ------------------------------------------- */}
                <g className="lwc-map-garden">
                  <rect x="362" y="150" width="188" height="206" rx="6" fill="#9cae84" />
                  <rect x="362" y="150" width="188" height="206" rx="6" fill="url(#lwc-map-mown)" />
                  <rect x="362" y="150" width="188" height="206" rx="6" fill="none" stroke="#6f8360" strokeWidth="1.8" />
                  <path d="M366 154h180v198" fill="none" stroke="#7f9469" strokeWidth="2.4" strokeDasharray="8 7" opacity="0.5" />

                  {/* gravel walk from the gate */}
                  <path d="M362 226h38q20 0 28 17t28 17h42" fill="none" stroke="#ddd4bd" strokeWidth="13" strokeLinecap="round" />
                  <path d="M362 226h38q20 0 28 17t28 17h42" fill="none" stroke="#b9ab8e" strokeWidth="13" strokeLinecap="round" strokeDasharray="1.5 7" opacity="0.55" />
                  <path d="M362 226h38q20 0 28 17t28 17h42" fill="none" stroke="#efe8d4" strokeWidth="1" strokeDasharray="3 8" opacity="0.5" />

                  {/* pond with stone edging */}
                  <ellipse cx="474" cy="276" rx="38" ry="22" fill="#c9c1ab" />
                  <ellipse cx="474" cy="276" rx="35" ry="19.5" fill="url(#lwc-map-water)" />
                  <g stroke="#d8d2c0" strokeWidth="2.4" strokeDasharray="3 5" opacity="0.75">
                    <ellipse cx="474" cy="276" rx="37" ry="21" fill="none" />
                  </g>
                  <ellipse cx="462" cy="268" rx="16" ry="6" fill="#cfe3da" opacity="0.55" />
                  <path d="M462 286c8 3 18 2 24-2" stroke="#cfe3da" strokeWidth="1.2" fill="none" opacity="0.5" />
                  <g fill="#8fae7c" opacity="0.9">
                    <ellipse cx="488" cy="282" rx="5.6" ry="3.2" />
                    <ellipse cx="458" cy="284" rx="4.6" ry="2.6" />
                    <circle cx="492" cy="279" r="1.6" fill="#e7d7e2" />
                  </g>
                  <g stroke="#7d9a63" strokeWidth="1.2" opacity="0.8">
                    <path d="M444 300v-7M448 301v-5M506 258v-6M510 259v-5" />
                  </g>

                  {/* gate posts, where the garden meets the café */}
                  <rect x="358" y="212" width="7" height="10" rx="1.4" fill="#33503f" />
                  <rect x="358" y="238" width="7" height="10" rx="1.4" fill="#33503f" />

                  {/* two parasols over the terrace */}
                  <use href="#lwc-map-parasol" transform="translate(396 306)" />
                  <use href="#lwc-map-parasol" transform="translate(434 330) scale(0.86)" />

                  <use href="#lwc-map-tree" transform="translate(520 282) scale(1.05)" />
                  <use href="#lwc-map-tree" transform="translate(398 178) scale(0.8)" />
                  <use href="#lwc-map-tree" transform="translate(534 330) scale(0.66)" />

                  <text x="372" y="348" fill="#5f7450" fontSize="7.4" fontFamily="'DM Mono', monospace" letterSpacing="1.3" opacity="0.85">GARDEN TERRACE</text>
                </g>

                {/* ---- The café: a roof, a chimney, an awning ---------------- */}
                <g className="lwc-map-cafe">
                  <rect x="214" y="166" width="136" height="122" rx="2" fill="#232d25" opacity="0.26" filter="url(#lwc-map-soft)" />
                  <rect x="208" y="156" width="136" height="122" fill="#9d6d54" stroke="#5f4436" strokeWidth="1.6" />
                  <rect x="208" y="156" width="136" height="122" fill="url(#lwc-map-tiles)" opacity="0.9" />
                  <rect x="208" y="156" width="136" height="56" fill="#ffffff" opacity="0.08" />
                  <path d="M208 214h136" stroke="#6d4c3c" strokeWidth="2.6" />
                  <path d="M208 156h136" stroke="#c9a487" strokeWidth="1.2" opacity="0.8" />

                  {/* skylight on the north slope */}
                  <rect x="236" y="180" width="46" height="20" rx="1.5" fill="#c9d6cd" stroke="#5f4436" strokeWidth="1.1" />
                  <rect x="238" y="182" width="42" height="16" fill="#e2ece6" opacity="0.55" />
                  <path d="M259 180v20" stroke="#8fa197" strokeWidth="0.9" />

                  {/* chimney with smoke drifting south-east */}
                  <rect x="302" y="164" width="13" height="13" rx="1" fill="#8a6753" stroke="#5b4335" strokeWidth="1" />
                  <rect x="304" y="166" width="9" height="9" fill="#b08a70" opacity="0.65" />
                  <g fill="#f1efe6" opacity="0.4">
                    <circle cx="321" cy="171" r="3.2" />
                    <circle cx="328" cy="178" r="4.4" />
                    <circle cx="337" cy="187" r="3.4" />
                    <circle cx="345" cy="197" r="2.4" />
                  </g>

                  {/* awning canopy over the green door, seen from above */}
                  <g className="lwc-map-awning">
                    <ellipse cx="196" cy="232" rx="30" ry="34" fill="#ffe6b8" opacity="0.35" filter="url(#lwc-map-soft)" />
                    <rect x="176" y="192" width="34" height="58" fill="#b8452e" stroke="#7d2c1e" strokeWidth="1.2" />
                    <g fill="#f4ecdc" opacity="0.92">
                      <rect x="176" y="199" width="34" height="7" />
                      <rect x="176" y="213" width="34" height="7" />
                      <rect x="176" y="227" width="34" height="7" />
                      <rect x="176" y="241" width="34" height="7" />
                    </g>
                    <path d="M176 250h34" stroke="#8f2f1e" strokeWidth="2.4" />
                    <text x="193" y="186" textAnchor="middle" fill="#f6efe0" fontSize="6.4" fontFamily="'DM Mono', monospace" letterSpacing="0.9" opacity="0.9">LITTLE WINDOW</text>
                  </g>
                  <rect x="205" y="206" width="5" height="26" fill="#1d2b22" />
                  <rect x="206" y="208" width="3" height="22" fill="#ffd79a" opacity="0.9" />
                  <rect x="204" y="232" width="9" height="4" fill="#e8dcc4" opacity="0.8" />

                  {/* live free-table chip, from the same floor as the hero */}
                  {free !== null && (
                    <g className="lwc-map-live">
                      <rect x="232" y="242" width="88" height="24" rx="3" fill="#f8f4e6" opacity="0.96" />
                      <rect x="232" y="242" width="88" height="24" rx="3" fill="none" stroke="#2f4a3a" strokeWidth="1.1" opacity="0.7" />
                      <circle cx="244" cy="254" r="3.6" fill={free > 0 ? '#4f8a63' : '#c2412a'} />
                      <text x="253" y="257.4" fill="#2f4a3a" fontSize="8.2" fontFamily="'DM Mono', monospace" letterSpacing="0.4">
                        {free} FREE · LIVE
                      </text>
                    </g>
                  )}

                  <g className="lwc-map-pin">
                    <circle className="lwc-map-halo" cx="204" cy="219" r="8" />
                    <circle cx="204" cy="219" r="5.4" fill="#ff7a5c" stroke="#22382b" strokeWidth="1.5" />
                  </g>
                </g>

                {/* ---- The walk in from the road ---------------------------- */}
                <path
                  className="lwc-map-route"
                  d="M148 120v58q0 16 16 16h34q10 0 10 10v6"
                  fill="none"
                  stroke="#ffe4d6"
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.5"
                />
                <path
                  className="lwc-map-route"
                  d="M148 120v58q0 16 16 16h34q10 0 10 10v6"
                  fill="none"
                  stroke="#ff7a5c"
                  strokeWidth="2.2"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                <circle className="lwc-map-walker" r="5">
                  <animateMotion
                    dur="9s"
                    repeatCount="indefinite"
                    rotate="auto"
                    path="M148 120v58q0 16 16 16h34q10 0 10 10v6"
                  />
                </circle>
                <g className="lwc-map-chip">
                  <rect x="156" y="148" width="70" height="17" rx="2" fill="#fbf7ee" opacity="0.95" stroke="#2f4a3a" strokeWidth="1.2" />
                  <text x="191" y="160" textAnchor="middle" fill="#2f4a3a" fontSize="7.4" fontFamily="'DM Mono', monospace" letterSpacing="0.7">2 MIN WALK</text>
                </g>

                {/* ---- Orientation ------------------------------------------ */}
                <text x="26" y="56" fill="#6d7367" fontSize="8" fontFamily="'DM Mono', monospace" letterSpacing="1.6">MAIN ROAD</text>
                <text x="122" y="296" transform="rotate(-90 122 296)" fill="#6d7367" fontSize="7.6" fontFamily="'DM Mono', monospace" letterSpacing="1.3">SIDE LANE</text>

                <g className="lwc-map-compass">
                  <circle cx="40" cy="368" r="17" fill="#f7f4e8" opacity="0.95" stroke="#3c4a3e" strokeWidth="1.5" />
                  <path d="M40 355l4.6 13-4.6-2.6-4.6 2.6z" fill="#c2412a" stroke="#8f2f1e" strokeWidth="0.7" strokeLinejoin="round" />
                  <text x="40" y="352" textAnchor="middle" fill="#3c4a3e" fontSize="5.6" fontFamily="'DM Mono', monospace">N</text>
                </g>
                <g className="lwc-map-scale">
                  <path d="M76 380h46" stroke="#5a6157" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M76 376v8M99 378v4M122 376v8" stroke="#5a6157" strokeWidth="1.3" strokeLinecap="round" />
                  <text x="76" y="372" fill="#6d7367" fontSize="7" fontFamily="'DM Mono', monospace" letterSpacing="0.7">50 M</text>
                </g>

                {/* ---- Hotspots: real buttons, drawn over the plan ----------- */}
                <MapSpot id="parking" active={activeSpot === 'parking'} onPick={pickSpot}>
                  <rect x="40" y="162" width="88" height="100" fill="transparent" />
                </MapSpot>
                <MapSpot id="door" active={activeSpot === 'door'} onPick={pickSpot}>
                  <rect x="174" y="190" width="38" height="62" fill="transparent" />
                </MapSpot>
                <MapSpot id="garden" active={activeSpot === 'garden'} onPick={pickSpot}>
                  <rect x="362" y="150" width="188" height="206" fill="transparent" />
                </MapSpot>
              </g>
            </svg>

            <div className="lwc-map-tools" role="group" aria-label="Map controls">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, z + 1))}
                disabled={zoom >= 2}
                aria-label="Zoom in on the plan"
              >
                <Plus size={15} />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0, z - 1))}
                disabled={zoom <= 0}
                aria-label="Zoom out of the plan"
              >
                <Minus size={15} />
              </button>
              <button
                type="button"
                className="lwc-map-reset"
                onClick={() => setZoom(0)}
                disabled={zoom === 0}
                aria-label="Reset the map view"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>

            {spot && (
              <p className="lwc-map-tip" role="status">
                <b>{spot.title}</b>
                <span>{spot.body}</span>
              </p>
            )}
          </div>

          <div className="lwc-map-legend" aria-label="Map legend">
            <span><i data-swatch="cafe" aria-hidden="true" />Café</span>
            <span><i data-swatch="garden" aria-hidden="true" />Garden</span>
            <span><i data-swatch="parking" aria-hidden="true" />Parking</span>
            <span><i data-swatch="route" aria-hidden="true" />Walk</span>
          </div>

          <figcaption>
            <span><MapPin size={13} />{profile.name} · {profile.locality}</span>
            <a href={directionsUrl(profile.address)} target="_blank" rel="noreferrer">
              Open in maps
              <ArrowUpRight size={13} />
            </a>
          </figcaption>
        </figure>
      </div>
    </section>
  );
};

export default VisitSection;
