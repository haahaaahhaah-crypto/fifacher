// ---------------------------------------------------------------------------
// Player settings — the things the user is allowed to decide, persisted.
//
// The game had no settings at all: quality was a URL param, the crowd was
// always drawn, and the only toggles were single keystrokes nobody could
// discover on a phone. This is one small store that the menu writes, the URL
// can override, and the rest of the app subscribes to.
//
// localStorage is best-effort: private mode and the Android WebView's asset
// origin both throw on access, and a game that refuses to start because it
// cannot remember a preference is worse than one that forgets it.
// ---------------------------------------------------------------------------

const KEY = 'xfc.settings.v1';

export const DEFAULTS = {
  crowd: true,      // the 3D bowl. Off = ~44% of the frame back on a phone.
  quality: 'auto',  // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
  sound: true,      // stadium bed + effects
  voice: true,      // commentary (spoken where available, subtitles elsewhere)
  fps: true,        // the quality/fps chip
};

const BOOLS = new Set(['crowd', 'sound', 'voice', 'fps']);
const QUALITIES = new Set(['auto', 'low', 'medium', 'high', 'ultra']);

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : {};
  } catch (e) { return {}; }
}

function clean(key, value) {
  if (BOOLS.has(key)) return !!value;
  if (key === 'quality') return QUALITIES.has(value) ? value : 'auto';
  return value;
}

/**
 * @param {URLSearchParams} params query string, which always wins over storage
 *   `crowd=0` / `crowd=1`, `q=<tier>`, `perf=0` (hide the chip).
 */
export function createSettings(params = new URLSearchParams(location.search)) {
  const state = { ...DEFAULTS };
  const saved = read();
  for (const k of Object.keys(DEFAULTS)) {
    if (k in saved) state[k] = clean(k, saved[k]);
  }

  // A URL flag is a deliberate override for this load, not a new preference.
  const pinned = new Set();
  if (params.has('crowd')) {
    state.crowd = params.get('crowd') !== '0';
    pinned.add('crowd');
  }
  const q = (params.get('q') || params.get('quality') || '').toLowerCase();
  if (QUALITIES.has(q) && q !== 'auto') { state.quality = q; pinned.add('quality'); }
  if (params.get('perf') === '0') { state.fps = false; pinned.add('fps'); }

  const subs = new Set();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  return {
    get: (k) => state[k],
    all: () => ({ ...state }),
    pinned: (k) => pinned.has(k),
    set(k, v) {
      if (!(k in DEFAULTS)) return;
      const next = clean(k, v);
      if (state[k] === next) return;
      state[k] = next;
      persist();
      for (const fn of subs) fn(k, next);
    },
    toggle(k) { this.set(k, !state[k]); },
    /** Subscribe to changes. Returns an unsubscribe function. */
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    reset() {
      for (const k of Object.keys(DEFAULTS)) {
        if (pinned.has(k)) continue;
        this.set(k, DEFAULTS[k]);
      }
    },
  };
}
