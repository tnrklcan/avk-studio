/* Marka simgesi ve ikonlar (satır içi SVG). Maskot: Klak. */
'use strict';
const CLAP = '<path d="M36 97 C31 98 26 95 25 90 L20 66 C18 57 23 49 32 47 L70 40 L58 91 Z"/><path d="M84 37 L126 29 L114 80 L72 88 Z"/><path d="M140 26 L182 18 L170 69 L128 77 Z"/><path d="M196 15 L207 13 C216 11 225 17 227 26 L231 46 C232 52 229 57 223 58 L184 66 Z"/>';
const BODY = '<path d="M30 130 C30 115 40 105 55 105 L193 105 C214 105 228 119 228 140 L228 178 C228 216 201 240 163 240 L95 240 C57 240 30 214 30 176 Z"/>';
function brandMark(size) {
  return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true">
<g class="m-clap" fill="#1d1d1f">${CLAP}</g>
<g class="m-body"><g fill="#1d1d1f">${BODY}</g>
<g class="m-eyes" fill="#fff"><rect x="116.5" y="142" width="23" height="44" rx="11.5"/><rect x="163.5" y="142" width="23" height="44" rx="11.5"/></g></g></svg>`;
}
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  image: icon('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M5 18l5-5 3 3 3-3 4 4"/>'),
  gallery: icon('<rect x="3" y="7" width="14" height="14" rx="3"/><path d="M8 3h10a3 3 0 0 1 3 3v10"/>'),
  spark: icon('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>'),
  kit: icon('<rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="13" y="13" width="8" height="7" rx="2"/><circle cx="7" cy="10" r="1.6"/>'),
  userPlus: icon('<circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.5 2.7-6 6-6s6 2.500 6 6M18 7v6M15 10h6"/>'),
  scene: icon('<circle cx="8" cy="8" r="3"/><path d="M3 19c0-3 2.200-5 5-5s5 2 5 5M14 20l4-7 3 7z"/>'),
  upscale: icon('<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'),
  edit: icon('<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM13 8l3 3"/>'),
  layers: icon('<path d="M12 3l9 5-9 5-9-5zM4 13l8 4.500 8-4.500M4 17l8 4.500 8-4.500"/>'),
  swap: icon('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
  camera: icon('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
  folder: icon('<path d="M3 6h6l2 2h10v11H3z"/>'),
  trash: icon('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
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
