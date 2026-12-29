// Pure rules of the listing page: no DOM, no storage. Covered by logic.test.mjs.
// Sources: work/listing/review-rulings.md, spec.md, work/listing/design.md (the Figma flow).
import { t } from './strings.js';

const HOUR = 3600e3;
const BOGOTA = -5 * HOUR; // Colombia has no daylight saving

export const DIRECTIONS = ['bog_vil', 'vil_bog'];
export const DAYS = ['today', 'tomorrow'];
// One booking mechanic now: "Enviar solicitud" opens WhatsApp to the ride's driver (decisions.md, 22 Dec 2026).
export const BOOKING_MODE = 'whatsapp_driver';
export const PAGE_VERSION = 'proto.figma_flow.wa.5';
export const MAX_CHIPS = 4; // Figma: "max 4 on MVP"

export const bogotaDate = (ms) => new Date(ms + BOGOTA).toISOString().slice(0, 10);
export const bogotaHour = (ms) => new Date(ms + BOGOTA).getUTCHours();
export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 24 * HOUR).toISOString().slice(0, 10);
export const departsAt = (date, hhmm) => Date.parse(`${date}T${hhmm}:00-05:00`);
// As design.md gives them: "10:00" (Bogotá, 24-hour) and "48.000".
export const fmtTime = (ms) => new Date(ms + BOGOTA).toISOString().slice(11, 16);
export const fmtNumber = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

export function dayOf(ride, now) {
  const date = bogotaDate(ride.departs_at), today = bogotaDate(now);
  return date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : null;
}

export const leadTimeMin = (ride, now) => Math.floor((ride.departs_at - now) / 60e3);

// How long before departure a ride stops being bookable and leaves the feed. 0: a ride stays until it departs (Maxim, 24 Dec 2026;
// before that, one hour). With 0 no ride is ever 'under_1h'; the state and its counts are kept so the events keep their shape,
// and `lead_time_min` on each event still tells a request made under an hour ahead.
export const BOOKING_CLOSES_BEFORE = 0;

// bookable | full | under_1h, or null for a ride that is not counted (departed, cancelled, another day).
export function rideState(ride, now) {
  if (ride.status === 'cancelled' || ride.departs_at <= now || !dayOf(ride, now)) return null;
  if (ride.seats_left <= 0) return 'full';
  return ride.departs_at - now >= BOOKING_CLOSES_BEFORE ? 'bookable' : 'under_1h';
}

// Why a booking tap found the ride closed: full | under_1h, or what rideState leaves uncounted, by its real name.
export function closedReason(ride, now) {
  if (ride.status === 'cancelled') return 'cancelled';
  if (ride.departs_at <= now) return 'departed';
  return rideState(ride, now) ?? 'other_day';
}

// What the page holds, per direction and day, by state. Counts rides whether they are drawn or hidden.
export function snapshot(rides, now, onlyDirection) {
  const snap = {};
  for (const dir of onlyDirection ? [onlyDirection] : DIRECTIONS) {
    snap[dir] = {};
    for (const day of DAYS) {
      snap[dir][day] = { rides_bookable: 0, rides_full: 0, rides_under_1h: 0, departure_hours_bookable: [], departure_hours_full: [] };
    }
  }
  for (const ride of rides) {
    const state = rideState(ride, now);
    const cell = state && snap[ride.direction]?.[dayOf(ride, now)];
    if (!cell) continue;
    cell['rides_' + state]++;
    if (state !== 'under_1h') cell['departure_hours_' + state].push(bogotaHour(ride.departs_at));
  }
  return snap;
}

// ---------- "Confirm details" sheet (design.md 3.5 and the frames' annotation cards)

// Seat chips drawn: one per seat left, four at most. The frames draw no chip above the seats left.
export const seatChips = (seatsLeft) => Array.from({ length: Math.min(Math.max(seatsLeft, 0), MAX_CHIPS) }, (_, i) => i + 1);

// Chip selected when the sheet opens: the filter's number, or the most the ride has left.
export const preselect = (filterSeats, seatsLeft) => Math.max(1, Math.min(filterSeats, seatsLeft, MAX_CHIPS));

// Seven digits or more, with the separators people type between them, reads as a phone number.
// A date ("22-12-2026") and amounts with thousands dots ("48.000 + 48.000") are set aside first.
// No lookbehind (old Safari): the character before is captured and put back.
export const hasPhone = (comment) => /(\d[\s().+-]*){7,}/.test(comment
  .replace(/(^|\D)\d{1,2}[-/]\d{1,2}[-/]\d{4}(?!\d)/g, '$1 ')
  .replace(/(^|[^\d.])\d{1,3}(\.\d{3})+(?![\d.])/g, '$1 '));

// What a tap on "Send request" leads to, before anything is sent. First matching rule wins.
// closed: the ride is no longer bookable. phone: blocked. fewer: seats were taken while the sheet was open.
export function sendCheck({ state, seatsLeft, seats, comment }) {
  if (state !== 'bookable') return 'closed';
  if (hasPhone(comment)) return 'phone';
  if (seatsLeft < seats) return 'fewer';
  return 'send';
}

// The passenger's request on a ride, from the event list. It means WhatsApp was opened, not that a message was sent.
// The id alone is not enough: a sheet may reuse an id on another day, so the departure recorded with the request must match too.
export const standingRequest = (events, ride) => [...events].reverse().find((e) => e.event === 'seat_requested' && e.ride_id === ride.ride_id
  && e.departure_time === new Date(ride.departs_at).toISOString()) ?? null;

// What an opened WhatsApp is recorded as: the first one per ride is the request, a repeat is not a second request (decisions.md, 22 Dec 2026).
export const requestEvent = (events, ride) => (standingRequest(events, ride) ? 'whatsapp_reopened' : 'seat_requested');

// ---------- "Did you manage to book?" after WhatsApp (call of 22 Dec 2026; approved by Maxim, 29 Dec 2026; not in Figma)

// The three answers in order: string booked.1 to booked.3. "waiting" is not a final answer: the question stays on the ride's details.
export const BOOKING_ANSWERS = ['yes', 'no', 'waiting'];
export const answeredBooking = (answer) => answer === 'yes' || answer === 'no';

// The rows of the sheet behind "No": string why2.1 to why2.7, recorded as these values.
export const NOT_BOOKED_REASONS = ['driver_no_answer', 'no_seats', 'driver_changed_terms', 'no_point_agreement', 'no_need', 'driver_distrust', 'other'];
// Three of them ask one more question; its rows are strings why2.more.<reason>.1 and on, recorded as these values.
export const NOT_BOOKED_DETAILS = {
  driver_changed_terms: ['price', 'time', 'both'],
  no_need: ['not_travelling', 'other_transport'],
  driver_distrust: ['advance_payment', 'no_trust'],
};

// Where a requested ride stands: when WhatsApp was last opened for it, and the answer given since ('yes', 'no', 'waiting' or null).
// An answer counts only after the last open: opening WhatsApp again asks again.
export function bookingState(events, ride) {
  const request = standingRequest(events, ride);
  if (!request) return null;
  const mine = events.slice(events.indexOf(request)).filter((e) => e.ride_id === ride.ride_id);
  const opens = mine.filter((e) => e.event === 'seat_requested' || e.event === 'whatsapp_reopened');
  const open = opens[opens.length - 1];
  const answers = mine.slice(mine.indexOf(open)).filter((e) => e.event === 'booking_answered');
  const since = mine.slice(mine.indexOf(open));
  // shown: the question was already recorded as drawn for this open, so a reload does not record it again
  return { opened_at: open.event_time, answer: answers.length ? answers[answers.length - 1].answer : null,
    shown: since.some((e) => e.event === 'booking_question_shown') };
}

// ---------- "Why doesn't this ride suit you?" sheet (decisions.md, 22 Dec 2026)

// The six rows: string nfm.1 to nfm.6, recorded as these values. One tap, one main reason (Maxim, 24 Dec 2026).
export const REASONS = ['points', 'time', 'price', 'trust', 'just_looking', 'other'];
// Four of them ask one more question after the tap; its rows are strings nfm.more.<reason>.1 and on, recorded as these values.
// The reason is recorded at the first tap, so it stands if the second question is closed unanswered.
export const REASON_DETAILS = {
  points: ['pickup', 'dropoff', 'both'],
  time: ['earlier', 'later', 'other_day'],
  price: ['expensive', 'found_cheaper', 'own_price'],
  trust: ['ride_uncertain', 'safety'],
};
// The order the rows are drawn in: the first four shuffled, "just looking" and "other" always last (Maxim, 29 Dec 2026).
// The page draws one order per visit. random: a function returning [0, 1), as Math.random.
export const REASONS_SHUFFLED = 4;
export function reasonOrder(random = Math.random) {
  const head = REASONS.slice(0, REASONS_SHUFFLED);
  for (let i = head.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [head[i], head[j]] = [head[j], head[i]];
  }
  return [...head, ...REASONS.slice(REASONS_SHUFFLED)];
}
// The optional text behind "other" on both reasons sheets: trimmed, cut to this length, and never recorded with a phone number in it.
export const OTHER_TEXT_MAX = 200;
export const cutOther = (text) => String(text ?? '').trim().slice(0, OTHER_TEXT_MAX);
export const otherText = (text) => (!cutOther(text) ? 'empty' : hasPhone(cutOther(text)) ? 'phone' : 'send');
export const REASONS_PER_VISIT = 2;

// Whether leaving a ride's details for the feed opens the sheet. joined: ride ids with "Unirme" tapped in this visit;
// asked: ride ids the sheet was already shown for in this visit (a visit is one page load).
export const asksWhy = ({ rideId, full, requested, joined, asked }) =>
  !full && !requested && !joined.has(rideId) && !asked.has(rideId) && asked.size < REASONS_PER_VISIT;

// The address that opens WhatsApp on a number with the message typed in. Digits only: anything else in the number is dropped.
export const waLink = (number, text) => `https://wa.me/${String(number).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

// An iPhone page shown inside another app: no "Safari/" in the user agent, which Safari, Chrome and Firefox all carry.
// The inDrive app sends its own user agent with no "iPhone" in it, so the platform is read too.
// Such a view has no tabs: a link opened "in a new tab" replaces the page, and the only way out is to close the view.
export const inAppIOS = (ua, platform = '') => /iPhone|iPad|iPod/.test(`${platform} ${ua}`) && !/Safari\//.test(ua);

// The same chat as waLink, addressed to the WhatsApp app itself. The inDrive iOS view hands this scheme to the phone
// (WhatsApp, or its App Store page when it is not installed) and keeps the page it came from.
export const waAppLink = (number, text) => `whatsapp://send?phone=${String(number).replace(/\D/g, '')}&text=${encodeURIComponent(text)}`;

// An Android page shown inside another app: the system web view marks its user agent with "; wv)".
export const inAppAndroid = (ua) => /Android/.test(ua) && /; wv\)/.test(ua);

// The inDrive Android view loads wa.me over the page, as any other https address. An address with "browser=true" in it
// is the one it hands to the phone instead: WhatsApp when installed, else the browser. WhatsApp ignores the extra parameter.
export const outsideLink = (link) => `${link}&browser=true`;

const longDate = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' });

// The message typed into WhatsApp (design.md section 4): the date written out, "martes 22 de diciembre"; the hour without a
// leading zero, "a la" before 1 and "a las" before every other hour; the price on its own line; the comment, if any, on the last.
export function waMessage({ seats, origen, destino, departs_at, price_per_seat, comment = '' }) {
  const part = Object.fromEntries(longDate.formatToParts(departs_at).map((p) => [p.type, p.value]));
  const fecha = `${part.weekday} ${part.day} de ${part.month}`.toLowerCase();
  const hora = fmtTime(departs_at).replace(/^0/, '');
  const note = comment.trim();
  return [
    t(seats === 1 ? 'wa.prefill.1' : 'wa.prefill', { n: seats, origen, destino, fecha, hora }).replace('a las 1:', 'a la 1:'),
    t('wa.prefill.price', { precio: fmtNumber(price_per_seat) }),
    note && t('wa.prefill.comment', { texto: note }),
  ].filter(Boolean).join('\n');
}

// ---------- rides from the coordinator's sheet (CSV of the "rides" and "points" tabs)

// CSV with quoted fields and doubled quotes; first row is the header. Returns objects keyed by header.
export function parseCsv(text) {
  const rows = [[]];
  let field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows[rows.length - 1].push(field); field = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(field); field = ''; rows.push([]); }
    else if (c !== '\r') field += c;
  }
  rows[rows.length - 1].push(field);
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

const whole = (v) => (/^\d+$/.test(v) ? Number(v) : NaN);
// A value the page draws only if the sheet has it: blank or not a number is null, and nothing is drawn.
// rating: 1 to 5; counts: whole and positive. Anything else is as good as blank.
const optional = (v, ok = Number.isFinite) => (String(v ?? '').trim() !== '' && ok(Number(v)) ? Number(v) : null);
const rating = (n) => n >= 1 && n <= 5;
const count = (n) => Number.isInteger(n) && n > 0;

export const hasCoords = (point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng);

// A sheet row becomes { ride }, or { reason } when the page cannot trust it: the row is skipped, never drawn half-read.
export function rideFromRow(row, pointIds) {
  const number = String(row.driver_whatsapp ?? '');
  const ride = {
    ...row,
    price_per_seat: whole(row.price_per_seat), seats_left: whole(row.seats_left), seats_total: whole(row.seats_total),
    driver_rating: optional(row.driver_rating, rating),
    driver_ratings: optional(row.driver_ratings, count), driver_rides: optional(row.driver_rides, count),
    driver_whatsapp: number.replace(/\D/g, ''),
    departs_at: /^\d{4}-\d\d-\d\d$/.test(row.date) && /^\d\d:\d\d$/.test(row.departure) ? departsAt(row.date, row.departure) : NaN,
  };
  const reason = !/^[A-Za-z0-9_-]{1,32}$/.test(ride.ride_id ?? '') ? 'ride_id is not a plain token'
    : !Number.isFinite(ride.departs_at) ? 'date or departure not readable'
    : !DIRECTIONS.includes(ride.direction) ? 'unknown direction'
    : !['open', 'cancelled'].includes(ride.status) ? 'unknown status'
    : !pointIds.has(ride.pickup_point_id) || !pointIds.has(ride.dropoff_point_id) ? 'point id not in the points tab'
    : ![ride.price_per_seat, ride.seats_left, ride.seats_total].every(Number.isFinite) ? 'price or seats not a whole number'
    // "5.73E+11" is a number the sheet mangled: its digits are not the driver's. 10 to 15 digits covers the fixture's 00000000NN.
    : /[eE.]/.test(number) || !/^\d{10,15}$/.test(ride.driver_whatsapp) ? 'driver_whatsapp is not 10 to 15 digits'
    : !ride.driver_label ? 'no driver_label'
    : null;
  return reason ? { reason } : { ride };
}

// skipped: one { row, ride_id, reason } per sheet row left out; row is the sheet's row number (the header is row 1).
export function sheetData(ridesCsv, pointsCsv) {
  const coord = (v) => (v === '' ? NaN : Number(v));
  const points = parseCsv(pointsCsv).filter((p) => p.point_id && p.name)
    .map((p) => ({ ...p, lat: coord(p.lat), lng: coord(p.lng) }));
  const ids = new Set(points.map((p) => p.point_id));
  const rides = [], skipped = [], seen = new Set();
  parseCsv(ridesCsv).forEach((row, i) => {
    let { ride, reason } = rideFromRow(row, ids);
    if (ride && seen.has(ride.ride_id)) reason = 'ride_id repeats an earlier row';
    if (reason) return skipped.push({ row: row._row ? Number(row._row) : i + 2, ride_id: row.ride_id ?? '', reason });
    seen.add(ride.ride_id);
    rides.push(ride);
  });
  return { points, rides, skipped };
}
