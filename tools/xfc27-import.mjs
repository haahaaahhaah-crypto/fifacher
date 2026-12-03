// ---------------------------------------------------------------------------
// Import the XFC 27 "Football World Database" into a FIFAcher data module.
//
//   node tools/xfc27-import.mjs [path-to-FootballWorld] [outFile]
//
// Source: https://github.com/haahaaahhaah-crypto/XFC27- (MIT), the Unity 6
// project's Assets/Data/FootballWorld/{leagues,clubs,players}.json. If the path
// is missing the repo tarball is fetched from codeload and unpacked to a temp
// directory, so this runs from a clean checkout.
//
// The output is a plain ES module — data as code, no fetch at runtime, which is
// the same rule the rest of the project follows. Rows are arrays rather than
// objects: 7500 players with ten keys each would be ~3.5 MB of repeated key
// names, and the legend below is the only place that has to know the order.
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = 'haahaaahhaah-crypto/XFC27-';
const SUB = 'unity_app/Assets/Data/FootballWorld';

function resolveSource(arg) {
  if (arg && existsSync(join(arg, 'clubs.json'))) {
    let rev = 'local';
    try { rev = execFileSync('git', ['-C', arg, 'rev-parse', '--short', 'HEAD']).toString().trim(); }
    catch (e) { /* not a checkout — the caller supplied a bare data dir */ }
    return { dir: arg, rev };
  }
  const tmp = mkdtempSync(join(tmpdir(), 'xfc27-'));
  const tgz = join(tmp, 'src.tar.gz');
  execFileSync('curl', ['-sL', '-o', tgz, `https://codeload.github.com/${REPO}/tar.gz/refs/heads/main`],
    { stdio: 'inherit' });
  execFileSync('tar', ['-xzf', tgz, '-C', tmp], { stdio: 'inherit' });
  const root = execFileSync('bash', ['-c', `ls -d ${tmp}/*/ | head -1`]).toString().trim();
  return { dir: join(root, SUB), rev: 'main' };
}

const { dir, rev } = resolveSource(process.argv[2] || `/tmp/xfc27/${SUB}`);
const out = process.argv[3] || 'src/xfc27.js';
const read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));

const leagues = read('leagues.json').leagues;
const clubs = read('clubs.json').clubs;
const players = read('players.json').players;

// Squad rows keep the source order (already GK → defence → midfield → attack).
const byClub = new Map();
for (const p of players) {
  if (!byClub.has(p.clubId)) byClub.set(p.clubId, []);
  byClub.get(p.clubId).push([
    p.displayName, p.position, p.overall, p.pace, p.shooting,
    p.passing, p.dribbling, p.defending, p.physicality, p.age,
  ]);
}

const j = (v) => JSON.stringify(v);
const lines = [];
lines.push(`// ---------------------------------------------------------------------------
// XFC 27 — Football World Database, imported verbatim.
//
// Source: https://github.com/${REPO} (MIT, (c) 2026 Wilberforcedev),
// ${SUB} @ ${rev}.
// Regenerate with: node tools/xfc27-import.mjs
//
// Club names are the real-world ones the source database uses; every PLAYER is
// fictional (the source flags them isFictional: true) and every crest in
// FIFAcher is drawn in code from the club's two colours — no badge, logo or
// likeness is reproduced.
//
// ${leagues.length} leagues · ${clubs.length} clubs · ${players.length} players.
//
// Row legends (arrays, not objects — 7500 rows of repeated keys is megabytes):
//   LEAGUES[i] = [id, name, country]
//   CLUBS[i]   = [id, name, leagueId, country, stadium, primaryHex, secondaryHex]
//   SQUADS[id] = [[name, position, overall, pace, shooting, passing, dribbling,
//                  defending, physicality, age], ...]
// ---------------------------------------------------------------------------

export const SOURCE = {
  repo: '${REPO}',
  license: 'MIT',
  rev: '${rev}',
  leagues: ${leagues.length},
  clubs: ${clubs.length},
  players: ${players.length},
};

export const LEAGUES = [`);
for (const l of leagues) lines.push(`  ${j([l.id, l.displayName, l.country])},`);
lines.push(`];

export const CLUBS = [`);
for (const c of clubs) {
  lines.push(`  ${j([c.id, c.displayName, c.leagueId, c.country, c.stadiumName,
    c.primaryColorHex, c.secondaryColorHex])},`);
}
lines.push(`];

export const SQUADS = {`);
for (const c of clubs) {
  const rows = byClub.get(c.id) || [];
  lines.push(`  ${j(c.id)}: [`);
  for (const r of rows) lines.push(`    ${j(r)},`);
  lines.push(`  ],`);
}
lines.push(`};
`);

writeFileSync(out, lines.join('\n'));
const kb = (readFileSync(out).length / 1024).toFixed(0);
console.log(`wrote ${out} — ${kb} KB, ${clubs.length} clubs, ${players.length} players`);
