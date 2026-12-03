// ---------------------------------------------------------------------------
// XFC 27 clubs → FIFAcher teams.
//
// The database gives a club two colours and 25 fictional players with real
// football attributes. FIFAcher needs a kit, a procedural crest, eleven names
// on shirts and a 4-3-3. Everything in between is derived here, in code, so
// importing a different club never means authoring anything by hand.
//
// Nothing in this module touches THREE or the DOM: it is pure data, which is
// what lets the team picker and the headless tools share it.
// ---------------------------------------------------------------------------

import { LEAGUES, CLUBS, SQUADS, SOURCE } from './xfc27.js';

export { SOURCE };

/** The original FIFAcher exhibition side — the Acher family XI. */
export const ACHER_ID = 'acher-family';

const leagueMap = new Map(LEAGUES.map((l) => [l[0], { id: l[0], name: l[1], country: l[2] }]));
const clubMap = new Map(CLUBS.map((c) => [c[0], {
  id: c[0], name: c[1], leagueId: c[2], country: c[3], stadium: c[4],
  primary: c[5], secondary: c[6],
}]));

export const allLeagues = () => LEAGUES.map((l) => leagueMap.get(l[0]));
export const allClubs = () => CLUBS.map((c) => clubMap.get(c[0]));
export const clubById = (id) => clubMap.get(id) || null;
export const leagueById = (id) => leagueMap.get(id) || null;
export const clubsInLeague = (id) => allClubs().filter((c) => c.leagueId === id);

/** Default fixture: a Brasileirão derby, since that is where this build lives. */
export const DEFAULT_HOME = 'brazil-serie-a-bahia';
export const DEFAULT_AWAY = 'brazil-serie-a-flamengo';

// --- small helpers ---------------------------------------------------------

const deaccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Three-letter broadcast abbreviation, the way a score bug wants it. */
export function abbrFor(name) {
  const words = deaccent(name).toUpperCase().replace(/[^A-Z0-9 ]/g, '')
    .split(/\s+/).filter((w) => w && !['FC', 'CF', 'SC', 'AC', 'AS', 'SS', 'US', 'CD', 'CA', 'EC', 'SE', 'CR'].includes(w));
  if (!words.length) return deaccent(name).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'CLB';
  if (words.length >= 3) return (words[0][0] + words[1][0] + words[2][0]).slice(0, 3);
  if (words.length === 2) return (words[0][0] + words[1].slice(0, 2)).slice(0, 3);
  return words[0].slice(0, 3);
}

/** Stable 32-bit hash so a player always gets the same hair, kit number, etc. */
export function hashOf(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const rgbOf = (hex) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexOf = (r, g, b) => '#' + [r, g, b]
  .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

const lumaOf = (hex) => {
  const [r, g, b] = rgbOf(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

const hsvOf = (hex) => {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0.001) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max > 0 ? d / max : 0, v: max };
};

/**
 * How far apart two shirts read, 0 (identical) to 1 (unmistakable).
 *
 * Luma and channel distance alone are not enough: Bahia blue and Flamengo red
 * sit at almost the same brightness, so a purely photometric test called that a
 * clash and sent Flamengo out in white. Two saturated colours far apart in hue
 * are the clearest separation there is, so hue separation wins when both
 * shirts actually have a hue.
 */
function clash(a, b) {
  const A = rgbOf(a), B = rgbOf(b);
  const dl = Math.abs(lumaOf(a) - lumaOf(b));
  const dc = (Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2])) / 765;
  const ha = hsvOf(a), hb = hsvOf(b);
  let dh = Math.abs(ha.h - hb.h);
  if (dh > 180) dh = 360 - dh;
  const hueSep = (ha.s > 0.25 && hb.s > 0.25) ? Math.min(1, dh / 90) * 0.5 : 0;
  return Math.max(dl * 0.65 + dc * 0.35, hueSep);
}

const shade = (hex, k) => {
  const [r, g, b] = rgbOf(hex);
  return hexOf(r * k, g * k, b * k);
};

/** A keeper needs to be neither team's colour. Rotate the hue, keep it loud. */
function keeperColour(primary, otherPrimary) {
  const [r, g, b] = rgbOf(primary).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0.001) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = ((h * 60) + 165) % 360;
  const s = 0.72, v = 0.86;
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const seg = Math.floor(h / 60) % 6;
  const table = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][seg];
  let out = hexOf((table[0] + m) * 255, (table[1] + m) * 255, (table[2] + m) * 255);
  // If the rotation landed on the opponents' shirt anyway, go acid green.
  if (clash(out, otherPrimary) < 0.22) out = '#c8f542';
  return out;
}

// --- squad selection -------------------------------------------------------

// Slot order matches FORMATION_433 in players.js: GK, then four defenders
// right-to-left, three midfielders deep-to-advanced, three forwards
// right-to-left. Numbers are the classic ones for those slots.
const XI = [
  { pos: 'GK', n: 1, role: 'GK' },
  { pos: 'RB', n: 2, role: 'DF' },
  { pos: 'CB', n: 4, role: 'DF' },
  { pos: 'CB', n: 5, role: 'DF' },
  { pos: 'LB', n: 3, role: 'DF' },
  { pos: 'CDM', n: 6, role: 'MF' },
  { pos: 'CM', n: 8, role: 'MF' },
  { pos: 'CAM', n: 10, role: 'MF' },
  { pos: 'RW', n: 7, role: 'FW' },
  { pos: 'ST', n: 9, role: 'FW' },
  { pos: 'LW', n: 11, role: 'FW' },
];

// Fallbacks when a club is short in a position (the source always has enough,
// but a hand-edited database should not crash the match).
const FALLBACK = {
  GK: ['GK'], RB: ['RB', 'CB', 'LB'], LB: ['LB', 'CB', 'RB'], CB: ['CB', 'CDM', 'RB', 'LB'],
  CDM: ['CDM', 'CM', 'CB'], CM: ['CM', 'CDM', 'CAM'], CAM: ['CAM', 'CM', 'ST'],
  RW: ['RW', 'LW', 'ST', 'CAM'], LW: ['LW', 'RW', 'ST', 'CAM'], ST: ['ST', 'CAM', 'RW', 'LW'],
};

const HAIR = ['#141013', '#1b1410', '#241a12', '#2f2118', '#3b2a1c', '#4a3220',
  '#5b3a22', '#7a5230', '#a8763e', '#d9b382', '#6b6f76', '#e8c15a'];

const surnameOf = (name) => {
  const parts = name.replace(/\s+(Jr\.?|Filho|Neto|III|II)$/i, '').trim().split(/\s+/);
  return parts[parts.length - 1];
};
const firstOf = (name) => name.trim().split(/\s+/)[0];

/**
 * Best available XI for a club, as FIFAcher squad rows.
 * Each row: { n, name (shirt), role, first, spoken, shout, overall, pace, ... }
 */
export function squadFromClub(clubId) {
  const rows = SQUADS[clubId] || [];
  const pool = rows.map((r) => ({
    name: r[0], pos: r[1], overall: r[2], pace: r[3], shooting: r[4],
    passing: r[5], dribbling: r[6], defending: r[7], physicality: r[8], age: r[9],
    used: false,
  }));
  const take = (pos) => {
    for (const want of (FALLBACK[pos] || [pos])) {
      const cand = pool.filter((p) => !p.used && p.pos === want)
        .sort((a, b) => b.overall - a.overall)[0];
      if (cand) { cand.used = true; return cand; }
    }
    const any = pool.filter((p) => !p.used).sort((a, b) => b.overall - a.overall)[0];
    if (any) { any.used = true; return any; }
    return null;
  };

  const xi = [];
  for (const slot of XI) {
    const p = take(slot.pos);
    if (!p) continue;
    xi.push({ slot, p });
  }

  // Two players with the same surname get an initial, exactly like a real
  // shirt list — "SILVA" twice tells the commentary nothing.
  const counts = new Map();
  for (const { p } of xi) {
    const s = surnameOf(p.name).toUpperCase();
    counts.set(s, (counts.get(s) || 0) + 1);
  }

  return xi.map(({ slot, p }) => {
    const sur = surnameOf(p.name);
    const shirt = counts.get(sur.toUpperCase()) > 1
      ? `${firstOf(p.name)[0].toUpperCase()}. ${sur.toUpperCase()}`
      : sur.toUpperCase();
    const h = hashOf(clubId + '|' + p.name);
    return {
      n: slot.n,
      name: shirt,
      role: slot.role,
      pos: slot.pos,
      first: firstOf(p.name),
      spoken: p.name,
      shout: sur,
      hair: HAIR[h % HAIR.length],
      overall: p.overall,
      pace: p.pace,
      shooting: p.shooting,
      passing: p.passing,
      dribbling: p.dribbling,
      defending: p.defending,
      physicality: p.physicality,
      age: p.age,
      // Pace 40 is a stopper, 95 is a flyer — bounded so a fast database row
      // cannot outrun the ball physics the way the Acher supers deliberately do.
      speedMult: 0.88 + Math.max(0, Math.min(1, (p.pace - 40) / 55)) * 0.26,
      // 0..1 finishing weight; match.js widens the target and drops the save
      // chance with it. No guaranteed goals outside the Acher exhibition.
      finish: Math.max(0, Math.min(1, (p.shooting - 25) / 65)),
    };
  });
}

/** Average of the selected XI — the number a picker card shows. */
export function squadRating(clubId) {
  const s = squadFromClub(clubId);
  if (!s.length) return 0;
  return Math.round(s.reduce((a, p) => a + p.overall, 0) / s.length);
}

// --- team descriptor -------------------------------------------------------

/**
 * A TEAMS-shaped object for a club. `opponentPrimary` lets the away side detect
 * a kit clash and switch to its secondary (or a neutral alternate) before the
 * kits are painted, which is the whole point of having two colours in the data.
 */
export function teamFromClub(clubId, side, opponentPrimary) {
  const c = clubById(clubId);
  if (!c) return null;
  let shirt = c.primary;
  let trim = c.secondary;
  if (opponentPrimary && clash(shirt, opponentPrimary) < 0.24) {
    if (clash(trim, opponentPrimary) >= 0.24) { shirt = c.secondary; trim = c.primary; }
    else { shirt = lumaOf(opponentPrimary) > 0.5 ? '#16181d' : '#f2f4f8'; trim = c.primary; }
  }
  const dark = lumaOf(shirt) < 0.45;
  const shorts = dark ? shade(shirt, 0.72) : (lumaOf(trim) < 0.5 ? trim : '#1a1c22');
  const abbr = abbrFor(c.name);
  return {
    clubId: c.id,
    name: c.name,
    short: c.name.length > 16 ? abbr : c.name,
    abbr,
    primary: shirt,
    secondary: trim,
    shirt,
    shirt2: trim,
    shorts,
    socks: shirt,
    gk: keeperColour(c.primary, opponentPrimary || c.secondary),
    accent: trim,
    crestInitials: abbr,
    founded: 1900 + (hashOf(c.id) % 60),
    country: c.country,
    leagueId: c.leagueId,
    stadium: c.stadium,
  };
}

/**
 * Resolve a fixture into everything main.js needs. Returns null for the Acher
 * exhibition so the caller keeps the hand-authored util.js teams.
 */
export function resolveFixture(homeId, awayId) {
  const homeClub = clubById(homeId);
  const awayClub = clubById(awayId);
  if (!homeClub || !awayClub) return null;
  const home = teamFromClub(homeId, 'home', null);
  const away = teamFromClub(awayId, 'away', home.primary);
  return {
    home, away,
    homeSquad: squadFromClub(homeId),
    awaySquad: squadFromClub(awayId),
    league: leagueById(homeClub.leagueId),
    awayLeague: leagueById(awayClub.leagueId),
    // Brazilian clubs get a Brazilian commentary booth; everyone else keeps
    // the original French one.
    lang: (homeClub.country === 'Brazil' || awayClub.country === 'Brazil') ? 'pt-BR' : 'fr-FR',
  };
}
