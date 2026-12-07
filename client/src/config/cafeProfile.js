/**
 * Everything a guest might need in order to find us, in one place.
 *
 * The four values in CAFE_PROFILE are the site's fallback. The hero sentence, the
 * booking panel, the visit section, the directions link and the footer all read from
 * here, so changing the address is a one-line edit rather than a hunt through JSX.
 *
 * When the café's own settings row in the database holds a real address, phone or
 * name, that wins — see profileFromSettings(). The seed data the API ships with is a
 * placeholder, so it is treated as "not set" instead of being shown as fact.
 */

export const CAFE_PROFILE = {
  name: 'Little Window Café',
  locality: 'Foodville',
  address: '123 Gourmet St, Foodville',
  phone: '+91 98765 43210',
  hours: { days: 'Every day', open: '8:00 am', close: '10:00 pm' },
};

const PLACEHOLDERS = new Set([
  '123 Gourmet St, Foodville',
  '+91 98765 43210',
  'Smart Café',
]);

const real = (value, fallback) => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text && !PLACEHOLDERS.has(text) ? text : fallback;
};

// Settings store "08:00" / "22:00"; a guest reads "8:00 am".
const toClock = (value, fallback) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!match) return fallback;
  const hour = Number(match[1]);
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${match[2]} ${hour >= 12 ? 'pm' : 'am'}`;
};

export const profileFromSettings = (settings) => {
  if (!settings) return CAFE_PROFILE;
  const open = toClock(settings.operatingHours?.open, '');
  const close = toClock(settings.operatingHours?.close, '');
  return {
    name: real(settings.cafeName, CAFE_PROFILE.name),
    locality: CAFE_PROFILE.locality,
    address: real(settings.address, CAFE_PROFILE.address),
    phone: real(settings.phone, CAFE_PROFILE.phone),
    hours: open && close
      ? { days: CAFE_PROFILE.hours.days, open, close }
      : CAFE_PROFILE.hours,
  };
};

export const hoursLabel = (hours = CAFE_PROFILE.hours) =>
  `${hours.days} · ${hours.open} – ${hours.close}`;

// The visit section says whether the door is open right now. Times arrive as either
// "08:00" from settings or "8:00 am" from the fallback, so both are accepted.
const clockMinutes = (value) => {
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(value || '').trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const suffix = (match[3] || '').toLowerCase();
  if (suffix === 'pm' && hour !== 12) hour += 12;
  if (suffix === 'am' && hour === 12) hour = 0;
  return hour * 60 + Number(match[2]);
};

// Returns null when the hours cannot be read, so the page can stay quiet instead of
// claiming the café is closed on a value it does not understand.
export const isOpenNow = (hours = CAFE_PROFILE.hours, now = new Date()) => {
  const open = clockMinutes(hours.open);
  const close = clockMinutes(hours.close);
  if (open === null || close === null) return null;
  const minutes = now.getHours() * 60 + now.getMinutes();
  return close >= open
    ? minutes >= open && minutes < close
    : minutes >= open || minutes < close;
};

// The next few sittings inside the café's own hours, on the half hour. It rolls into
// tomorrow when today is nearly done, and it never offers a time before the door opens.
// The landing picker shows these as chips; the booking form takes the same value.
export const serviceSlots = (hours = CAFE_PROFILE.hours, { count = 6, step = 30, now = new Date() } = {}) => {
  const open = clockMinutes(hours.open);
  const close = clockMinutes(hours.close);
  if (open === null || close === null) return [];

  const cursor = new Date(now);
  cursor.setSeconds(0, 0);
  // An hour's lead time, then up to the next step, so "now" is never offered.
  cursor.setMinutes(cursor.getMinutes() + 60);
  cursor.setMinutes(cursor.getMinutes() + ((step - (cursor.getMinutes() % step)) % step));

  const slots = [];
  for (let guard = 0; slots.length < count && guard < 400; guard += 1) {
    const minutes = cursor.getHours() * 60 + cursor.getMinutes();
    const inside = close >= open
      ? minutes >= open && minutes < close
      : minutes >= open || minutes < close;
    if (inside) slots.push(new Date(cursor));
    cursor.setMinutes(cursor.getMinutes() + step);
  }
  return slots;
};

// No maps key and no embed: a plain search URL opens the guest's own maps app.
export const directionsUrl = (address = CAFE_PROFILE.address) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

export default CAFE_PROFILE;
