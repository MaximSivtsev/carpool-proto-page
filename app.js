// Draws the Figma flow (work/listing/design.md sections 1 to 4) and handles taps. "Enviar solicitud" opens WhatsApp to the driver.
// Rules live in logic.js, strings in strings.js, icons in icons.js, the event list in events.js.
// Whether a ride carries the passenger's request is read back from the event list, so the screen and the record cannot differ.
import * as L from './logic.js';
import { RIDES_SOURCE } from './config.js';
import { init, track, events, stored } from './events.js';
import { clock, seatsOverride, waOverride, failOnce, linkParams, loadLocal } from './local.js';
import { t } from './strings.js';
import { icon } from './icons.js';

const app = document.querySelector('#app');
const sheet = document.querySelector('#sheet');

const CITY = { bog_vil: ['Bogotá', 'Villavicencio'], vil_bog: ['Villavicencio', 'Bogotá'] };
// The page's only network dependency, fetched when ride details first opens. Hashes: Leaflet's own install instructions for 1.9.4.
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.';
const LEAFLET_SRI = { css: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=', js: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' };
// shortcut: OSM's own tile server is for light use only, a real test needs a tile provider or key (a human decision, README).
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const STREET_ZOOM = 16;

let data; // { points, rides, source, skipped }
// Figma's own defaults: from Bogotá to all destinations, 1 seat (Filters frame).
let filter = { dir: 'bog_vil', named: false, seats: 1, day: null }; // day: null (any), 'today' or 'tomorrow'
let map; // the Leaflet map of the ride details on screen, if it loaded
let leaflet; // promise of the Leaflet library
const fullJust = new Set(); // rides that got full under the passenger's tap
// The reasons sheet, per visit (this page load), in memory only: the details on screen, rides with "Unirme" tapped, rides already asked about.
let shown = null; // { ride, full }
const joined = new Set(), asked = new Set();
const whyOrder = L.reasonOrder(); // one order of the reasons per visit: the sheet shows up to twice, and its rows must not move

// ---------- small helpers

// Text only, never markup: children are appended as text nodes.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
  }
  return fill(node, ...children);
}

// Replaces a node's content. Children may be nested lists; false and null are skipped.
function fill(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((child) => child !== false && child != null && child !== ''));
  return node;
}

// The clock of every check. local.js may pin the Bogotá time of day (team panel); null there means the real clock.
function now() {
  const pinned = clock();
  return pinned ? L.departsAt(L.bogotaDate(Date.now()), pinned) : Date.now();
}

// Seats at the tap. Not re-read from the sheet: the number loaded with the page, unless the team panel set another.
const seatsNow = (ride) => seatsOverride(ride.ride_id) ?? ride.seats_left;

// Formats as design.md gives them: "10:00", "mié 4 nov", "$48.000".
const { fmtTime, fmtNumber } = L;
const dateFormat = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Bogota' });
function fmtDate(ms, afterWeekday = ' ') {
  const part = Object.fromEntries(dateFormat.formatToParts(ms).map((p) => [p.type, p.value.replace('.', '')]));
  return `${part.weekday}${afterWeekday}${part.day} ${part.month}`;
}
const routeLabel = (dir) => CITY[dir].join(' → ');
const seatsLabel = (n) => (n === 1 ? t('card.seats.1') : t('card.seats.n', { n }));

// The screen on show: '', 'filtros' or 'viaje=<ride id>'. Kept here, not read from the address, because inside an embedding
// frame (Apps Script) links may not be followed and the address may not change. The address follows when it can, for the back button.
let screen = '';
const addressHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
// replace: a redirect takes the place of the address it leaves, so the back button does not return to it and bounce again.
function go(target, replace) {
  if (!data) return; // the load-error screen: its links lead nowhere until the rides are in
  screen = target;
  try {
    if (addressHash() !== target) replace ? location.replace('#' + target) : (location.hash = target);
  } catch { /* the address stays; the screen still changes */ }
  route();
}

const strip = (iconName, text) => el('div', { class: 'strip' }, icon(iconName, 16), text);
const sentStrip = () => strip('wait', t('card.sent'));

// ---------- shared pieces

const chip = (iconName, text) => el('span', { class: 'chip' }, icon(iconName, 16), text);
const button = (cls, title, subtitle, attrs) =>
  el('button', { type: 'button', class: 'btn ' + cls, ...attrs }, el('b', {}, title), subtitle && el('small', {}, subtitle));
// Neutral placeholder, never a photo: no real driver data is in the repo.
const avatar = (cls = '') => el('span', { class: 'avatar ' + cls }, icon('person', 24), el('span', { class: 'badge' }, icon('verified', 16)));

function points(ride, icons) {
  const row = (iconName, id, last) => {
    const p = data.points.get(id);
    return el('div', { class: 'point' + (last ? '' : ' line') },
      icon(iconName),
      el('div', {}, el('div', {}, p.name), el('small', {}, p.city)));
  };
  return el('div', { class: 'points' }, row(icons[0], ride.pickup_point_id), row(icons[1], ride.dropoff_point_id, true));
}

// Header and filter field of the feed and of its empty and error states.
const feedTop = () => el('header', { class: 'top' },
  el('div', { class: 'bar' }, el('h1', {}, t('page.title'))), // Figma's menu and help icons are not drawn (Maxim, 22 Dec 2026)
  el('a', { class: 'field', href: '#filtros' },
    el('span', {}, filter.named ? routeLabel(filter.dir) : t('filter.all')),
    el('small', {}, t(filter.seats === 1 ? 'filter.summary.1' : 'filter.summary', { n: filter.seats, cuando: filter.day ? fmtDate(dayMs(filter.day)) : t('filter.anydeparture') }))));

const emptyState = (title, body, cta, onclick) => el('section', { class: 'empty' },
  el('span', { class: 'tile' }, icon('search')),
  el('h2', {}, title),
  body && el('p', {}, body),
  cta && el('button', { type: 'button', class: 'btn small', onclick }, cta));

// ---------- loading

// Rides from the script bound to the coordinator's sheet (apps-script/Code.gs): { rides, points } as CSV text.
const fromAppsScript = () => new Promise((resolve, reject) => google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).getRides());

async function load() {
  try {
    const got = RIDES_SOURCE === 'apps_script' ? { source: RIDES_SOURCE, ...(await fromAppsScript()) } : await loadLocal(now());
    // Sheet rows are checked here: skipped rows are counted, never drawn. The reasons go to the console for the team.
    const read = got.list ?? L.sheetData(got.rides, got.points);
    if (read.skipped.length) console.warn(`rides sheet: ${read.skipped.length} row(s) skipped`, read.skipped);
    data = { points: new Map(read.points.map((p) => [p.point_id, p])), rides: read.rides, source: got.source, skipped: read.skipped.length };
  } catch (error) {
    console.error('rides load failed', error);
    // Figma's "connection lost" frame was not read (design.md N11): the empty-state layout with provisional strings.
    return fill(app, feedTop(), emptyState(t('load.error'), null, t('load.retry'), load));
  }
  screen = addressHash();
  // Recorded only after the rides are loaded and the first screen is drawn by the script.
  route();
  track('listing_opened', { direction_shown: filter.dir, rides_source: data.source, rows_skipped: data.skipped, snapshot: L.snapshot(data.rides, now()) });
}

// Draws the screen named by `screen`. Called by go() and, when the address changes by itself (the back button), by the listener at the end.
function route() {
  if (!data) return;
  if (sheet.open) sheet.close();
  const hash = screen;
  const ride = data.rides.find((r) => hash === 'viaje=' + r.ride_id);
  const left = shown;
  shown = null;
  scrollTo(0, 0);
  if (ride) {
    if (details(ride)) track('ride_details_opened', rideProps(ride, now()));
    return;
  }
  dropMap();
  if (hash.startsWith('viaje=')) return go('', true); // a ride that is not in the sheet: back to the feed
  if (hash === 'filtros') return filters();
  feed();
  // The feed is drawn first, so the sheet stands over it.
  if (left && L.asksWhy({ rideId: left.ride.ride_id, full: left.full, requested: !!L.standingRequest(events(), left.ride), joined, asked })) openWhy(left.ride);
}

// ---------- 1. feed

function feed() {
  const at = now(), log = events();
  const pending = (r) => L.standingRequest(log, r);
  // Drawn: rides that can be booked, and rides with a request out. Figma has no card for a full ride in the feed.
  const rides = data.rides
    .filter((r) => r.direction === filter.dir && (!filter.day || L.dayOf(r, at) === filter.day))
    .filter((r) => {
      const state = L.rideState(r, at);
      return state === 'bookable' ? pending(r) || !fullJust.has(r.ride_id) : state && pending(r);
    })
    .sort((a, b) => a.departs_at - b.departs_at);

  const day = (name, dayNumber) => {
    const cards = rides.filter((r) => L.dayOf(r, at) === name).map((r) => card(r, pending(r)));
    if (!cards.length) return null;
    const fecha = fmtDate(at + dayNumber * 24 * 3600e3);
    const [label, date = fecha] = t('day.' + name, { fecha }).split(' · ');
    return [el('h2', { class: 'day' }, label, el('span', {}, ' · ' + date)), cards];
  };

  fill(app,
    feedTop(),
    rides.length ? [day('today', 0), day('tomorrow', 1)] : emptyState(t('empty.title'), t('empty.body'))); // Figma's "Crear solicitud" button is not drawn (Maxim, 22 Dec 2026)
}

// The card has no button: the whole card opens ride details.
function card(ride, requested) {
  const body = el('a', { class: 'card', href: '#viaje=' + ride.ride_id },
    ride.seats_left > 0 && chip('people', seatsLabel(ride.seats_left)), // a requested ride that is now full has no seats chip
    el('div', { class: 'time' }, fmtTime(ride.departs_at)),
    el('div', { class: 'price' }, t('card.price', { precio: fmtNumber(ride.price_per_seat) })),
    points(ride, ['dot', 'flagfill']),
    el('div', { class: 'driver' },
      avatar('plain'),
      el('div', {},
        el('div', {}, ride.driver_label, ride.driver_rating != null && [' ', icon('star', 16), ` ${ride.driver_rating.toFixed(1)} `,
          ride.driver_ratings != null && el('small', {}, `(${ride.driver_ratings})`)]),
        el('small', {}, ride.car))),
    ride.comment && el('p', { class: 'bubble' }, ride.comment));
  return requested ? el('div', { class: 'sent' }, sentStrip(), body) : body;
}

// ---------- 2. filters

// From, To and Seats open sub-screens that design.md did not read: the rows are drawn and do nothing.
// When opens Figma's "Departure date" sheet (design.md 3.3a): a wheel limited to today and tomorrow, "Listo" applies, the row's cross resets.
// A suggested direction fills From and To. The suggestions are the directions the rides data has.
function filters() {
  const draft = { ...filter };
  const row = (badge, label, value) => el('div', { class: 'field row' }, badge, el('div', {}, el('small', {}, label), el('span', {}, value)));
  const letter = (text, cls) => el('span', { class: 'letter ' + cls, 'aria-hidden': 'true' }, text);

  const paint = () => fill(app,
    el('header', { class: 'top' },
      el('div', { class: 'bar' }, el('a', { href: '#', 'aria-label': t('B.sheet.close') }, icon('close')), el('h1', {}, t('filters.title')), el('span', { class: 'icon' })),
      row(letter('A', 'a'), t('filters.from'), CITY[draft.dir][0]),
      row(letter('B', 'b'), t('filters.to'), draft.named ? CITY[draft.dir][1] : t('filter.all')),
      el('div', { class: 'field row when' },
        el('button', { type: 'button', class: 'open', onclick: () => openDate(draft.day, (day) => { draft.day = day; paint(); }) },
          icon('calendar'), el('div', {}, el('small', {}, t('filters.when')), el('span', {}, draft.day ? fmtDate(dayMs(draft.day), ', ') : t('filters.anydate')))),
        draft.day && el('button', { type: 'button', class: 'clear', 'aria-label': t('filters.date.clear'), onclick: () => { draft.day = null; paint(); } }, icon('close', 16))),
      row(icon('people'), t('filters.seats'), draft.seats === 1 ? t('filters.seats.1') : t('filters.seats.n', { n: draft.seats }))),
    el('section', { class: 'suggest' }, L.DIRECTIONS.map((dir) =>
      el('button', { type: 'button', onclick: () => { draft.dir = dir; draft.named = true; paint(); } },
        el('span', { class: 'tile' }, icon('search')), routeLabel(dir)))),
    el('div', { class: 'dock pinned' }, button('primary', t('filters.done'), null, { onclick: () => {
      filter = draft;
      track('filters_applied', { direction_shown: filter.dir, destination_named: filter.named, seats_filter: filter.seats, day_filter: filter.day || 'any', snapshot: L.snapshot(data.rides, now(), filter.dir) });
      go('');
    } })));
  paint();
}

// ---------- 3. ride details

const rideProps = (ride, at) => ({ ride_id: ride.ride_id, direction: ride.direction, day: L.dayOf(ride, at), lead_time_min: L.leadTimeMin(ride, at) });

function details(ride) {
  dropMap();
  const id = ride.ride_id, at = now();
  // A request means WhatsApp was opened for this ride at least once. The page never learns the driver's answer.
  const request = L.standingRequest(events(), ride);
  const state = L.rideState(ride, at);
  // A ride opened by its address that cannot be booked: full has a Figma state, anything else goes back to the feed.
  if (!request && !fullJust.has(id) && state !== 'bookable' && state !== 'full') return void go('', true);
  const full = !request && (fullJust.has(id) || state === 'full');
  const when = `${fmtDate(ride.departs_at, ', ')} ${fmtTime(ride.departs_at)}`;
  const pickup = data.points.get(ride.pickup_point_id);

  const driver = () => el('div', { class: 'driver' },
    avatar(),
    // The string's two halves, each drawn only if the sheet has its value.
    el('div', {}, el('b', {}, ride.driver_label), el('div', {}, t('details.rides', { nota: ride.driver_rating?.toFixed(1), viajes: fmtNumber(ride.driver_rides) })
      .split(' · ').filter((half, i) => [ride.driver_rating, ride.driver_rides][i] != null).join(' · '))));

  // After WhatsApp: the question is a sheet opened by the send (openBooked). Closed unanswered, or answered "still waiting",
  // it stays here as a line in the place of the "Enviaste una solicitud" strip; answered yes or no, the line says which.
  const booking = request && L.bookingState(events(), ride);
  const requestLine = () => {
    const booked = booking.answer === 'yes';
    if (L.answeredBooking(booking.answer)) return strip(booked ? 'check' : 'wait', t(booked ? 'booked.done' : 'why2.done'));
    if (asking === id) return sentStrip(); // the question is up as a sheet: not asked twice on one screen
    return el('div', { class: 'ask' }, el('span', {}, t('booked.q')),
      el('button', { type: 'button', class: 'btn small', onclick: () => answerBooked(ride, 'yes') }, el('b', {}, t('booked.1'))),
      el('button', { type: 'button', class: 'btn small', onclick: () => answerBooked(ride, 'no') }, el('b', {}, t('booked.2'))));
  };

  let blocks, dock;
  if (!full) {
    blocks = [
      request && requestLine(),
      el('section', { class: 'block' }, ride.seats_left > 0 && chip('person', seatsLabel(ride.seats_left)), el('h2', {}, when), points(ride, ['seat', 'flag'])),
      el('section', { class: 'block' }, driver(), ride.comment && el('p', { class: 'bubble' }, ride.comment)),
      // The car block of Figma's Pending screen (4827:84353), moved here without its picture (Maxim, 30 Dec 2026).
      ride.car && el('section', { class: 'block' }, ride.car),
      // Figma has a "Passengers" block here; removed (Maxim, 22 Dec 2026): the test does not track who joined.
    ];
    // "Unirme" stays after a request, so WhatsApp can be opened again (decisions.md, 22 Dec 2026); it goes only when the ride cannot be booked.
    dock = state === 'bookable' && !fullJust.has(id) && button('primary', t('B.button'), t('card.price', { precio: fmtNumber(ride.price_per_seat) }), { onclick: () => join(ride) });
  } else {
    blocks = [
      el('section', { class: 'block' }, el('h2', {}, t('full.badge')), driver()),
      el('section', { class: 'block' }, points(ride, ['seat', 'flag'])),
    ];
    dock = button('primary', t('full.cta'), null, { onclick: () => go('') });
  }

  const tiles = el('div', { class: 'tiles' });
  // No pin for a pickup point without checked coordinates: the flat area stays empty.
  const pin = L.hasCoords(pickup) && el('div', { class: 'pin' },
    el('div', { class: 'label' }, el('small', {}, t('details.pin')), `${pickup.name.split(',')[0]}, ${pickup.city}`),
    el('span', { class: 'marker' }, icon('seat')), el('i'));
  // Until the map loads, and if it never does, the buttons do nothing and the pin stands on the flat area.
  const locate = el('button', { type: 'button', class: 'mapbtn locate', 'aria-label': t('details.pin') }, icon('locate'));
  const showRoute = el('button', { type: 'button', class: 'mapbtn route' }, el('span', { class: 'tile' }, icon('route')), t('details.route'));
  fill(app,
    el('div', { class: 'map pinned' }, tiles, pin, locate, showRoute),
    el('a', { class: 'mapbtn back pinned', href: '#', 'aria-label': t('details.back') }, icon('back')),
    el('div', { class: 'blocks' + (dock ? ' docked' : '') }, el('i', { class: 'grabber' }), blocks),
    dock && el('div', { class: 'dock pinned' }, dock));
  drawMap(ride, { tiles, pin, locate, showRoute });
  shown = { ride, full };
  return true;
}

function dropMap() {
  map?.remove();
  map = null;
}

// Leaflet from the CDN, asked for once. A failed load is not retried until the page is reloaded.
function loadLeaflet() {
  leaflet ??= new Promise((resolve, reject) => {
    const from = (tag, attrs) => el(tag, { ...attrs, crossorigin: 'anonymous' });
    document.head.append(
      from('link', { rel: 'stylesheet', href: LEAFLET + 'css', integrity: LEAFLET_SRI.css }),
      from('script', { src: LEAFLET + 'js', integrity: LEAFLET_SRI.js, onload: () => resolve(window.L), onerror: reject }));
  });
  return leaflet;
}

// Puts a real map under the pin. If the library does not load, the flat area stays and nothing else changes;
// if only the tiles fail, the map keeps the flat colour and still moves.
async function drawMap(ride, { tiles, pin, locate, showRoute }) {
  let lib;
  try { lib = await loadLeaflet(); } catch { return; }
  if (!tiles.isConnected || !pin) return; // the passenger left this screen while it loaded, or the pickup has no coordinates
  const at = (id) => [data.points.get(id).lat, data.points.get(id).lng];
  const pickup = at(ride.pickup_point_id), dropoff = at(ride.dropoff_point_id);
  const marker = (html) => lib.marker(html === pin ? pickup : dropoff, { icon: lib.divIcon({ html, className: '', iconSize: [0, 0] }), interactive: false, keyboard: false });

  const here = map = lib.map(tiles, { center: pickup, zoom: STREET_ZOOM, zoomControl: false, zoomSnap: 0.5 });
  here.attributionControl.setPrefix(false);
  lib.tileLayer(TILES, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(here);
  pin.classList.add('onmap');
  marker(pin).addTo(here);

  locate.onclick = () => here.setView(pickup, STREET_ZOOM);
  let drawn = false;
  if (L.hasCoords(data.points.get(ride.dropoff_point_id))) showRoute.onclick = () => {
    if (!drawn) {
      // shortcut: a straight line, not the road route; a real route needs a routing service.
      lib.polyline([pickup, dropoff], { color: '#1C1C1C', weight: 4, interactive: false }).addTo(here);
      marker(el('span', { class: 'marker end' }, icon('flag'))).addTo(here);
      drawn = true;
    }
    // Room for the label above and around the pin, the sheet's edge below, and the two buttons on the right.
    here.fitBounds([pickup, dropoff], { paddingTopLeft: [100, 130], paddingBottomRight: [150, 64] });
    track('route_shown', rideProps(ride, now()));
  };
}

// Checks the ride against the clock and the seats at the tap. A tap on a ride that is gone is never a seat request.
function closedTap(ride, state, at) {
  track('closed_ride_tapped', { ...rideProps(ride, at), closed_reason: L.closedReason({ ...ride, seats_left: seatsNow(ride) }, at) });
  if (sheet.open) sheet.close();
  // Figma has "No seats left" and no state for a ride that departed with its details open: that one goes back to the feed, where it is gone.
  if (state !== 'full') return screen ? go('') : feed();
  fullJust.add(ride.ride_id);
  details(ride);
}

function join(ride) {
  const at = now(), state = L.rideState({ ...ride, seats_left: seatsNow(ride) }, at);
  joined.add(ride.ride_id); // from here on, leaving this ride is not a refusal: no reasons sheet
  if (state !== 'bookable') return closedTap(ride, state, at);
  track('request_started', rideProps(ride, at));
  openConfirm(ride);
}

const dayMs = (day) => now() + (day === 'tomorrow' ? 24 * 3600e3 : 0);

// "Departure date" sheet, Figma 3627:253465: three slots, the middle one is the choice. Figma's wheel goes on to later dates;
// the test has rides for today and tomorrow only (design.md N13).
function openDate(current, apply) {
  let pick = current || 'today';
  const slot = (day, mid) => el('button', { type: 'button', class: mid ? 'mid' : '', disabled: !day, 'aria-pressed': String(mid),
    onclick: () => { pick = day; paint(); } }, day ? t('filters.date.' + day) : '');
  const paint = () => fill(sheet,
    el('section', { class: 'block date' },
      el('div', { class: 'sheethead' },
        el('h2', {}, t('filters.date.title')),
        el('button', { type: 'button', 'aria-label': t('filters.date.close'), onclick: () => sheet.close() }, icon('close'))),
      el('div', { class: 'wheel' },
        slot(pick === 'tomorrow' ? 'today' : null, false), slot(pick, true), slot(pick === 'today' ? 'tomorrow' : null, false)),
      button('primary', t('filters.date.done'), null, { onclick: () => { sheet.close(); apply(pick); } })));
  paint();
  sheet.showModal();
}

// ---------- 4. "Confirm details"

// The number WhatsApp opens on: the ride's driver, unless the team panel set the tester's own.
const waNumber = (ride) => waOverride() ?? ride.driver_whatsapp;

// Inside another app on an iPhone (the inDrive view) there are no tabs: wa.me would replace this page with no way back.
// So the chat is handed straight to the WhatsApp app, and this page stays. If nothing took it in 1.5 s, wa.me opens here as before.
function openOutside(appLink, link) {
  let left = false;
  const gone = () => { left = left || document.hidden; };
  document.addEventListener('visibilitychange', gone);
  setTimeout(() => {
    document.removeEventListener('visibilitychange', gone);
    if (!left) location.href = link;
  }, 1500);
  location.href = appLink;
  return {};
}

// Inside another app on Android: the address is marked for the inDrive view to hand to the phone, and this page stays.
// A view that does not know the mark loads wa.me over this page, as before.
function openHere(link) {
  location.href = link;
  return {};
}

function openConfirm(ride) {
  let chips = L.seatChips(seatsNow(ride));
  let seats = L.preselect(filter.seats, seatsNow(ride));
  let left = null, failed = false;
  const openedAt = Date.now();
  // Created once so a repaint keeps what was typed. The text goes only into the WhatsApp message: never stored, never in an event.
  const comment = el('textarea', { maxlength: '255', placeholder: t('B.comment.placeholder'), 'aria-label': t('B.comment.label') });
  const phoneError = el('p', { class: 'note error', hidden: true }, icon('alert', 16), t('B.comment.phone'));
  const blocked = (on) => { phoneError.hidden = !on; comment.classList.toggle('error', on); };
  comment.addEventListener('input', () => blocked(false));

  function send() {
    // A double tap on "Unirme" lands its second tap on this button, drawn at the same place: ignored.
    if (Date.now() - openedAt < 400) return;
    const at = now(), seatsLeft = seatsNow(ride);
    const state = L.rideState({ ...ride, seats_left: seatsLeft }, at);
    const check = L.sendCheck({ state, seatsLeft, seats, comment: comment.value });
    if (check === 'closed') return closedTap(ride, state, at);
    if (check === 'phone') return blocked(true);
    if (check === 'fewer') {
      chips = L.seatChips(seatsLeft);
      seats = left = seatsLeft;
      return paint();
    }
    left = null;
    const [origen, destino] = CITY[ride.direction];
    const text = L.waMessage({ seats, origen, destino, departs_at: ride.departs_at, price_per_seat: ride.price_per_seat, comment: comment.value });
    // Opened inside the tap, so a popup blocker lets it through. The team panel can make the next one fail once, as a blocker would.
    const link = L.waLink(waNumber(ride), text);
    const opened = failOnce() ? null
      : L.inAppIOS(navigator.userAgent, navigator.platform) ? openOutside(L.waAppLink(waNumber(ride), text), link)
      : L.inAppAndroid(navigator.userAgent) ? openHere(L.outsideLink(link))
      : window.open(link, '_blank');
    failed = !opened;
    if (failed) return paint(); // WhatsApp did not open: no request is recorded
    // Intent to contact: the page cannot see whether the message was sent, answered, or the ride taken.
    // WhatsApp is open: whatever recording does, the sheet must not stay up asking for a second send.
    try {
      opened.opener = null; // the WhatsApp tab gets no handle on this page
      // The first open per ride is the request; a repeat is recorded apart and is not a second request.
      if (L.requestEvent(events(), ride) === 'whatsapp_reopened') track('whatsapp_reopened', { ...rideProps(ride, at), seats_requested: seats });
      else track('seat_requested', {
        ...rideProps(ride, at),
        departure_time: new Date(ride.departs_at).toISOString(), // with ride_id, what standingRequest matches on
        pickup_point_id: ride.pickup_point_id,
        dropoff_point_id: ride.dropoff_point_id,
        price_per_seat: ride.price_per_seat,
        seats_left_shown: ride.seats_left,
        seats_requested: seats,
        rides_bookable_dir_day: L.snapshot(data.rides, at)[ride.direction][L.dayOf(ride, at)].rides_bookable,
      });
    } finally {
      openBooked(ride); // redraws the details behind it; the same sheet now asks whether the seat was booked; it is there when the passenger is back
    }
  }

  function paint() {
    fill(sheet,
      el('section', { class: 'block' },
        el('div', { class: 'sheethead' },
          el('h2', {}, t('B.sheet.title')),
          el('button', { type: 'button', 'aria-label': t('B.sheet.close'), onclick: () => sheet.close() }, icon('close'))),
        el('div', { class: 'pad' }, routeLabel(ride.direction), el('small', {}, `${fmtDate(ride.departs_at, ', ')} · ${fmtTime(ride.departs_at)}`))),
      el('section', { class: 'block' },
        el('h3', { class: 'pad' }, t('B.seats.label')),
        el('div', { class: 'seats' }, chips.map((n) =>
          el('button', { type: 'button', 'aria-pressed': String(n === seats), onclick: () => { seats = n; left = null; paint(); } },
            n === seats && icon('person', 16), String(n)))),
        left && el('p', { class: 'note warning' }, left === 1 ? t('B.taken.1') : t('B.taken', { n: left }))),
      el('section', { class: 'block' },
        el('h3', { class: 'pad' }, t('B.comment.label')),
        comment,
        phoneError,
        el('div', { class: 'send' },
          button('primary', t('Ba.send'), t(seats === 1 ? 'B.total.1' : 'B.total', { total: fmtNumber(seats * ride.price_per_seat), n: seats }), { onclick: send }),
          failed && el('div', { class: 'snack negative', role: 'alert' },
            icon('info'), el('span', {}, t('Ba.error')), el('button', { type: 'button', onclick: send }, t('retry'))))));
  }

  paint();
  sheet.showModal();
}

// ---------- reasons sheets (decisions.md, 22 Dec and 29 Dec 2026; not in Figma)

// A sheet of rows. Taps in its first 400 ms are ignored: the second tap of a double tap on whatever opened it
// would land on a row drawn under the finger.
function rowsSheet(title, labels, onpick) {
  const drawn = Date.now();
  fill(sheet,
    el('section', { class: 'block reasons' },
      el('div', { class: 'sheethead' },
        el('h2', { tabindex: '-1', style: 'outline: none' }, title),
        el('button', { type: 'button', 'aria-label': t('nfm.close'), onclick: () => sheet.close() }, icon('close'))),
      labels.map((label, i) => el('button', { type: 'button', class: 'field row', onclick: () => { if (Date.now() - drawn >= 400) onpick(i); } }, label))));
  if (!sheet.open) sheet.showModal();
  sheet.querySelector('h2').focus(); // the tapped row is gone: focus stays in the sheet and the new question is read out
}

// The optional text behind "Otro motivo". An empty send closes with nothing more recorded; a phone number is not taken.
// "Enviar" ignores its first 400 ms, as the rows do: the second tap of a double tap on "Otro motivo" lands on it.
function otherSheet(onsend) {
  const drawn = Date.now();
  const text = el('textarea', { maxlength: String(L.OTHER_TEXT_MAX), placeholder: t('other.placeholder'), 'aria-label': t('other.title') });
  const phoneError = el('p', { class: 'note error', role: 'alert', hidden: true }, icon('alert', 16), t('other.phone'));
  const blocked = (on) => { phoneError.hidden = !on; text.classList.toggle('error', on); };
  text.addEventListener('input', () => blocked(false));
  const send = () => {
    if (Date.now() - drawn < 400) return;
    const check = L.otherText(text.value);
    if (check === 'phone') return blocked(true);
    if (check === 'send') onsend(L.cutOther(text.value));
    sheet.close();
  };
  fill(sheet,
    el('section', { class: 'block reasons' },
      el('div', { class: 'sheethead' },
        el('h2', { tabindex: '-1', style: 'outline: none' }, t('other.title')),
        el('button', { type: 'button', 'aria-label': t('nfm.close'), onclick: () => sheet.close() }, icon('close'))),
      text,
      phoneError,
      el('div', { class: 'send' }, button('primary', t('other.send'), null, { onclick: send }))));
  sheet.querySelector('h2').focus();
}

// Both reasons sheets. One tap records the reason, with the place of its row: `<name>_submitted`. A reason with details then
// asks one more question (`<name>_detailed`); "other" offers an optional text (`<name>_commented`). The close icon, the backdrop
// or Esc close at any step with nothing more recorded. ids: the strings' prefix, numbered by the reason's place in `all`.
function askReasons({ name, ids, order, all, details, props }) {
  rowsSheet(t(`${ids}.title`), order.map((reason) => t(`${ids}.${all.indexOf(reason) + 1}`)), (i) => {
    const reason = order[i];
    track(name + '_submitted', { ...props, reasons: [reason], position: i + 1 });
    const more = details[reason];
    if (more) rowsSheet(t(`${ids}.more.title.${reason}`), more.map((_, n) => t(`${ids}.more.${reason}.${n + 1}`)), (n) => {
      track(name + '_detailed', { ...props, reasons: [reason], detail: more[n] });
      sheet.close();
    });
    else if (reason === 'other') otherSheet((comment) => track(name + '_commented', { ...props, reasons: [reason], comment }));
    else sheet.close();
  });
}

// Opened by route() over the feed when a ride's details were left without "Unirme".
function openWhy(ride) {
  asked.add(ride.ride_id);
  const props = rideProps(ride, now());
  askReasons({ name: 'not_for_me', ids: 'nfm', order: whyOrder, all: L.REASONS, details: L.REASON_DETAILS, props });
  track('not_for_me_opened', props);
}

// ---------- "Did you manage to book?" after WhatsApp and "Why didn't you book?" behind its "No" (not in Figma)

// departure_time: with ride_id, what tells this ride from one that reuses its id on another day.
const bookingProps = (ride) => ({ ...rideProps(ride, now()), departure_time: new Date(ride.departs_at).toISOString() });
const redraw = (ride) => { if (screen === 'viaje=' + ride.ride_id) details(ride); };

// Opened by the send, right after WhatsApp. Closing it without a tap records no answer: the question stays on the ride's details.
let asking = null; // the ride whose question is up as a sheet
sheet.addEventListener('close', () => {
  if (!asking) return;
  const ride = data.rides.find((r) => r.ride_id === asking);
  asking = null;
  if (ride) redraw(ride); // closed unanswered: the question moves to the ride's details
});
function openBooked(ride) {
  const state = L.bookingState(events(), ride);
  asking = state ? ride.ride_id : null;
  redraw(ride);
  scrollTo(0, 0);
  if (!state) return sheet.close(); // the request was not recorded: nothing to ask about, and the confirm sheet must not stay up
  // Recorded once per WhatsApp open: an unanswered question is told from one never seen.
  if (!state.shown) track('booking_question_shown', bookingProps(ride));
  rowsSheet(t('booked.q'), L.BOOKING_ANSWERS.map((_, i) => t('booked.' + (i + 1))), (i) => answerBooked(ride, L.BOOKING_ANSWERS[i]));
}

// "Still waiting" is recorded and closes the sheet: the question stays on the ride's details for the answer that comes later.
function answerBooked(ride, value) {
  track('booking_answered', { ...bookingProps(ride), answer: value });
  redraw(ride);
  if (value === 'no') openWhyNot(ride); else sheet.close(); // closing a sheet that asked redraws the details once more
}

// Closing it without a tap leaves the "No" recorded and no reason.
function openWhyNot(ride) {
  const props = bookingProps(ride);
  askReasons({ name: 'not_booked', ids: 'why2', order: L.NOT_BOOKED_REASONS, all: L.NOT_BOOKED_REASONS, details: L.NOT_BOOKED_DETAILS, props });
  track('not_booked_opened', props);
}

// ---------- start

// The entry link's parameters exist only where the page has its own address (local.js); in the Apps Script build there are none.
const link = linkParams();
init({
  passenger_key: stored('cp.passenger_key'),
  entry: link?.entry ?? null,
  booking_mode: L.BOOKING_MODE,
  is_test: link?.is_test ?? false,
  page_version: L.PAGE_VERSION,
});
// Links inside the page ("#", "#filtros", "#viaje=…") are never left to the browser: an embedding frame may block or rewrite them.
document.addEventListener('click', (e) => {
  const anchor = e.target.closest?.('a[href^="#"]');
  if (!anchor || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // modified clicks are the browser's
  e.preventDefault();
  go(anchor.getAttribute('href').slice(1));
});
// The address changed without go(): the browser's back or forward button, where the frame lets it reach the page.
addEventListener('hashchange', () => { if (addressHash() !== screen) { screen = addressHash(); route(); } });
// A tap on the dimmed page above the sheet closes it.
sheet.addEventListener('click', (e) => { if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) sheet.close(); });
load();
