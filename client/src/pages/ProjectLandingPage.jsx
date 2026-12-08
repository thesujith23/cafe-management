import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, CalendarDays, ChefHat, Coffee, Eye, Menu, Utensils, X } from 'lucide-react';
import BookingModal from '../components/cafe/BookingModal';
import GuestJourney from '../components/landing/GuestJourney';
import FloorPlanner from '../components/landing/FloorPlanner';
import VisitSection from '../components/landing/VisitSection';
import FoodTurntable from '../components/landing/FoodTurntable';
import { settingsApi, tableApi } from '../api/apiServices';
import { useSocket } from '../context/SocketContext';
import { summariseTables } from '../utils/tableAvailability';
import { CAFE_PROFILE, hoursLabel, profileFromSettings } from '../config/cafeProfile';
import '../styles/landing-window.css';
import '../styles/landing-guide.css';

const ENTRY_ROUTE = 'M92 566C226 566 268 480 400 480S568 524 682 456S836 366 904 356';

function ProjectLandingPage() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const windowRef = useRef(null);
  const entryTimers = useRef([]);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingTable, setBookingTable] = useState('');
  const [bookingStartsAt, setBookingStartsAt] = useState('');
  const [booked, setBooked] = useState(null);
  const [tables, setTables] = useState(null);
  const [floorOffline, setFloorOffline] = useState(false);
  const [profile, setProfile] = useState(CAFE_PROFILE);
  const [entry, setEntry] = useState(null);
  const [doorOpening, setDoorOpening] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const menuButtonRef = useRef(null);
  const menuPanelRef = useRef(null);
  const { socket } = useSocket();

  // The phone menu: a paper sheet over the page. It closes on Escape or a tap on the
  // scrim, locks the page behind it, moves focus into the sheet and hands it back to
  // the button that opened it — the same contract as the app's Modal.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const opener = menuButtonRef.current;
    const panel = menuPanelRef.current;
    const focusables = () => Array.from(
      panel?.querySelectorAll('a[href], button:not([disabled])') || [],
    ).filter((element) => element.offsetParent !== null);
    focusables()[0]?.focus({ preventScroll: true });

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  // Which section the reader is in, so the header can say it instead of only offering
  // links. One observer, no scroll frame.
  useEffect(() => {
    const sections = ['how', 'book', 'visit']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // The floor is live: read it once, then follow the socket and re-read whenever the tab
  // comes back, so a guest never reads a count that is an hour old.
  useEffect(() => {
    let active = true;
    const load = () => {
      tableApi
        .getTables()
        .then((response) => {
          if (!active) return;
          const list = Array.isArray(response?.data)
            ? response.data
            : (response?.data?.tables || response?.tables || []);
          setFloorOffline(false);
          if (!list.length) return;
          setTables(list.map((table) => ({
            _id: table._id,
            tableId: table.tableId,
            displayName: table.displayName,
            capacity: table.capacity,
            status: table.status,
            // The chart shows a reserved table's own time, so it needs the booking too.
            reservation: table.reservation?.startsAt
              ? { startsAt: table.reservation.startsAt, guests: table.reservation.guests }
              : null,
          })));
        })
        .catch(() => {
          if (active) setFloorOffline(true);
        });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };

    load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', load);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
    };
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onTableStatus = (table) => {
      if (!table) return;
      setTables((prev) => {
        if (!prev) return prev;
        const key = table._id || table.tableId;
        const index = prev.findIndex((current) => (current._id || current.tableId) === key);
        if (index === -1) {
          return [...prev, {
            _id: table._id,
            tableId: table.tableId,
            displayName: table.displayName,
            capacity: table.capacity,
            status: table.status,
            reservation: table.reservation || null,
          }];
        }
        const next = [...prev];
        next[index] = {
          ...next[index],
          status: table.status,
          // A booking's time matters as much as its status: keep it on the chart.
          reservation: table.reservation || null,
        };
        return next;
      });
    };

    socket.on('table:statusUpdate', onTableStatus);
    return () => socket.off('table:statusUpdate', onTableStatus);
  }, [socket]);

  // The address, phone and hours come from the café's own settings row, so the owner
  // changes them in one place. The config file only fills in what the API cannot.
  useEffect(() => {
    let active = true;
    settingsApi
      .getSettings()
      .then((response) => {
        if (active) setProfile(profileFromSettings(response?.data));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const head = root?.querySelector('.lwc-head');
    const hero = root?.querySelector('.lwc-hero');
    const layers = Array.from(root?.querySelectorAll('[data-parallax]') || []).map((layer) => ({
      element: layer,
      host: layer.parentElement,
      speed: Number(layer.dataset.parallax) || 0,
    }));
    const pin = root?.querySelector('.lwc-hero-pin') || null;
    const galleryPin = root?.querySelector('.lwc-gallery-pin') || null;
    const howPin = root?.querySelector('.lwc-how-pin') || null;
    const howRows = Array.from(root?.querySelectorAll('.lwc-how-pin .lwc-docket-row') || []);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A thumb has no cursor, so the wall cannot answer a pointer that is never there: on
    // touch the drift is written from the scroll instead (see the paint loop).
    const coarsePointer = window.matchMedia('(hover: none)').matches;
    let frame = 0;
    // Whether a stage is actually held. Phones scroll the docket straight past, so the
    // loop has to measure that section from its own position rather than from a pin that
    // is not there — which is also why `--hero-p` used to jump to 1 on the first pixel of
    // scroll and leave the door standing open. Read on mount and on resize, never per frame.
    let heroHeld = false;
    let howHeld = false;
    const readHold = () => {
      const held = (node) => {
        if (!node) return false;
        const position = window.getComputedStyle(node).position;
        return position === 'sticky' || position === '-webkit-sticky';
      };
      heroHeld = held(hero);
      howHeld = held(howPin?.querySelector('.lwc-how-stage'));
    };
    readHold();

    const paint = () => {
      frame = 0;
      const y = window.scrollY;
      const viewportHeight = window.innerHeight;
      const heroHeight = hero?.offsetHeight || 1;
      const layerRects = reduceMotion
        ? []
        : layers.map(({ element, host, speed }) => {
          if (!host) return null;
          const rect = host.getBoundingClientRect();
          return { element, speed, top: rect.top, bottom: rect.bottom, height: rect.height };
        });

      if (head) {
        const isSolid = y > 92;
        if ((head.dataset.solid === 'true') !== isSolid) {
          head.dataset.solid = String(isSolid);
        }
      }

      if (hero && !reduceMotion) {
        // The window is held for the length of the pin, then released. Measuring the
        // travel against the pin (not the 100vh hero) means the door finishes opening
        // exactly as the page starts to move again, with no held-but-empty scroll.
        const pinHeight = pin?.offsetHeight || heroHeight;
        const travel = Math.max(1, pinHeight - viewportHeight);
        // Held: progress along the pin. Not held (phones): progress as the hero itself
        // slides up under the header, so the door still opens instead of snapping to 1.
        const progress = heroHeld
          ? Math.min(1, Math.max(0, y / travel))
          : Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / Math.max(1, heroHeight * 0.72)));
        hero.style.setProperty('--hero-p', progress.toFixed(4));
        if (coarsePointer && windowRef.current) {
          // The tilt the cursor gives a desktop, driven by the scroll on a phone.
          windowRef.current.style.setProperty('--tilt-y', `${((progress - 0.5) * 2.4).toFixed(2)}deg`);
        }
      }

      if (galleryPin && !reduceMotion) {
        // The food drum turns one full face per scroll step. Measured against the pin,
        // so it finishes its turn exactly as the section releases.
        const rect = galleryPin.getBoundingClientRect();
        const travel = Math.max(1, rect.height - viewportHeight);
        const turn = Math.min(1, Math.max(0, -rect.top / travel));
        galleryPin.style.setProperty('--gal-a', `${(-270 * turn).toFixed(2)}deg`);
        galleryPin.style.setProperty('--gal-p', turn.toFixed(4));
      }

      if (howPin && !reduceMotion) {
        // The docket does not pan: it prints. `--how-p` keeps the paper feeding (the
        // page still measures the pin itself), and each row is marked printed once the
        // scroll reaches it, which is what starts its copy and its stamp exactly once.
        const rect = howPin.getBoundingClientRect();
        const travel = Math.max(1, rect.height - viewportHeight);
        const along = Math.min(1, Math.max(0, -rect.top / travel));
        howPin.style.setProperty('--how-p', along.toFixed(4));
        howRows.forEach((row, index) => {
          // Held paper prints at fixed points along the pin. Where it is not held (phones:
          // the receipt is taller than the screen) each row prints as it reaches the page.
          const printed = howHeld
            ? along >= 0.02 + index * 0.24
            : row.getBoundingClientRect().top <= viewportHeight * 0.72;
          const next = printed ? 'true' : 'false';
          if (row.dataset.printed !== next) row.dataset.printed = next;
        });
        if (coarsePointer) {
          // Same drift the pointer writes, taken from how far the receipt has printed.
          const sway = Math.sin(along * Math.PI);
          howPin.style.setProperty('--mx', (sway * 0.55).toFixed(3));
          howPin.style.setProperty('--my', ((along - 0.5) * 1.2).toFixed(3));
        }
      }

      if (!reduceMotion) {
        const middle = viewportHeight / 2;
        layerRects.forEach((layer) => {
          if (!layer || layer.bottom < -200 || layer.top > viewportHeight + 200) return;
          const shift = -(layer.top + layer.height / 2 - middle) * layer.speed;
          layer.element.style.setProperty('--shift', `${shift.toFixed(1)}px`);
        });
      }


    };

    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(paint); };
    const onResize = () => { readHold(); onScroll(); };

    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const scene = windowRef.current;
    // Touch has no cursor to follow; its tilt is written from the scroll in the paint loop.
    if (!scene
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || window.matchMedia('(hover: none)').matches) return undefined;

    const move = (event) => {
      const rect = scene.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      scene.style.setProperty('--px', (x * 2).toFixed(3));
      scene.style.setProperty('--py', (y * 2).toFixed(3));
      scene.style.setProperty('--tilt-y', `${(x * 6).toFixed(2)}deg`);
      scene.style.setProperty('--tilt-x', `${(y * -4).toFixed(2)}deg`);
    };
    const reset = () => {
      scene.style.setProperty('--px', '0');
      scene.style.setProperty('--py', '0');
      scene.style.setProperty('--tilt-x', '0deg');
      scene.style.setProperty('--tilt-y', '0deg');
    };

    scene.addEventListener('pointermove', move, { passive: true });
    scene.addEventListener('pointerleave', reset);
    return () => {
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerleave', reset);
    };
  }, []);

  // The ordering rail leans with the pointer as well, but it cannot use the hero's
  // --px/--py: each station is three depth layers, so the drift is written once for the
  // pin and read per layer, small enough that the drawing never slides out of frame.
  useEffect(() => {
    const pin = rootRef.current?.querySelector('.lwc-how-pin');
    if (!pin
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || window.matchMedia('(hover: none)').matches) return undefined;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const write = () => {
      frame = 0;
      pin.style.setProperty('--mx', nextX.toFixed(3));
      pin.style.setProperty('--my', nextY.toFixed(3));
    };
    const move = (event) => {
      const rect = pin.getBoundingClientRect();
      nextX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      nextY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!frame) frame = window.requestAnimationFrame(write);
    };
    const reset = () => {
      nextX = 0;
      nextY = 0;
      if (!frame) frame = window.requestAnimationFrame(write);
    };

    pin.addEventListener('pointermove', move, { passive: true });
    pin.addEventListener('pointerleave', reset);
    return () => {
      pin.removeEventListener('pointermove', move);
      pin.removeEventListener('pointerleave', reset);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Sections arrive as you reach them instead of all being painted at once: the
  // observer flips one class and the CSS does the slowing down, so nothing here runs
  // on scroll frames.
  useEffect(() => {
    const nodes = Array.from(rootRef.current?.querySelectorAll('[data-reveal]') || []);
    if (!nodes.length) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((node) => node.classList.add('is-in'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '-10% 0px -14% 0px', threshold: 0.1 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => entryTimers.current.forEach(window.clearTimeout), []);

  const stepInside = () => {
    // Warm the café chunk now, so the hand-over never waits on a lazy route.
    import('./CafePage').catch(() => {});
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !windowRef.current) {
      navigate('/cafe', { state: { fromLandingRide: true } });
      return;
    }
    if (entry || doorOpening) return;

    // The door leads the way in: it swings open first, and only then does the glass
    // start to mist. The hand-over waits for the leaf to be most of the way open, so
    // the room arrives through a door you just opened rather than over a still frame.
    const rect = windowRef.current.getBoundingClientRect();
    setDoorOpening(true);
    entryTimers.current = [
      window.setTimeout(() => {
        setEntry({
          phase: 'at-window',
          style: {
            '--et': `${Math.max(0, Math.round(rect.top))}px`,
            '--er': `${Math.max(0, Math.round(window.innerWidth - rect.right))}px`,
            '--eb': `${Math.max(0, Math.round(window.innerHeight - rect.bottom))}px`,
            '--el': `${Math.max(0, Math.round(rect.left))}px`,
            '--erad': `${Math.round(Math.min(rect.width * 0.3, 240))}px`,
          },
        });
      }, 700),
      window.setTimeout(() => setEntry((current) => (current ? { ...current, phase: 'expanded' } : current)), 760),
      window.setTimeout(() => setEntry((current) => (current ? { ...current, phase: 'bloom' } : current)), 1760),
      // Hand over while the mist is at its brightest, so the café opens out of the mist instead of a cut.
      window.setTimeout(() => navigate('/cafe', { state: { fromLandingRide: true } }), 2200),
    ];
  };

  // The accepted booking comes back before the socket does, and even when there is no
  // socket at all, so the chart marks the table reserved with its own time straight away.
  const applyBooking = (bookedTable) => {
    if (!bookedTable?.tableId) return;
    const reservation = bookedTable.reservation
      || (bookedTable.startsAt ? { startsAt: bookedTable.startsAt } : null);
    setBooked({ tableId: bookedTable.tableId, reservation });
    setTables((prev) => {
      const base = prev && prev.length
        ? prev
        : Array.from({ length: 6 }, (_, index) => ({
          tableId: `TBL-00${index + 1}`,
          displayName: `Table ${index + 1}`,
          capacity: 4,
          status: 'unknown',
          reservation: null,
        }));
      return base.map((table) => (table.tableId === bookedTable.tableId
        ? { ...table, status: 'reserved', reservation }
        : table));
    });
  };

  const openBooking = (tableId = '', startsAt = '') => {
    setBookingTable(tableId);
    setBookingStartsAt(startsAt);
    setBookingOpen(true);
  };

  // Section links move the page the way the site already scrolls — through Lenis when it
  // is running — instead of jumping the document.
  const jumpTo = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    scrollWindowTo(target.getBoundingClientRect().top + window.scrollY - 56);
  };

  // Move the page the way the site already scrolls: through Lenis while it is running,
  // the browser otherwise.
  const scrollWindowTo = (top, smooth = true) => {
    if (window.__lenis?.scrollTo) {
      window.__lenis.scrollTo(top, { immediate: !smooth });
      return;
    }
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  };

  // Same counting rule as the café room and the console (utils/tableAvailability).
  const floor = tables ? summariseTables(tables) : null;
  // The seats under the window read the same live floor as the café and the console,
  // so picking one here opens the booking form already set to that table.
  const floorCopy = floorOffline
    ? 'Floor offline — call us and we will hold a table'
    : !floor
      ? 'Table availability updates live against the floor'
      : `${floor.free} free · ${floor.taken} taken right now`;

  return (
    <>
    <main className={'lwc-page' + (entry ? ' is-departing' : '')} ref={rootRef}>
      <a className="lwc-skip" href="#lwc-main">Skip to content</a>

      <header className="lwc-head" data-solid="false">
        <Link className="lwc-brand" to="/" aria-label="Little Window Café, home">
          <span className="lwc-brand-mark"><Coffee size={16} strokeWidth={1.8} /></span>
          <span className="lwc-brand-name">Little Window<span>CAFÉ &amp; GARDEN</span></span>
        </Link>
        <nav className="lwc-nav" aria-label="Sections">
          <a href="#how" className={activeSection === 'how' ? 'is-active' : undefined}>How it works</a>
          <a href="#book" className={activeSection === 'book' ? 'is-active' : undefined}>Book</a>
          <Link to="/cafe">The café floor</Link>
          <a href="#visit" className={activeSection === 'visit' ? 'is-active' : undefined}>Visit</a>
          <Link to="/admin/login">Staff sign in</Link>
        </nav>
        <button className="lwc-head-action" type="button" onClick={() => jumpTo('book')}>
          Book a table
          <ArrowRight size={15} />
        </button>
        <button className="lwc-head-compact" type="button" onClick={() => jumpTo('book')} aria-label="Book a table">
          <CalendarDays size={17} />
        </button>
        <button
          className="lwc-head-menu"
          type="button"
          ref={menuButtonRef}
          aria-expanded={menuOpen}
          aria-controls="lwc-menu"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu size={19} />
        </button>
      </header>

      {menuOpen && (
        <div className="lwc-menu" id="lwc-menu" role="dialog" aria-modal="true" aria-labelledby="lwc-menu-title">
          <button className="lwc-menu-scrim" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div className="lwc-menu-panel" ref={menuPanelRef}>
            <div className="lwc-menu-top">
              <span className="lwc-menu-title" id="lwc-menu-title">Menu</span>
              <button className="lwc-menu-close" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <X size={19} />
              </button>
            </div>
            <nav className="lwc-menu-nav" aria-label="Sections">
              <a href="#how" onClick={() => setMenuOpen(false)}>
                <span>How it works<small>Ordering, from the table to the pass</small></span>
                <ArrowRight size={16} />
              </a>
              <a href="#book" onClick={() => setMenuOpen(false)}>
                <span>Book a table<small>Six tables, ninety days ahead</small></span>
                <ArrowRight size={16} />
              </a>
              <a href="#visit" onClick={() => setMenuOpen(false)}>
                <span>Visit<small>The address, the map and the green door</small></span>
                <ArrowRight size={16} />
              </a>
              <Link to="/cafe" onClick={() => setMenuOpen(false)}>
                <span>Walk the café floor<small>The room in 3D, with a guide</small></span>
                <ArrowRight size={16} />
              </Link>
              <Link to="/admin/login" onClick={() => setMenuOpen(false)}>
                <span>Staff sign in<small>Counter console and kitchen board</small></span>
                <ArrowRight size={16} />
              </Link>
            </nav>
            <div className="lwc-menu-foot">
              <button className="lwc-btn" type="button" onClick={() => { setMenuOpen(false); jumpTo('book'); }}>
                Book a table
                <ArrowRight size={17} />
              </button>
              <p>{floorCopy}</p>
            </div>
          </div>
        </div>
      )}

      {/* On a desktop the window holds the screen while you scroll it: the door opens on
          the way down, and the page only leaves the hero when there is nothing left to
          open. Phones scroll normally — a pinned screen eats the thumb's whole scroll. */}
      <div className="lwc-hero-pin">
      <section className="lwc-hero" id="lwc-main" data-light="golden" aria-labelledby="lwc-title">
        <span className="lwc-room-tint" aria-hidden="true" />

        <div className="lwc-hero-copy">
          <p className="lwc-hero-note">
            A six-table café in {profile.locality} · {hoursLabel(profile.hours)}
          </p>
          <h1 id="lwc-title">
            <span style={{ '--i': 0 }}>Good food,</span>
            <span style={{ '--i': 1 }}>a quiet room,</span>
            <span style={{ '--i': 2 }}><em>and no hurry.</em></span>
          </h1>
          <p className="lwc-hero-lede">
            Order from the card on your table, pay on your phone, and follow the plate to the
            counter — or book a table and we will hold it for you.
          </p>
          <div className="lwc-hero-actions">
            <button className="lwc-btn" type="button" onClick={() => jumpTo('book')}>
              Book a table
              <ArrowRight size={17} />
            </button>
            <button className="lwc-hero-link" type="button" onClick={() => jumpTo('how')}>
              See how ordering works
              <ArrowDown size={16} />
            </button>
          </div>
        </div>

        <div className="lwc-window-wrap">
        <div className={'lwc-window' + (doorOpening ? ' is-opening' : '')} ref={windowRef}>
          <div className="lwc-glass" role="img" aria-label="The café's arched window: a green café door under a striped awning, lamplight on the wall, and a plate of food on the sill.">
            <span className="lwc-sky lwc-sky-golden" aria-hidden="true" />
            <div className="lwc-sun" />
            <div className="lwc-glass-light" />
            {/* The way in: a painted café door behind the glass. It stands ajar on hover,
                the way a door does when someone is already expecting you. */}
            <div className="lwc-door-scene" data-parallax="0.055" aria-hidden="true">
              <svg viewBox="0 0 400 320" preserveAspectRatio="xMidYMax slice">
                <defs>
                  <linearGradient id="lwc-door-wall" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#e2d7c0" />
                    <stop offset="0.62" stopColor="#cbb99a" />
                    <stop offset="1" stopColor="#ab9776" />
                  </linearGradient>
                  <linearGradient id="lwc-door-glow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffeccb" />
                    <stop offset="0.55" stopColor="#ffcf93" />
                    <stop offset="1" stopColor="#e99b58" />
                  </linearGradient>
                  <linearGradient id="lwc-door-glass" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#e6efe6" stopOpacity="0.9" />
                    <stop offset="0.58" stopColor="#b9cfc0" stopOpacity="0.6" />
                    <stop offset="1" stopColor="#7f9f8b" stopOpacity="0.5" />
                  </linearGradient>
                </defs>

                <rect width="400" height="320" fill="url(#lwc-door-wall)" />

                {/* Faint coursing so the wall reads as a wall, never as a pattern. */}
                <g stroke="#9d8967" strokeWidth="1" opacity="0.16">
                  <path d="M0 34h400M0 68h400M0 102h400M0 136h400M0 170h400M0 204h400M0 238h400M0 272h400M0 306h400" />
                  <path d="M60 0v34M180 0v34M300 0v34M120 34v34M240 34v34M360 34v34M60 68v34M180 68v34M300 68v34M120 102v34M240 102v34M360 102v34M60 136v34M180 136v34M300 136v34M120 170v34M240 170v34M360 170v34M60 204v34M180 204v34M300 204v34M120 238v34M240 238v34M360 238v34M60 272v34M180 272v34M300 272v34M120 306v14M240 306v14M360 306v14" />
                </g>

                {/* Awning over the door: forest and cream stripes. */}
                <g className="lwc-door-awning">
                  <path d="M108 44h184l26 44H82z" fill="#2f4a3a" />
                  <path d="M126 44h18l8 44h-18zM162 44h18l8 44h-18zM198 44h18l8 44h-18zM234 44h18l8 44h-18zM270 44h9l6 44h-9z" fill="#f3ebdd" opacity="0.86" />
                  <path d="M82 88h236l-12 16H94z" fill="#24382c" />
                </g>

                {/* Warm light behind the door, the only warm thing on the wall. */}
                <path className="lwc-door-spill" d="M140 320V186a60 60 0 0 1 120 0v134z" fill="url(#lwc-door-glow)" />

                {/* The leaf itself, hinged on the left so it swings inward. */}
                <g className="lwc-door-leaf">
                  <path d="M140 320V186a60 60 0 0 1 120 0v134z" fill="#2f4a3a" stroke="#203327" strokeWidth="3" />
                  <path d="M154 320V190a46 46 0 0 1 92 0v130z" fill="url(#lwc-door-glass)" />
                  <rect x="154" y="232" width="92" height="4" fill="#f3ebdd" opacity="0.62" />
                  <rect x="154" y="286" width="92" height="3" fill="#24382c" opacity="0.5" />
                  <circle cx="236" cy="262" r="4.2" fill="#dcb87a" stroke="#9d7a3c" strokeWidth="1.4" />
                  <rect x="230" y="266" width="4" height="12" rx="2" fill="#c9a468" />
                </g>

                {/* Door frame, drawn over the leaf so the edge reads crisply. */}
                <path d="M137 320V186a63 63 0 0 1 126 0v134" fill="none" stroke="#24382c" strokeWidth="5" strokeLinecap="round" />
                <rect x="120" y="312" width="160" height="8" rx="2" fill="#6a5130" />

                {/* Two wall lanterns either side of the door. */}
                <g fill="#24382c">
                  <rect x="104" y="186" width="18" height="24" rx="3" />
                  <rect x="278" y="186" width="18" height="24" rx="3" />
                </g>
                <g fill="#ffd79a">
                  <rect x="107" y="190" width="12" height="16" rx="2" />
                  <rect x="281" y="190" width="12" height="16" rx="2" />
                </g>
                <g stroke="#24382c" strokeWidth="2" strokeLinecap="round">
                  <path d="M113 186v-8M287 186v-8" />
                </g>

                {/* The open sign, hung from the awning on two thin chains. */}
                <g className="lwc-door-sign">
                  <path d="M176 104v8M224 104v8" stroke="#24382c" strokeWidth="1.6" />
                  <rect x="166" y="112" width="68" height="26" rx="4" fill="#f3ebdd" stroke="#2f4a3a" strokeWidth="2" />
                  <text x="200" y="130" textAnchor="middle" fill="#2f4a3a" fontSize="13" fontWeight="700" letterSpacing="1.6">OPEN</text>
                </g>
              </svg>
            </div>
            <div className="lwc-glass-sheen" />
            <div className="lwc-vignette" />
          </div>

          <div className="lwc-sill" aria-hidden="true">
            <div className="lwc-sill-plate" data-parallax="-0.035" />
          </div>
          <div className="lwc-steam" aria-hidden="true"><i /><i /><i /></div>
          <div className="lwc-mullions" aria-hidden="true"><i /><i /></div>
          <button className="lwc-window-enter" type="button" onClick={stepInside} disabled={Boolean(entry) || doorOpening}>
            <span className="lwc-door-lamp" aria-hidden="true" />
            Step inside the café
            <ArrowDown size={16} />
          </button>
        </div>
        </div>

        <div className="lwc-hero-foot">
          <span className="lwc-floor-line" aria-live="polite"><i aria-hidden="true" />{floorCopy}</span>
          <Link className="lwc-hero-scroll" to="/cafe">
            Walk the real room in 3D
            <ArrowRight size={13} />
          </Link>
        </div>
      </section>

      </div>

      {/* The three audiences the page serves, before any of the poetry. */}
      <section className="lwc-purpose" aria-label="Who this page is for" data-reveal="stagger">
        <a href="#book">
          <Utensils size={18} aria-hidden="true" />
          <b>Guests</b>
          <span>Book a table, or order from the card on your table.</span>
        </a>
        <Link to="/admin/login">
          <ChefHat size={18} aria-hidden="true" />
          <b>Staff</b>
          <span>Kitchen board, table QR codes and the owner console.</span>
        </Link>
        <Link to="/cafe">
          <Eye size={18} aria-hidden="true" />
          <b>Curious</b>
          <span>Walk the 3D café floor and watch an order move.</span>
        </Link>
      </section>

      <GuestJourney />

      <FloorPlanner tables={tables} floor={floor} profile={profile} onBook={openBooking} booked={booked} />

      <section className="lwc-intro" id="the-room" aria-labelledby="lwc-room-title" data-reveal>
        <h2 id="lwc-room-title">A small room, warm plates, and no reason to rush the afternoon.</h2>
        <aside>
          <b>How it works</b>
          <p>
            Choose a table and a time, and we will hold it for thirty minutes past your booking. The kitchen
            keeps the same hours as the room.
          </p>
        </aside>
      </section>

      <FoodTurntable />

      <VisitSection profile={profile} floor={floor} />

      <section className="lwc-close" aria-labelledby="lwc-close-title" data-reveal>
        <div className="lwc-close-main">
          <h2 id="lwc-close-title">Make a little room in your day.</h2>
          <div className="lwc-close-side">
            <p>
              Choose a time and we will hold an available table, up to ninety days ahead. The kitchen keeps the
              same hours as the room.
            </p>
            <button className="lwc-btn" type="button" onClick={() => openBooking()}>
              Book a table
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
        <div className="lwc-close-foot">
          <span>{profile.name} · {profile.address}</span>
          <nav aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#book">Book a table</a>
            <a href="#visit">Visit</a>
            <button type="button" className="lwc-foot-link" onClick={stepInside} disabled={Boolean(entry) || doorOpening}>
              Café floor
            </button>
            <Link to="/admin/login">Staff sign in</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
        </div>
      </section>

      {!bookingOpen && (
        <button className="lwc-book-pill" type="button" onClick={() => openBooking()}>
          <CalendarDays size={16} />
          Book a table
        </button>
      )}

      {bookingOpen && (
        <BookingModal
          initialTableId={bookingTable}
          initialStartsAt={bookingStartsAt}
          onBooked={applyBooking}
          onClose={() => {
            setBookingOpen(false);
            setBookingTable('');
            setBookingStartsAt('');
          }}
        />
      )}
    </main>

    {entry && (
      <div className={`lwc-entry is-${entry.phase}`} style={entry.style} aria-hidden="true">
        <div className="lwc-entry-sky" />
        <div className="lwc-entry-route">
          <svg viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid meet">
            <path className="lwc-route-track" pathLength="100" d={ENTRY_ROUTE} />
            <circle className="lwc-route-start" cx="92" cy="566" r="4.5" />
            <circle className="lwc-route-end" cx="904" cy="356" r="13" />
            <circle className="lwc-route-end-inner" cx="904" cy="356" r="4.5" />
            <text className="lwc-route-label is-a" x="114" y="600">Into the room</text>
            <text className="lwc-route-label is-b" x="892" y="404" textAnchor="end">Your table</text>
            <circle className="lwc-route-dot" r="7.5">
              <animateMotion dur="1.15s" begin="0.16s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0.1 0.2 1" path={ENTRY_ROUTE} />
            </circle>
          </svg>
        </div>
        <div className="lwc-entry-bloom" />
        <div className="lwc-entry-copy">
          <span>Through the window, into the room</span>
          <strong>Your table is this way.</strong>
        </div>
      </div>
    )}
    </>
  );
}

export default ProjectLandingPage;
