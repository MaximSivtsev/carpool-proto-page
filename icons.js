// Stand-in icons drawn to match the Figma screenshots: the team library's SVGs are not exported (design.md section 2).
// Static markup from this file only, never from data. 24 x 24, drawn in the current text colour.

const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor"';

const ICONS = {
  wait: `<path ${S} d="M7 3h10M7 21h10M8 3v3.5c0 1.2.5 2.2 1.4 3L12 12l2.6-2.5c.9-.8 1.4-1.8 1.4-3V3M8 21v-3.5c0-1.2.5-2.2 1.4-3L12 12l2.6 2.5c.9.8 1.4 1.8 1.4 3V21"/>`,
  people: `<circle ${F} cx="9" cy="8" r="3.5"/><path ${F} d="M2 19c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5v1H2z"/><circle ${F} cx="17" cy="8.5" r="2.8"/><path ${F} d="M17.5 13.6c2.7.3 4.5 2 4.5 4.6V20h-4v-1c0-2-.9-3.7-2.4-4.9.6-.3 1.2-.5 1.9-.5z"/>`,
  person: `<circle ${F} cx="12" cy="7.5" r="4"/><path ${F} d="M4 20c0-3.9 3.6-6.5 8-6.5s8 2.6 8 6.5v1H4z"/>`,
  dot: `<circle fill="none" stroke="currentColor" stroke-width="3" cx="12" cy="12" r="4.5"/>`,
  flagfill: `<path ${F} d="M6 4h12l-2.5 4.5L18 13H8v7H6z"/>`,
  flag: `<path ${S} d="M6 21V4h12l-2.5 4.5L18 13H6"/>`,
  seat: `<circle ${S} cx="9" cy="5" r="2.5"/><path ${S} d="M5 9.5l2.5 6.5H14l3 5M9.5 10.5l2 3.5h4M17.5 5.5l2 2.5"/>`,
  star: `<path ${F} d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4L12 17.3l-5.7 3.1 1.1-6.4L2.8 9.5l6.4-.9z"/>`,
  search: `<circle ${S} cx="11" cy="11" r="6.5"/><path ${S} d="M16 16l4 4"/>`,
  check: `<path ${S} d="M5 12.5l4.5 4.5L19 7.5"/>`,
  close: `<path ${S} d="M6 6l12 12M18 6L6 18"/>`,
  back: `<path ${S} d="M20 12H4M10 6l-6 6 6 6"/>`,
  locate: `<path ${S} d="M20 4L4 10.5l6.5 3 3 6.5z"/>`,
  route: `<circle ${S} cx="6" cy="18" r="2"/><circle ${S} cx="18" cy="6" r="2"/><path ${S} d="M6 16V8a3 3 0 0 1 6 0v8a3 3 0 0 0 6 0V8M4 7l2-2 2 2"/>`,
  clock: `<circle ${S} cx="12" cy="12" r="9"/><path ${S} d="M12 7v5l3 2"/>`,
  calendar: `<rect ${S} x="4" y="5" width="16" height="15" rx="2"/><path ${S} d="M4 10h16M8 3v4M16 3v4"/><path ${F} d="M7 13h3v3H7z"/>`,
  verified: `<circle fill="#2F6BFF" stroke="#fff" stroke-width="2" cx="12" cy="12" r="10"/><path fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" d="M7.500 12.300l3 3 6-6.300"/>`,
  info: `<circle ${S} cx="12" cy="12" r="9"/><path ${S} d="M12 7.500v5.500"/><circle ${F} cx="12" cy="16.500" r="1.200"/>`,
  alert: `<circle ${F} cx="12" cy="12" r="10"/><path fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" d="M12 7v6"/><circle fill="#fff" cx="12" cy="16.800" r="1.300"/>`,
};

export function icon(name, size = 24) {
  const box = document.createElement('span');
  box.className = 'icon';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}">${ICONS[name]}</svg>`;
  return box;
}
