// ---------------------------------------------------------------------------
// Team picker — the XFC 27 Football World Database, 300 clubs, on screen.
//
// A modal over the running match: the game keeps playing behind it as an
// attract mode, which is also the honest way to show what a kit looks like
// before committing to it. Choosing a fixture reloads with ?home=&away= rather
// than tearing 23 skinned meshes down live — a rebuild is a second of loading,
// a half-torn-down scene is a bug that only shows up in the second match.
//
// Crests are drawn here as inline SVG from the club's two colours, the same
// rule as everywhere else in the project: no badge, no image, no fetch.
// ---------------------------------------------------------------------------

import {
  allLeagues, allClubs, clubById, clubsInLeague, squadRating, squadFromClub,
  teamFromClub, abbrFor, ACHER_ID, SOURCE, DEFAULT_HOME, DEFAULT_AWAY,
} from './club.js';

const CSS = `
.tp-wrap{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;
  padding:20px;background:radial-gradient(120% 120% at 50% 0%,rgba(6,9,15,.82),rgba(3,5,9,.95));
  backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);color:#e9eef7;
  font:400 14px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Inter,system-ui,sans-serif;
  pointer-events:auto;overscroll-behavior:contain}
.tp-wrap.on{display:flex}
.tp-panel{width:min(1080px,96vw);max-height:94vh;display:flex;flex-direction:column;
  background:linear-gradient(180deg,rgba(17,21,30,.97),rgba(11,14,21,.98));
  border:1px solid rgba(255,255,255,.13);border-radius:14px;overflow:hidden;
  box-shadow:0 24px 80px rgba(0,0,0,.6)}
.tp-head{display:flex;align-items:center;gap:14px;padding:16px 20px;
  border-bottom:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03)}
.tp-title{font-weight:800;font-size:17px;letter-spacing:.02em}
.tp-sub{font-size:11.5px;opacity:.55;letter-spacing:.04em;text-transform:uppercase}
.tp-x{margin-left:auto;background:none;border:1px solid rgba(255,255,255,.16);color:#e9eef7;
  border-radius:8px;width:32px;height:32px;font-size:16px;cursor:pointer;line-height:1}
.tp-x:hover{background:rgba(255,255,255,.09)}
.tp-slots{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;padding:16px 20px}
.tp-slot{display:flex;gap:12px;align-items:center;padding:12px;border-radius:11px;cursor:pointer;
  border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.035);transition:border-color .15s,background .15s}
.tp-slot.active{border-color:#ffd76a;background:rgba(255,215,106,.09)}
.tp-slot .nm{font-weight:700;font-size:15px;line-height:1.2}
.tp-slot .mt{font-size:11.5px;opacity:.6;margin-top:3px}
.tp-slot .tag{font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.5;margin-bottom:4px}
.tp-vs{font-weight:800;opacity:.35;font-size:13px;letter-spacing:.1em}
.tp-ovr{margin-left:auto;text-align:center;padding-left:10px}
.tp-ovr b{display:block;font-size:20px;font-weight:800;line-height:1}
.tp-ovr span{font-size:9.5px;letter-spacing:.1em;opacity:.5}
.tp-tools{display:flex;gap:10px;padding:0 20px 12px;flex-wrap:wrap;align-items:center}
.tp-tools select,.tp-tools input{background:rgba(255,255,255,.06);color:#e9eef7;
  border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;font-size:13px;outline:none}
.tp-tools input{flex:1;min-width:160px}
.tp-tools select{max-width:290px}
.tp-tools input:focus,.tp-tools select:focus{border-color:#ffd76a}
.tp-list{flex:1 1 auto;overflow-y:auto;padding:4px 20px 14px;display:grid;gap:8px;
  grid-template-columns:repeat(auto-fill,minmax(210px,1fr));min-height:120px}
.tp-club{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:9px;cursor:pointer;
  border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.025);text-align:left;color:inherit;
  font:inherit;transition:background .12s,border-color .12s}
.tp-club:hover{background:rgba(255,255,255,.08)}
.tp-club.sel{border-color:#ffd76a;background:rgba(255,215,106,.1)}
.tp-club .cn{font-size:13px;font-weight:600;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-club .cl{font-size:10.5px;opacity:.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-club .ov{margin-left:auto;font-size:12px;font-weight:700;opacity:.75}
.tp-foot{display:flex;gap:10px;align-items:center;padding:14px 20px;flex-wrap:wrap;
  border-top:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03)}
.tp-btn{border-radius:9px;padding:10px 16px;font:700 13px/1 inherit;cursor:pointer;
  border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#e9eef7}
.tp-btn:hover{background:rgba(255,255,255,.13)}
.tp-btn.go{background:linear-gradient(180deg,#ffd76a,#e8b73f);color:#1a1405;border-color:#ffd76a}
.tp-btn.go:hover{filter:brightness(1.07)}
.tp-note{font-size:11px;opacity:.5;margin-left:auto;max-width:420px;text-align:right}
.tp-xi{font-size:11.5px;opacity:.62;padding:0 20px 12px;line-height:1.6}
.tp-xi b{opacity:.9;font-weight:700}
@media (max-width:720px){
  .tp-slots{grid-template-columns:1fr;gap:8px}
  .tp-vs{display:none}
  .tp-note{display:none}
  .tp-list{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}
}`;

/** Original procedural crest: a two-colour shield with the club's initials. */
function crestSVG(primary, secondary, initials, size = 34) {
  const light = (hex) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.55 ? '#14161c' : '#f4f7fc';
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 44" aria-hidden="true" style="flex:0 0 auto">
    <path d="M2 2h36v24c0 9-9 14-18 16C11 40 2 35 2 26Z" fill="${primary}" stroke="${secondary}" stroke-width="2.5"/>
    <path d="M2 15h36v6H2Z" fill="${secondary}" opacity=".85"/>
    <text x="20" y="13" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11"
      font-weight="800" fill="${light(primary)}">${initials}</text>
  </svg>`;
}

/** The small HUD button that opens the picker (keyboard: T). */
export function createPickerButton(picker) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'TIMES';
  btn.title = 'Escolher os times (T)';
  btn.style.cssText = [
    'position:absolute', 'top:26px', 'right:170px', 'pointer-events:auto',
    'padding:6px 11px', 'border-radius:7px', 'cursor:pointer',
    'border:1px solid rgba(255,255,255,.14)', 'background:rgba(10,13,20,.62)',
    'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
    'color:#ffd76a', 'font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace',
    'letter-spacing:.1em', 'opacity:.8',
  ].join(';');
  btn.addEventListener('click', () => picker.open());
  btn.addEventListener('pointerenter', () => { btn.style.opacity = '1'; });
  btn.addEventListener('pointerleave', () => { btn.style.opacity = '.8'; });
  (document.getElementById('hud') || document.body).appendChild(btn);
  return btn;
}

export function createTeamPicker({ homeId, awayId, seed, extraParams }) {
  if (typeof document === 'undefined') return { open() {}, close() {}, toggle() {} };

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.className = 'tp-wrap';
  wrap.innerHTML = `
    <div class="tp-panel" role="dialog" aria-modal="true" aria-label="Escolher times">
      <div class="tp-head">
        <div>
          <div class="tp-title">Escalação</div>
          <div class="tp-sub">XFC 27 · Football World Database</div>
        </div>
        <button class="tp-x" type="button" title="Fechar (Esc)">×</button>
      </div>
      <div class="tp-slots">
        <div class="tp-slot active" data-slot="home"></div>
        <div class="tp-vs">VS</div>
        <div class="tp-slot" data-slot="away"></div>
      </div>
      <div class="tp-xi" id="tp-xi"></div>
      <div class="tp-tools">
        <select id="tp-league" aria-label="Liga"></select>
        <input id="tp-search" type="search" placeholder="Buscar clube…" aria-label="Buscar clube" />
      </div>
      <div class="tp-list" id="tp-list"></div>
      <div class="tp-foot">
        <button class="tp-btn go" id="tp-go" type="button">Iniciar partida</button>
        <button class="tp-btn" id="tp-rand" type="button">Sortear</button>
        <button class="tp-btn" id="tp-acher" type="button">Família Acher</button>
        <div class="tp-note">${SOURCE.clubs} clubes · ${SOURCE.leagues} ligas · ${SOURCE.players} jogadores fictícios.<br>
          Escudos desenhados em código a partir das cores de cada clube.</div>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const el = (id) => wrap.querySelector(id);
  const listEl = el('#tp-list');
  const leagueEl = el('#tp-league');
  const searchEl = el('#tp-search');
  const xiEl = el('#tp-xi');
  const slots = { home: el('[data-slot="home"]'), away: el('[data-slot="away"]') };

  let sel = { home: homeId || DEFAULT_HOME, away: awayId || DEFAULT_AWAY };
  let active = 'home';
  let isOpen = false;

  // League dropdown: "Todas" plus every league, Brazilian one first — this
  // build ships with a Brasileirão fixture as its default.
  const leagues = allLeagues().slice().sort((a, b) => {
    if (a.country === 'Brazil') return -1;
    if (b.country === 'Brazil') return 1;
    return a.name.localeCompare(b.name);
  });
  leagueEl.innerHTML = `<option value="">Todas as ligas (${SOURCE.clubs})</option>` +
    leagues.map((l) => `<option value="${l.id}">${l.name} — ${l.country}</option>`).join('');
  // Open on the league the current home club plays in, so the first thing on
  // screen is a list of clubs that actually make sense as an opponent.
  {
    const hc = clubById(sel.home);
    if (hc) leagueEl.value = hc.leagueId;
  }

  const nameOf = (id) => (id === ACHER_ID ? 'Família Acher' : (clubById(id) || {}).name || '—');

  function slotMarkup(side) {
    const id = sel[side];
    const tag = (side === 'home' ? 'Casa' : 'Visitante') + (active === side ? ' · escolhendo' : '');
    if (id === ACHER_ID) {
      return `${crestSVG('#f4f6f8', '#15171a', 'ACH')}
        <div><div class="tag">${tag}</div><div class="nm">Família Acher</div>
        <div class="mt">Exibição · Ligue Fable · 2 super stars</div></div>
        <div class="tp-ovr"><b>★</b><span>OVR</span></div>`;
    }
    const c = clubById(id);
    if (!c) return `<div><div class="tag">${tag}</div><div class="nm">—</div></div>`;
    const t = teamFromClub(id, side, side === 'away' ? (teamFromClub(sel.home, 'home') || {}).primary : null);
    const lg = leagues.find((l) => l.id === c.leagueId);
    return `${crestSVG(t.primary, t.secondary, t.abbr)}
      <div style="min-width:0"><div class="tag">${tag}</div><div class="nm">${c.name}</div>
      <div class="mt">${lg ? lg.name : c.country}</div></div>
      <div class="tp-ovr"><b>${squadRating(id)}</b><span>OVR</span></div>`;
  }

  function paintSlots() {
    for (const side of ['home', 'away']) {
      slots[side].innerHTML = slotMarkup(side);
      slots[side].classList.toggle('active', active === side);
    }
    const id = sel[active];
    if (id === ACHER_ID) {
      xiEl.innerHTML = '<b>XI:</b> Francette · Anaé, Alain, Augustine, Roxane · Adrien, Élise, Chloé · Gabriel ★, Mathieu ★, Léa';
      return;
    }
    const xi = squadFromClub(id);
    xiEl.innerHTML = `<b>XI do ${nameOf(id)}:</b> ` +
      xi.map((p) => `${p.name} <span style="opacity:.55">${p.pos} ${p.overall}</span>`).join(' · ');
  }

  function paintList() {
    const q = searchEl.value.trim().toLowerCase();
    const lg = leagueEl.value;
    let clubs = lg ? clubsInLeague(lg) : allClubs();
    if (q) clubs = clubs.filter((c) => c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q));
    const rows = clubs.slice(0, 400).map((c) => {
      const selCls = (sel.home === c.id || sel.away === c.id) ? ' sel' : '';
      const lgName = (leagues.find((l) => l.id === c.leagueId) || {}).name || c.country;
      return `<button class="tp-club${selCls}" type="button" data-id="${c.id}">
        ${crestSVG(c.primary, c.secondary, abbrFor(c.name), 26)}
        <span style="min-width:0"><span class="cn">${c.name}</span><br><span class="cl">${lgName}</span></span>
        <span class="ov">${squadRating(c.id)}</span></button>`;
    });
    listEl.innerHTML = rows.join('') ||
      '<div style="opacity:.5;padding:14px">Nenhum clube encontrado.</div>';
  }

  function choose(id) {
    if (sel[active] === id) { active = active === 'home' ? 'away' : 'home'; }
    else {
      sel[active] = id;
      // Picking the same club on both sides is not a fixture.
      const other = active === 'home' ? 'away' : 'home';
      if (sel[other] === id) {
        const pool = allClubs().filter((c) => c.id !== id);
        sel[other] = pool[Math.floor(Math.random() * pool.length)].id;
      }
      active = other;
    }
    paintSlots(); paintList();
  }

  function start() {
    const p = new URLSearchParams(extraParams || '');
    p.set('home', sel.home);
    p.set('away', sel.away);
    if (seed !== undefined && seed !== null) p.set('seed', String(seed));
    p.delete('t'); p.delete('live');
    const go = el('#tp-go');
    go.textContent = 'Aquecendo o gramado…';
    go.disabled = true;
    // Let the button repaint before the reload kicks off.
    setTimeout(() => { location.href = location.pathname + '?' + p.toString(); }, 60);
  }

  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.tp-club');
    if (btn) choose(btn.dataset.id);
  });
  for (const side of ['home', 'away']) {
    slots[side].addEventListener('click', () => { active = side; paintSlots(); });
  }
  leagueEl.addEventListener('change', paintList);
  searchEl.addEventListener('input', paintList);
  el('#tp-go').addEventListener('click', start);
  el('#tp-acher').addEventListener('click', () => {
    sel = { home: ACHER_ID, away: ACHER_ID };
    active = 'home'; paintSlots(); paintList();
  });
  el('#tp-rand').addEventListener('click', () => {
    const lg = leagueEl.value;
    const pool = lg ? clubsInLeague(lg) : allClubs();
    const a = pool[Math.floor(Math.random() * pool.length)];
    let b = pool[Math.floor(Math.random() * pool.length)];
    let guard = 0;
    while (b.id === a.id && guard++ < 20) b = pool[Math.floor(Math.random() * pool.length)];
    sel = { home: a.id, away: b.id };
    active = 'home'; paintSlots(); paintList();
  });
  el('.tp-x').addEventListener('click', () => close());
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) close(); });
  wrap.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { start(); }
  });

  function open() {
    isOpen = true;
    wrap.classList.add('on');
    document.body.classList.add('modal-open');
    paintSlots(); paintList();
    setTimeout(() => searchEl.focus(), 30);
  }
  function close() {
    isOpen = false;
    wrap.classList.remove('on');
    document.body.classList.remove('modal-open');
  }

  window.addEventListener('keydown', (e) => {
    if (isOpen) return;                       // the modal handles its own keys
    if (e.key === 't' || e.key === 'T') open();
  });

  paintSlots();
  paintList();

  return { open, close, toggle: () => (isOpen ? close() : open()), get isOpen() { return isOpen; } };
}
