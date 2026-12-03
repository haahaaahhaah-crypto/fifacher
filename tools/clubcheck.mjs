// ---------------------------------------------------------------------------
// XFC 27 import sanity check — pure data, no browser.
//
//   node tools/clubcheck.mjs
//
// Every club must produce a legal XI: eleven players, one per formation slot,
// unique shirt numbers, a role the formation understands, sane attributes and a
// kit that is a real colour. Then every club is paired against a same-league
// neighbour to confirm the clash logic never leaves two identical shirts on the
// pitch. 300 clubs is far too many to eyeball one screenshot at a time.
// ---------------------------------------------------------------------------

import {
  allClubs, allLeagues, clubsInLeague, squadFromClub, teamFromClub, resolveFixture,
  abbrFor, SOURCE, DEFAULT_HOME, DEFAULT_AWAY,
} from '../src/club.js';

let failures = 0;
const fail = (msg) => { console.log('FAIL  ' + msg); failures++; };
const HEX = /^#[0-9a-f]{6}$/i;
const ROLES = ['GK', 'DF', 'MF', 'FW'];

const clubs = allClubs();
const leagues = allLeagues();
console.log(`XFC 27: ${leagues.length} leagues, ${clubs.length} clubs, ${SOURCE.players} players`);

if (clubs.length !== SOURCE.clubs) fail('club count does not match the source header');

const roleCounts = { GK: 1, DF: 4, MF: 3, FW: 3 };
let minOvr = 99, maxOvr = 0, minSpeed = 99, maxSpeed = 0;

for (const c of clubs) {
  const xi = squadFromClub(c.id);
  if (xi.length !== 11) { fail(`${c.name}: XI has ${xi.length} players`); continue; }
  const nums = new Set(xi.map((p) => p.n));
  if (nums.size !== 11) fail(`${c.name}: duplicate shirt numbers`);
  const counts = {};
  for (const p of xi) {
    if (!ROLES.includes(p.role)) fail(`${c.name}: unknown role ${p.role}`);
    counts[p.role] = (counts[p.role] || 0) + 1;
    if (!p.name || !p.spoken || !p.first) fail(`${c.name}: missing name fields`);
    if (!HEX.test(p.hair)) fail(`${c.name}: bad hair colour ${p.hair}`);
    if (!(p.speedMult > 0.8 && p.speedMult < 1.2)) fail(`${c.name}/${p.name}: speedMult ${p.speedMult}`);
    if (!(p.finish >= 0 && p.finish <= 1)) fail(`${c.name}/${p.name}: finish ${p.finish}`);
    if (!(p.overall >= 40 && p.overall <= 99)) fail(`${c.name}/${p.name}: overall ${p.overall}`);
    minOvr = Math.min(minOvr, p.overall); maxOvr = Math.max(maxOvr, p.overall);
    minSpeed = Math.min(minSpeed, p.speedMult); maxSpeed = Math.max(maxSpeed, p.speedMult);
  }
  for (const r of ROLES) {
    if (counts[r] !== roleCounts[r]) fail(`${c.name}: ${counts[r] || 0} ${r}, expected ${roleCounts[r]}`);
  }
  if (xi[0].pos !== 'GK') fail(`${c.name}: slot 0 is ${xi[0].pos}, must be GK`);

  const t = teamFromClub(c.id, 'home', null);
  for (const k of ['shirt', 'shirt2', 'shorts', 'socks', 'gk', 'primary', 'secondary']) {
    if (!HEX.test(t[k])) fail(`${c.name}: kit.${k} = ${t[k]}`);
  }
  if (!/^[A-Z0-9]{3}$/.test(t.abbr)) fail(`${c.name}: abbr "${t.abbr}"`);
}

// Same-league pairings: the most likely place to find two identical kits.
let swaps = 0, pairs = 0;
for (const l of leagues) {
  const cs = clubsInLeague(l.id);
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length];
    const f = resolveFixture(a.id, b.id);
    pairs++;
    if (!f) { fail(`fixture ${a.id} x ${b.id} did not resolve`); continue; }
    if (f.home.shirt.toLowerCase() === f.away.shirt.toLowerCase()) {
      fail(`identical shirts: ${a.name} x ${b.name} (${f.home.shirt})`);
    }
    if (f.away.shirt.toLowerCase() !== f.away.primary.toLowerCase()) swaps++;
    const wantLang = (a.country === 'Brazil' || b.country === 'Brazil') ? 'pt-BR' : 'fr-FR';
    if (f.lang !== wantLang) fail(`${a.name} x ${b.name}: lang ${f.lang}, expected ${wantLang}`);
  }
}

const def = resolveFixture(DEFAULT_HOME, DEFAULT_AWAY);
console.log(`default fixture: ${def.home.name} (${def.home.shirt}) x ${def.away.name} (${def.away.shirt}) — ${def.lang}`);
console.log(`XI overalls ${minOvr}..${maxOvr}, speed multipliers ${minSpeed.toFixed(2)}..${maxSpeed.toFixed(2)}`);
console.log(`${pairs} same-league pairings checked, ${swaps} away kits switched to the alternate`);
console.log(`abbr samples: ${['Flamengo', 'São Paulo', 'Atlético Mineiro', 'Manchester United', 'Bahia']
  .map((n) => `${n}→${abbrFor(n)}`).join(', ')}`);

console.log(failures ? `\n${failures} FAILED` : '\nall club checks passed');
process.exit(failures ? 1 : 0);
