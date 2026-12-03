// ---------------------------------------------------------------------------
// The XFC hub — main menu and settings, in XFC 27's visual language.
//
// Ported from XFC 27's club hub: deep navy shell, cyan for anything active,
// gold reserved for the one action that matters, heavy uppercase headings with
// wide tracking on the small labels, and the stadium kept visible behind the
// panel instead of a flat page. Here the stadium is not a photograph — it is
// the live 3D scene, blurred and dimmed, with the match frozen at the kickoff.
//
// Two surfaces, one module:
//   the hub      — opened on load and by Escape / the ☰ button. Freezes play.
//   settings     — opened from the hub or the gear during a match. Also freezes
//                  play, which makes it the pause screen the game never had.
//
// Everything the settings panel touches goes through src/settings.js, so the
// choice survives a reload and the URL can still override it for a capture.
// ---------------------------------------------------------------------------

import { brandSVG, crestSVG } from './crest.js';

const ICON = {
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  shield: '<path d="M12 3l7 2.4v6.1c0 4.6-3 7.6-7 9.5-4-1.9-7-4.9-7-9.5V5.4z" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  sliders: '<path d="M4 8h10M18 8h2M4 16h4M12 16h8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="16" cy="8" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="16" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  camera: '<path d="M3 8.5h4l1.6-2h6.8L17 8.5h4v10H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  gear: '<path d="M12 9.2A2.8 2.8 0 1 0 12 14.8 2.8 2.8 0 0 0 12 9.2z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5l1.1 2.1 2.3-.5 1 2.1 2.2.8-.5 2.3 1.4 1.9-1.4 1.9.5 2.3-2.2.8-1 2.1-2.3-.5L12 20.5l-1.1-2.1-2.3.5-1-2.1-2.2-.8.5-2.3L4.5 12l1.4-1.9-.5-2.3 2.2-.8 1-2.1 2.3.5z" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  arrow: '<path d="M5 12h13M12.5 6.5L19 12l-6.5 5.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
};

const svg = (d, size = 18) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${d}</svg>`;

const CSS = `
.xf{--bg:#050b14;--surface:#0b1420;--surface2:#101d2b;--line:#1b3042;--cyan:#10c8e5;
  --gold:#efc75c;--muted:#91a1b2;--white:#f5f7fa;--shadow:0 18px 50px #0009;
  position:fixed;inset:0;z-index:50;display:none;color:var(--white);
  font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  pointer-events:auto;overscroll-behavior:contain;-webkit-font-smoothing:antialiased}
.xf.on{display:block}
.xf-shell{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  background:radial-gradient(ellipse at 52% -25%,#18355077 0,transparent 52%),
    linear-gradient(180deg,#050b14d9 0%,#050b14a8 42%,#050b14e8 100%);
  -webkit-backdrop-filter:blur(7px) saturate(1.2);backdrop-filter:blur(7px) saturate(1.2)}
.xf button{font:inherit;color:inherit;cursor:pointer}
.xf button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}

/* ---- top bar ---- */
.xf-top{display:flex;align-items:center;gap:14px;padding:12px clamp(14px,3vw,34px);
  border-bottom:1px solid #152537;background:#070e18cc}
.xf-brand{display:flex;align-items:center;gap:11px}
.xf-brand b{font-size:19px;font-style:italic;font-weight:900;letter-spacing:.06em;line-height:1}
.xf-brand small{display:block;color:var(--muted);font-size:8.5px;letter-spacing:.19em;margin-top:4px}
.xf-top .sp{flex:1}
.xf-season{color:#b8c4d1;font-size:10px;letter-spacing:.12em;text-transform:uppercase}
.xf-icon{width:38px;height:38px;border:1px solid var(--line);background:#172535;border-radius:50%;
  display:grid;place-items:center;color:var(--gold);transition:.16s}
.xf-icon:hover{border-color:var(--cyan);color:var(--cyan);box-shadow:0 0 15px #10c8e555}

/* ---- content ---- */
.xf-main{min-height:0;overflow-y:auto;padding:clamp(12px,2.2vh,24px) clamp(14px,3vw,34px);
  display:grid;grid-template-columns:minmax(0,1.5fr) minmax(270px,.85fr);gap:16px;align-items:start}
.xf-hero{position:relative;overflow:hidden;border:1px solid #284252;border-radius:18px;
  background:linear-gradient(110deg,#09131fE8 5%,#0c1f2cCC 58%,#14384c99);box-shadow:var(--shadow);
  padding:clamp(16px,3vh,30px) clamp(18px,2.4vw,32px)}
.xf-hero:before{content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(ellipse at 78% 40%,#24c2db2e,transparent 42%)}
.xf-hero>*{position:relative}
.xf-hero .xf-art{position:absolute;right:-2%;bottom:-14%;width:46%;max-width:290px;
  opacity:.16;filter:drop-shadow(0 10px 40px #16c9e755);pointer-events:none;z-index:0}
.xf-hero .xf-art svg{width:100%;height:auto}
.xf-eyebrow{display:flex;align-items:center;gap:10px;color:var(--gold);font-size:9.5px;
  font-weight:900;letter-spacing:.21em;text-transform:uppercase}
.xf-eyebrow i{width:6px;height:6px;border-radius:50%;background:var(--gold);flex:none}
.xf-eyebrow span{color:#8fa4b8;font-weight:800}
.xf-hero h1{font-size:clamp(34px,6.4vh,64px);line-height:.86;letter-spacing:-.045em;
  margin:clamp(10px,2vh,22px) 0 12px;font-weight:900;text-transform:uppercase}
.xf-hero h1 em{display:block;font-style:normal;color:var(--gold)}
.xf-hero p{color:#b8c7d5;font-size:12.5px;line-height:1.55;max-width:330px}
.xf-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:clamp(12px,2.2vh,22px)}
.xf-btn{display:inline-flex;align-items:center;gap:9px;border:1px solid #315065;
  background:linear-gradient(180deg,#172939,#101d29);border-radius:9px;padding:12px 17px;
  font-size:10.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;transition:.16s}
.xf-btn:hover{border-color:var(--cyan);transform:translateY(-1px)}
.xf-btn.gold{background:linear-gradient(180deg,#f1d77d,#b48a31);border-color:#f7df93;color:#10131a;
  box-shadow:0 7px 20px #b48a3144}
.xf-btn.gold:hover{filter:brightness(1.06);border-color:#fff0b8}
.xf-hero-foot{display:flex;align-items:center;gap:10px;margin-top:clamp(12px,2vh,20px);
  padding-top:12px;border-top:1px solid #ffffff14;color:#8fa4b8;font-size:9.5px;
  letter-spacing:.14em;text-transform:uppercase;font-weight:800}

/* ---- side stack ---- */
.xf-side{display:grid;gap:14px;min-width:0}
.xf-card{border:1px solid var(--line);background:linear-gradient(140deg,#111e2a,#0a121c);
  border-radius:15px;box-shadow:0 12px 30px #0006;padding:16px}
.xf-card h3{margin:0 0 12px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#a9bac9}
.xf-fixture{display:flex;align-items:center;justify-content:space-between;gap:8px}
.xf-team{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;flex:1}
.xf-team b{font-size:11px;font-weight:800;text-align:center;line-height:1.25;
  overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.xf-team small{color:var(--gold);font-size:9px;font-weight:900;letter-spacing:.1em}
.xf-vs{color:var(--gold);font-size:12px;font-weight:900;letter-spacing:.06em;flex:none}
.xf-meta{margin-top:12px;text-align:center;color:var(--muted);font-size:9px;letter-spacing:.1em;
  text-transform:uppercase}
.xf-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.xf-mode{text-align:left;min-height:78px;border:1px solid var(--line);border-radius:12px;padding:12px;
  background:linear-gradient(140deg,#111f2c,#0a131e);transition:.18s;display:flex;flex-direction:column;gap:5px}
.xf-mode:hover{border-color:#1fbfd9;transform:translateY(-2px);background:#102332}
.xf-mode i{color:var(--cyan);display:block;line-height:0}
.xf-mode b{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase}
.xf-mode small{color:var(--muted);font-size:9px;line-height:1.35}

/* ---- bottom rail ---- */
.xf-rail{display:flex;align-items:center;gap:6px;padding:9px clamp(14px,3vw,34px);
  border-top:1px solid #152537;background:#070e18e6}
.xf-nav{display:flex;align-items:center;gap:8px;padding:10px 15px;border-radius:20px;border:0;background:transparent;
  color:#9eacba;font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;transition:.16s}
.xf-nav:hover{background:#102333;color:#fff}
.xf-nav.on{color:#04121a;background:linear-gradient(100deg,#16d5ec,#07aeca);box-shadow:0 8px 24px #08b8d444}
.xf-rail .sp{flex:1}
.xf-hint{color:#6d7f92;font-size:9px;letter-spacing:.1em;text-transform:uppercase}

/* ---- settings ---- */
.xf-set{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:16px;
  background:#04080fd9;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.xf-set.on{display:flex}
.xf-set-panel{width:min(560px,96vw);max-height:92vh;overflow-y:auto;border:1px solid #284252;
  border-radius:16px;background:linear-gradient(160deg,#111e2a,#080f18);box-shadow:var(--shadow)}
.xf-set-head{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--line)}
.xf-set-head h2{margin:0;font-size:13px;letter-spacing:.18em;text-transform:uppercase}
.xf-set-head .sp{flex:1}
.xf-live{color:var(--cyan);font-size:9.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase}
.xf-rows{padding:6px 18px 14px}
.xf-row{display:flex;align-items:center;gap:14px;padding:13px 0;border-bottom:1px solid #ffffff0d}
.xf-row:last-child{border-bottom:0}
.xf-row .tx{flex:1;min-width:0}
.xf-row .tx b{display:block;font-size:12px;font-weight:800;letter-spacing:.02em}
.xf-row .tx small{display:block;color:var(--muted);font-size:10px;line-height:1.45;margin-top:4px}
.xf-sw{flex:none;width:50px;height:28px;border-radius:16px;border:1px solid var(--line);
  background:#0a111a;position:relative;transition:.18s}
.xf-sw:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;
  background:#6d7f92;transition:.18s}
.xf-sw.on{background:#062a33;border-color:var(--cyan);box-shadow:0 0 12px #10c8e544}
.xf-sw.on:after{left:25px;background:var(--cyan)}
.xf-seg{display:flex;flex-wrap:wrap;gap:5px}
.xf-seg button{border:1px solid var(--line);background:#0a111a;color:#9eacba;border-radius:8px;
  padding:8px 10px;font-size:9.5px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;transition:.15s}
.xf-seg button:hover{border-color:#2b5a72;color:#fff}
.xf-seg button.on{background:linear-gradient(100deg,#16d5ec,#07aeca);border-color:#38e6fa;color:#04121a}
.xf-set-foot{display:flex;gap:9px;align-items:center;padding:14px 18px;border-top:1px solid var(--line);
  background:#ffffff06}
.xf-set-foot .sp{flex:1}
.xf-note{padding:0 18px 14px;color:#6d7f92;font-size:9.5px;line-height:1.5}

/* ---- floating buttons during play ---- */
.xf-fab{position:absolute;top:64px;pointer-events:auto;width:34px;height:30px;display:grid;
  place-items:center;border-radius:8px;border:1px solid rgba(255,255,255,.14);
  background:rgba(10,13,20,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
  color:#efc75c;opacity:.82;transition:.15s;cursor:pointer}
.xf-fab:hover{opacity:1;border-color:#10c8e5;color:#10c8e5}

/* ---- short landscape phones: the hub has ~300px to live in ---- */
@media (max-height:560px){
  .xf-top{padding:8px 14px}
  .xf-brand b{font-size:16px}.xf-brand small{display:none}
  .xf-icon{width:32px;height:32px}
  .xf-main{padding:10px 14px;gap:12px;grid-template-columns:minmax(0,1.35fr) minmax(240px,.9fr)}
  .xf-hero{padding:14px 16px;border-radius:14px}
  .xf-hero h1{font-size:clamp(26px,7.6vh,40px);margin:8px 0 8px}
  .xf-hero p{display:none}
  .xf-hero-foot{display:none}
  .xf-actions{margin-top:12px}
  .xf-btn{padding:10px 14px}
  .xf-card{padding:12px;border-radius:12px}
  .xf-card h3{margin-bottom:8px}
  .xf-modes{grid-template-columns:repeat(4,1fr);gap:6px}
  .xf-mode{min-height:52px;padding:8px 6px;gap:4px}
  .xf-mode b{font-size:8.5px;letter-spacing:.03em}
  .xf-mode small{display:none}
  .xf-team svg{width:38px;height:auto}
  .xf-team b{font-size:10px}
  .xf-rail{padding:6px 14px}
  .xf-nav{padding:8px 12px}
  .xf-hint{display:none}
}
@media (max-width:760px){
  .xf-main{grid-template-columns:1fr;gap:12px}
  .xf-hero h1{font-size:clamp(24px,6vh,34px)}
  .xf-modes{grid-template-columns:1fr 1fr}
}
`;

const esc = (s) => String(s == null ? '' : s)
  .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const QUALITY_LABEL = { auto: 'Auto', low: 'Leve', medium: 'Médio', high: 'Alto', ultra: 'Ultra' };

export function createMenu({
  settings, perf, picker, rig, audio, commentary, fixture, venue, capture = false,
}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.className = 'xf';
  root.innerHTML = `
  <div class="xf-shell">
    <div class="xf-top">
      <div class="xf-brand">${brandSVG(38)}
        <div><b>XFC</b><small>FUTEBOL, REIMAGINADO</small></div>
      </div>
      <div class="sp"></div>
      <div class="xf-season">${esc(venue && venue.name ? venue.name : 'Armor Park')}</div>
      <button class="xf-icon" data-act="settings" title="Ajustes" aria-label="Ajustes">${svg(ICON.gear)}</button>
    </div>

    <div class="xf-main">
      <div class="xf-hero">
        <div class="xf-art">${brandSVG(280)}</div>
        <div class="xf-eyebrow"><i></i>PARTIDA AMISTOSA <span>· ${esc(venue && venue.short ? venue.short : 'ARMOR PARK')}</span></div>
        <h1>FAÇA O<em>MOMENTO.</em></h1>
        <p>Um estádio. Uma partida. Os 300 clubes do XFC 27 no seu controle — sem download, sem espera.</p>
        <div class="xf-actions">
          <button class="xf-btn gold" data-act="play">${svg(ICON.play, 16)} Jogar ${svg(ICON.arrow, 15)}</button>
          <button class="xf-btn" data-act="teams">Trocar times</button>
        </div>
        <div class="xf-hero-foot">${brandSVG(16)} XFC 27 <span style="opacity:.5">·</span> 300 CLUBES <span style="opacity:.5">·</span> 25 LIGAS</div>
      </div>

      <div class="xf-side">
        <div class="xf-card">
          <h3>Próximo jogo</h3>
          <div class="xf-fixture" data-fixture></div>
          <div class="xf-meta" data-meta></div>
        </div>
        <div class="xf-modes">
          <button class="xf-mode" data-act="play"><i>${svg(ICON.play)}</i><b>Partida</b><small>Bola rolando agora</small></button>
          <button class="xf-mode" data-act="teams"><i>${svg(ICON.shield)}</i><b>Times</b><small>300 clubes, 25 ligas</small></button>
          <button class="xf-mode" data-act="settings"><i>${svg(ICON.sliders)}</i><b>Ajustes</b><small>Torcida, gráficos, som</small></button>
          <button class="xf-mode" data-act="camera"><i>${svg(ICON.camera)}</i><b>Câmera</b><small>Trocar o ângulo</small></button>
        </div>
      </div>
    </div>

    <div class="xf-rail">
      <button class="xf-nav on" data-act="home">${svg(ICON.shield, 15)} Início</button>
      <button class="xf-nav" data-act="play">${svg(ICON.play, 15)} Jogar</button>
      <button class="xf-nav" data-act="teams">${svg(ICON.shield, 15)} Times</button>
      <button class="xf-nav" data-act="settings">${svg(ICON.sliders, 15)} Ajustes</button>
      <div class="sp"></div>
      <div class="xf-hint">Esc abre o menu · T troca os times</div>
    </div>
  </div>

  <div class="xf-set" data-set>
    <div class="xf-set-panel" role="dialog" aria-label="Ajustes">
      <div class="xf-set-head">
        ${brandSVG(26)}<h2>Ajustes</h2><div class="sp"></div>
        <span class="xf-live" data-live></span>
        <button class="xf-icon" data-act="closeSettings" aria-label="Fechar">${svg(ICON.close, 16)}</button>
      </div>
      <div class="xf-rows">
        <div class="xf-row">
          <div class="tx"><b>Torcida</b><small>Desligar devolve cerca de 40% do quadro. É o que libera jogar no MÉDIO num celular.</small></div>
          <button class="xf-sw" data-toggle="crowd" role="switch" aria-label="Torcida"></button>
        </div>
        <div class="xf-row">
          <div class="tx"><b>Qualidade</b><small>AUTO mede o quadro e escolhe sozinho. Fixar um nível desliga a medição.</small></div>
          <div class="xf-seg" data-seg="quality"></div>
        </div>
        <div class="xf-row">
          <div class="tx"><b>Som do estádio</b><small>Torcida, apito e efeitos.</small></div>
          <button class="xf-sw" data-toggle="sound" role="switch" aria-label="Som do estádio"></button>
        </div>
        <div class="xf-row">
          <div class="tx"><b>Narração</b><small>Voz no navegador, legenda no aplicativo.</small></div>
          <button class="xf-sw" data-toggle="voice" role="switch" aria-label="Narração"></button>
        </div>
        <div class="xf-row">
          <div class="tx"><b>Mostrar FPS</b><small>O chip no canto superior direito.</small></div>
          <button class="xf-sw" data-toggle="fps" role="switch" aria-label="Mostrar FPS"></button>
        </div>
      </div>
      <div class="xf-note">As escolhas ficam salvas neste aparelho. Nível de qualidade e torcida valem já na próxima partida.</div>
      <div class="xf-set-foot">
        <button class="xf-btn" data-act="reset">Restaurar padrões</button>
        <div class="sp"></div>
        <button class="xf-btn gold" data-act="resume">Voltar ao jogo</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(root);

  const setPanel = root.querySelector('[data-set]');
  const liveEl = root.querySelector('[data-live]');
  const segEl = root.querySelector('[data-seg="quality"]');
  for (const [key, label] of Object.entries(QUALITY_LABEL)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.q = key;
    b.textContent = label;
    segEl.appendChild(b);
  }

  // ---- fixture card -------------------------------------------------------
  const fxEl = root.querySelector('[data-fixture]');
  const metaEl = root.querySelector('[data-meta]');
  function renderFixture() {
    if (!fixture) {
      fxEl.innerHTML = '<div class="xf-team"><b>Exibição</b></div>';
      metaEl.textContent = '';
      return;
    }
    const side = (t) => `<div class="xf-team">${crestSVG(t, 46, { title: t.name })}
      <b>${esc(t.short || t.name)}</b><small>OVR ${esc(t.ovr || '—')}</small></div>`;
    fxEl.innerHTML = side(fixture.home) + '<div class="xf-vs">VS</div>' + side(fixture.away);
    metaEl.textContent = [fixture.competition, venue && venue.name].filter(Boolean).join(' · ');
  }
  renderFixture();

  // ---- state --------------------------------------------------------------
  let hubOpen = false;
  let setOpen = false;
  let liveTimer = null;
  let prevCam = null;

  function syncControls() {
    for (const b of root.querySelectorAll('[data-toggle]')) {
      const on = !!settings.get(b.dataset.toggle);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    for (const b of segEl.children) b.classList.toggle('on', b.dataset.q === settings.get('quality'));
  }

  function tickLive() {
    const s = perf && perf.state ? perf.state() : null;
    if (!s) return;
    liveEl.textContent = `${s.settings.label} · ${Math.round(s.fps)} fps`;
  }

  function openSettings() {
    setOpen = true;
    syncControls();
    setPanel.classList.add('on');
    root.classList.add('on');
    tickLive();
    if (!liveTimer) liveTimer = setInterval(tickLive, 500);
  }

  function closeSettings() {
    setOpen = false;
    setPanel.classList.remove('on');
    if (!hubOpen) close();
  }

  function open() {
    if (capture) return;
    hubOpen = true;
    root.classList.add('on');
    // A wide, settled stadium shot behind the panel, and the match held at the
    // kickoff so pressing Jogar starts a real 0-0 rather than mid-half.
    if (rig) { prevCam = rig.mode ? rig.mode() : null; rig.setMode('stadium'); }
  }

  function close() {
    hubOpen = false;
    setOpen = false;
    setPanel.classList.remove('on');
    root.classList.remove('on');
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    if (rig && prevCam) { rig.setMode(prevCam); prevCam = null; }
  }

  const CAMS = ['broadcast', 'closeup', 'goal', 'stadium', 'replay'];
  function cycleCamera() {
    if (!rig) return;
    const cur = rig.mode ? rig.mode() : 'broadcast';
    const next = CAMS[(CAMS.indexOf(cur) + 1) % CAMS.length];
    rig.setMode(next);
    prevCam = next;
  }

  root.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-toggle]');
    if (toggle) { settings.toggle(toggle.dataset.toggle); syncControls(); return; }
    const q = e.target.closest('[data-q]');
    if (q) { settings.set('quality', q.dataset.q); syncControls(); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    switch (act.dataset.act) {
      case 'play': close(); break;
      case 'home': closeSettings(); open(); break;
      case 'teams': if (picker) picker.open(); break;
      case 'settings': openSettings(); break;
      case 'closeSettings': closeSettings(); break;
      case 'resume': close(); break;
      case 'camera': cycleCamera(); break;
      case 'reset': settings.reset(); syncControls(); break;
      default: break;
    }
  });

  // ---- floating buttons over the match ------------------------------------
  const host = document.getElementById('hud') || document.body;
  const fabGear = document.createElement('button');
  fabGear.className = 'xf-fab';
  fabGear.style.right = '26px';
  fabGear.title = 'Ajustes';
  fabGear.innerHTML = svg(ICON.gear, 17);
  fabGear.addEventListener('click', openSettings);
  const fabMenu = document.createElement('button');
  fabMenu.className = 'xf-fab';
  fabMenu.style.right = '66px';
  fabMenu.title = 'Menu (Esc)';
  fabMenu.innerHTML = svg(ICON.menu, 17);
  fabMenu.addEventListener('click', () => (hubOpen ? close() : open()));
  if (!capture) { host.appendChild(fabGear); host.appendChild(fabMenu); }

  window.addEventListener('keydown', (e) => {
    if (capture) return;
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (setOpen) closeSettings();
    else if (hubOpen) close();
    else open();
  });

  settings.on(() => syncControls());
  syncControls();

  return {
    open, close, openSettings, closeSettings, renderFixture,
    isOpen: () => hubOpen || setOpen,
    /** The hub and the settings panel both hold the match where it is. */
    get blocksSim() { return hubOpen || setOpen; },
    get hubOpen() { return hubOpen; },
    applyAudio() {
      if (audio && audio.muted === settings.get('sound')) audio.toggleMute();
      if (commentary && commentary.muted === settings.get('voice')) commentary.toggleMute();
    },
  };
}
