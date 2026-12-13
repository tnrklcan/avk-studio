/* Marka simgesi ve ikonlar (satır içi SVG). Renkler: Yeni-Stil paleti. */
'use strict';
const PLAY = 'M48 52q0-12 11-6l45 28q9 6 0 12l-45 28q-11 6-11-6z';
const STAR = 'M112 20q3 17 20 20q-17 3-20 20q-3-17-20-20q17-3 20-20z';
let markId = 0;
function brandMark(size) {
  const id = 'bm' + (++markId);
  return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 150 150" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#267cde"/><stop offset=".3" stop-color="#775ce7"/><stop offset=".55" stop-color="#ad43bf"/><stop offset=".76" stop-color="#db3f85"/><stop offset="1" stop-color="#db7039"/></linearGradient></defs>
<rect class="m-tile" width="150" height="150" rx="38" fill="url(#${id})"/>
<path class="m-play" fill="#fff" d="${PLAY}"/><path class="m-star" fill="#fff" d="${STAR}"/></svg>`;
}
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  home: icon('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>'),
  film: icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.500z"/>'),
  link: icon('<path d="M9 15l6-6M10.5 6.500l1.500-1.500a4.200 4.200 0 0 1 6 6l-1.500 1.500M13.500 17.500L12 19a4.200 4.200 0 0 1-6-6l1.500-1.500"/>'),
  gear: icon('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  users: icon('<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-3.500 2.700-6 6-6s6 2.500 6 6M16 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.100.8 3.500 2.900 3.500 5.500"/>'),
  alert: icon('<path d="M12 4l9 16H3zM12 10v4M12 17v.1"/>'),
  bell: icon('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'),
  ugc: icon('<rect x="7" y="2.500" width="10" height="19" rx="3"/><circle cx="12" cy="10" r="2.300"/><path d="M9 17c.5-2 1.600-3 3-3s2.500 1 3 3"/>'),
  product: icon('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>'),
  history: icon('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2M3.500 12H2M22 12h-1.500"/>'),
  cine: icon('<path d="M4 9h16v10a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zM4 9l-.7-3.200 15.6-3.300.7 3.2zM8 4.800l3 3M13.500 3.700l3 3"/>'),
  anim: icon('<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14 7l3 3M19 14l.8 2.200L22 17l-2.200.8L19 20l-.8-2.200L16 17l2.200-.8z"/>')
};
