// The event list: one row per event, kept on this device in localStorage. Nothing is sent anywhere.
// Names are measurement.md section 3 where the step still exists; the new ones are listed in README.md. Keys starting "cp." are cleared by reset().

const KEY = 'cp.events';
let common = {};
// What storage would not take, held until the page is closed: ids, and the events that could not be written.
const memory = {};
let unsaved = [];

// getRandomValues, not randomUUID: it also works on a phone opening the page over plain http on the LAN.
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

// Storage can be refused (blocked cookies, some private windows and embedding frames) or full; even naming it can throw.
// A read then gives null and a write is dropped: the page goes on.
export function stored(key, session) {
  try { return (session ? sessionStorage : localStorage).getItem(key); } catch { return null; }
}
export function store(key, value, session) {
  try {
    const box = session ? sessionStorage : localStorage;
    if (value == null) box.removeItem(key); else box.setItem(key, value);
    return true;
  } catch { return false; }
}

function kept(key, session) {
  const id = stored(key, session) || (memory[key] ??= randomId());
  store(key, id, session);
  return id;
}

export function events() {
  try { return [...JSON.parse(stored(KEY) || '[]'), ...unsaved]; } catch { return unsaved; }
}

// passenger_key, entry, booking_mode, is_test, page_version: set once by the page, added to every event.
export function init(properties) {
  common = properties;
}

// shortcut: with storage refused or full, track() does not throw; the event stays in this page's memory, so the screen still shows
// the request, and is lost when the page closes. Going real, events go to an outbox with a retry (options.md section 5).
export function track(event, properties = {}) {
  const row = {
    event,
    event_id: randomId(),
    event_time: new Date().toISOString(),
    visitor_id: kept('cp.visitor_id'),
    session_id: kept('cp.session_id', true),
    ...common,
    ...properties,
  };
  const list = events();
  if (store(KEY, JSON.stringify([...list, row]))) unsaved = []; else unsaved.push(row);
  return row;
}

export function reset() {
  unsaved = [];
  for (const session of [false, true]) {
    try {
      const box = session ? sessionStorage : localStorage;
      Object.keys(box).filter((key) => key.startsWith('cp.')).forEach((key) => box.removeItem(key));
    } catch { /* nothing kept, nothing to clear */ }
  }
}
