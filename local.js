// Everything that exists only when the page is served from this folder: the team's switches (proto.html), the page address's
// parameters, and the rides read from fixtures/ or from a link-shared sheet. The Apps Script build (tools/build_apps_script.py)
// replaces every function here with one that returns null, so none of it has any effect there. Functions only: the build relies on it.
import { RIDES_SHEET_ID, RIDES_SOURCE, sheetCsvUrl } from './config.js';
import { stored, store } from './events.js';
import { bogotaDate, addDays, departsAt } from './logic.js';

const query = new URLSearchParams(location.search);
// What arrives in the link is checked before it is kept: an opaque token and a short entry name, never free text.
const token = (value, max) => (new RegExp(`^[A-Za-z0-9_-]{1,${max}}$`).test(value || '') ? value : null);

// Prototype clock: proto.html may pin the Bogotá time of day ("HH:MM"). Read at every check, so it can move while the page is open.
export function clock() {
  const value = stored('proto.clock');
  return /^\d\d:\d\d$/.test(value || '') ? value : null;
}

// Prototype stand-in for "the sheet changed since the page loaded": proto.html may set seats per ride, e.g. "n03=0,n04=1".
export function seatsOverride(rideId) {
  const override = (stored('proto.seats') || '').split(',').map((pair) => pair.trim().split('=')).find(([id]) => id === rideId);
  return override && /^\d+$/.test(override[1] || '') ? Number(override[1]) : null;
}

// The tester's own WhatsApp number, kept in this browser by proto.html, opened instead of every driver's.
export function waOverride() {
  const own = stored('proto.wa') || '';
  return /^\d{8,15}$/.test(own) ? own : null;
}

// proto.html can make the next WhatsApp open fail once, as a popup blocker would.
export function failOnce() {
  const refuse = stored('proto.fail') === '1';
  store('proto.fail', null);
  return refuse;
}

// The entry link's parameters. The passenger key is kept in storage and taken out of the address, so a copied address does not carry it.
export function linkParams() {
  if (query.has('pk')) {
    if (token(query.get('pk'), 64)) store('cp.passenger_key', query.get('pk'));
    query.delete('pk');
    try { history.replaceState(null, '', '?' + query + location.hash); } catch { /* the address stays as it was */ }
  }
  return { entry: token(query.get('entry'), 32), is_test: query.get('test') === '1' };
}

// Rides for the local page: { source, rides, points } as CSV text for app.js to check, or { source, list } already read (the fixture).
export async function loadLocal(now) {
  const source = query.has('scenario') ? 'fixture' : query.get('source') || RIDES_SOURCE;
  if (source === 'snapshot' || source === 'sheet') {
    // No fallback to the fixture: a page set to the sheet must never show made-up rides as real ones.
    if (source === 'sheet' && !RIDES_SHEET_ID) throw new Error('no sheet id');
    const csv = async (tab) => {
      const res = await fetch(source === 'snapshot' ? `fixtures/sheet-${tab}.csv` : sheetCsvUrl(RIDES_SHEET_ID, tab), { cache: 'no-store' });
      const text = await res.text();
      if (!res.ok || text.trimStart().startsWith('<')) throw new Error('sheet not readable'); // a sign-in page, not CSV
      return text;
    };
    return { source, rides: await csv('rides'), points: await csv('points') };
  }
  if (source !== 'fixture') throw new Error('unknown rides source');
  const fixture = await (await fetch('fixtures/rides.json')).json();
  const scenario = fixture.scenarios[query.get('scenario') || 'normal'];
  if (!scenario) throw new Error('no rides to load');
  const today = bogotaDate(now);
  // The fixture carries day 0/1 so it never goes stale; the sheet carries a date instead.
  return { source, list: { points: fixture.points, skipped: [], rides: scenario.rides.map((r) => ({ ...r, departs_at: departsAt(addDays(today, r.day), r.departure) })) } };
}
