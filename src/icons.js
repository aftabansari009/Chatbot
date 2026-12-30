const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l1.7-3.4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 11.5h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.8"/>',
  dumbbell: '<path d="M6 8v8m3-11v14m6-14v14m3-11v8M9 12h6M3 10v4m18-4v4"/>',
  log: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4m4-9h5m-5 4h5"/>',
  settings: '<path d="m9 3-.7 2.4-2.1 1.2-2.4-.6-2 3.5 1.7 1.8v2.4L1.8 15.5l2 3.5 2.4-.6 2.1 1.2L9 22h4l.7-2.4 2.1-1.2 2.4.6 2-3.5-1.7-1.8v-2.4l1.7-1.8-2-3.5-2.4.6-2.1-1.2L13 3Z" transform="translate(1 -0.5) scale(.95)"/><circle cx="11.5" cy="11.8" r="3"/>',
  spark: '<path d="m12 2 1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2Zm7 13 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  send: '<path d="m21 3-7.2 18-3.1-7.7L3 10.2 21 3Zm0 0L10.7 13.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7l0-7Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  leaf: '<path d="M20 4c-9 0-15 3-15 10a5 5 0 0 0 5 5c7 0 10-6 10-15ZM3 21c3-6 7-9 12-12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 5 9 5 9-5"/>',
  rotate: '<path d="M20 8a8 8 0 1 0 .4 7M20 3v5h-5"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'
};
export function icon(name, size = 20) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
}
export const mark = '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#ff7041"/><path d="M11 17h5v14h-5zm7-5h5v24h-5zm7 8h4v-8h5v24h-5v-8h-4zm11-3h4v14h-4z" fill="#20221f"/></svg>';
