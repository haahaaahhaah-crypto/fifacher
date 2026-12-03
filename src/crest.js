// ---------------------------------------------------------------------------
// Club crests — the XFC 27 shield.
//
// XFC 27 draws every badge as a seven-point shield with a 145° two-tone
// gradient and the club's initials in heavy type: no images, no fetch, no
// trademarked artwork. This is that same mark, ported to inline SVG so one
// rule feeds the score bug, the team picker and the menu, and all 300 clubs
// get a badge derived from their own kit colours.
//
// The outline points come straight from XFC 27's CSS:
//   clip-path: polygon(8% 0, 92% 0, 100% 17%, 84% 78%, 50% 100%, 16% 78%, 0 17%)
// scaled into a 40 × 44 viewBox.
// ---------------------------------------------------------------------------

const W = 40, H = 44;
const OUTLINE = [[3.2, 0], [36.8, 0], [40, 7.48], [33.6, 34.32], [20, 44], [6.4, 34.32], [0, 7.48]];

const path = (pts) => 'M' + pts.map(([x, y]) => `${r(x)} ${r(y)}`).join('L') + 'Z';
const r = (n) => Math.round(n * 100) / 100;

/** Same shield, shrunk about its centre — the rim is the gap between them. */
function inset(scale) {
  const cx = 20, cy = 20.5;
  return OUTLINE.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]);
}

const OUTER = path(OUTLINE);
const INNER = path(inset(0.855));

function rgb(hex) {
  const h = String(hex || '#888').replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '8');
  const n = parseInt(s.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex) {
  const [R, G, B] = rgb(hex);
  return (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
}

/** Mix toward white (amt > 0) or black (amt < 0). */
export function shade(hex, amt) {
  const c = rgb(hex).map((v) => {
    const t = amt < 0 ? 0 : 255;
    return Math.round(v + (t - v) * Math.abs(amt));
  });
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let uid = 0;

/**
 * @param {{primary:string, secondary:string, abbr:string}} club
 * @param {number} size rendered width in px (height is size × 1.1)
 * @param {{rim?:string, title?:string}} opts
 * @returns {string} inline SVG, safe to drop into innerHTML
 */
export function crestSVG(club, size = 34, opts = {}) {
  const primary = club.primary || '#2f6fd0';
  const secondary = club.secondary || '#101826';
  const abbr = (club.abbr || '?').slice(0, 3).toUpperCase();
  const id = 'xg' + (uid++);
  // A white kit needs a dark rim or the badge dissolves into a light panel;
  // a dark kit needs a light one or it dissolves into the navy shell.
  const rim = opts.rim || (luminance(primary) > 0.62 ? shade(secondary, -0.25) : shade(primary, 0.62));
  const ink = luminance(primary) > 0.58 ? '#0d1119' : '#ffffff';
  const fs = abbr.length >= 3 ? 12.4 : abbr.length === 2 ? 15 : 17;
  const title = opts.title ? `<title>${esc(opts.title)}</title>` : '';
  return `<svg class="xc" width="${size}" height="${r(size * 1.1)}" viewBox="0 0 ${W} ${H}" ` +
    `xmlns="http://www.w3.org/2000/svg" aria-hidden="${opts.title ? 'false' : 'true'}" ` +
    `style="flex:0 0 auto;display:block;overflow:visible">` +
    title +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.82" y2="1">` +
    `<stop offset="0" stop-color="${shade(primary, 0.20)}"/>` +
    `<stop offset="0.52" stop-color="${primary}"/>` +
    `<stop offset="1" stop-color="${shade(primary, -0.34)}"/>` +
    `</linearGradient></defs>` +
    `<path d="${OUTER}" fill="${rim}"/>` +
    `<path d="${INNER}" fill="url(#${id})"/>` +
    // the secondary colour earns its place as a base band, the way a real
    // shield carries the club's second colour without fighting the initials
    `<path d="${path([[8.3, 32.31], [20, 40.64], [31.7, 32.31], [29.4, 30.2], [10.6, 30.2]])}" ` +
    `fill="${secondary}" opacity="0.92"/>` +
    `<text x="20" y="24.4" text-anchor="middle" font-family="Inter,system-ui,-apple-system,'Segoe UI',sans-serif" ` +
    `font-size="${fs}" font-weight="900" letter-spacing="0.4" fill="${ink}">${esc(abbr)}</text>` +
    `</svg>`;
}

/** The competition's own mark: gold shield, dark initials. */
export function brandSVG(size = 42, label = 'XFC') {
  return crestSVG({ primary: '#f0cd6a', secondary: '#8d6a1c', abbr: label }, size, { rim: '#5d4712' });
}

/** Attach a crest to a DOM node, replacing whatever it held. */
export function mountCrest(node, club, size, opts) {
  node.innerHTML = crestSVG(club, size, opts);
  return node.firstChild;
}
