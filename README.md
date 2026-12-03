# XFC

A broadcast-presentation football game built in Three.js, playing the
**XFC 27 Football World Database**: **300 clubs, 25 leagues, 7500 fictional
players**, behind XFC 27's own club-hub menu and club shields. The default fixture is **Bahia × Flamengo** under floodlights, with a
Brazilian commentary booth; press **T** to pick any other pairing.

The original **Ligue Fable** derby — Sporting Club Draguignan (the Acher family
XI) vs Stade Saint-Aubinais — is still in the build as an exhibition, cheats and
all. Choose **Família Acher** in the picker, or load `?home=acher-family`.

> Crests are **original designs** in each club's colours, generated in code. The
> clubs' real badges are their own property and are not reproduced here. Every
> player in the imported database is fictional; only the club names are real.

## Clubs — the XFC 27 import

`src/xfc27.js` is the Football World Database from
[`haahaaahhaah-crypto/XFC27-`](https://github.com/haahaaahhaah-crypto/XFC27-)
(MIT), imported verbatim by `node tools/xfc27-import.mjs`. It is a plain ES
module — data as code, still no runtime fetch and no asset files.

`src/club.js` turns a database row into a football team, entirely in code:

- **Kit** from the club's two colours, with a **clash check**: if the two shirts
  read too alike the away side switches to its secondary, then to a neutral
  alternate. The test is hue-aware — Bahia blue and Flamengo red sit at nearly
  the same brightness, and a purely photometric comparison sent Flamengo out in
  white.
- **Crest** drawn as a two-colour shield with a three-letter abbreviation.
- **XI** picked by overall from the 25-man squad into the 4-3-3 slots
  (GK, RB/CB/CB/LB, CDM/CM/CAM, RW/ST/LW) with classic shirt numbers. Two players
  sharing a surname get an initial on the shirt.
- **Attributes that matter**: pace sets top speed (0.89×–1.14×, bounded so no
  database row outruns the ball physics), shooting widens the target and lowers
  the keeper's save chance, and the keeper's own overall raises it. No imported
  player gets the Acher guarantee — `?home=brazil-serie-a-bahia` plays out as a
  real match, not a 9–0 formality.
- **Commentary language** follows the fixture: a Brazilian club gets the
  Brazilian booth (`src/lines.js`), everyone else keeps the French one. Override
  with `?lang=pt-BR` / `?lang=fr-FR`.

The venue tab, ad boards, crowd colours, crests and shirt names all follow the
fixture automatically — `applyFixture()` in `util.js` mutates the shared `TEAMS`
and `VENUE` objects before any factory runs.

`node tools/clubcheck.mjs` validates all 300 clubs (legal XI, unique numbers,
role counts, real colours) and 288 same-colour pairings for kit clashes.

### The Acher family XI

Draguignan are **eleven Achers**, goalkeeper included. Shirts carry FIRST names,
because "ACHER" on eleven backs tells you nothing. Every Acher has a signature
hair colour.

| # | Player | Role | Hair | Top speed |
| --- | --- | --- | --- | --- |
| 1 | **Francette** | GK | amber | 8.1 |
| 2 | **Anaé** Acher | DF | teal | 9.5 |
| 3 | **Roxane** Acher | DF | violet | 9.4 |
| 4 | **Alain** Acher | DF | steel grey | 9.2 |
| 5 | **Augustine** Acher | DF | white | 9.4 |
| 6 | **Adrien** Acher | MF | orange | 9.6 |
| 8 | **Élise** Acher | MF | green | 9.7 |
| 11 | **Chloé** Acher Gonort | MF | red | 9.6 |
| 9 | **Léa** Acher | FW | pink | 9.9 |
| 7 | **Mathieu** Acher ★ | FW | electric blue | **17.3** |
| 10 | **Gabriel** Acher ★ | FW | platinum gold | **17.0** |

★ = **super star**: double pace *and* every shot is a goal. The rest of the
family get signature hair, a first-name shirt and a modest edge (~1.15×), but no
goal guarantee — ten unstoppable players turns every match into a 30-0 formality
with nothing left to play. **To promote anyone, add `superStar: true` to their
row in `ACHERS` (`src/util.js`)** — nothing else needs to change.

The two supers run at twice everyone else's top speed (~17 m/s against ~8.5), their
team-mates look for them ahead of any other pass, they shoot from anywhere
inside 60 m, and **every shot either of them takes is a goal** — the keeper is
removed from the equation entirely for their attempts, including the
point-blank stop where a keeper may normally pluck a fast ball out of the air.

Measured over three full matches (seeds 7, 21, 99): Draguignan won 9–0, 7–1 and
11–0, both supers scored in every match, and **not one of their shots was ever
saved**.

Both supers must be declared `FW`: roles drive the formation slot, and a fourth
declared forward gets pushed into central midfield — which is exactly where #10
ended up in an earlier build, 67 m from goal, never shooting.

### Commentary

Spoken with the browser's own speech synthesis — **no audio files**. Two casts:

- **Gabriel and Mathieu** get the full play-by-play voice: name plus a line of
  increasingly unreasonable praise, with personal lines each.
- **Everyone else in the family** gets their **first name only**, hurled by a
  second, deliberately more excitable voice (higher, faster).

The two voices are picked from the platform's installed French voices in an
explicit priority order — play-by-play prefers Thomas/Jacques/Nicolas, the hype
cast prefers a different one (Marie/Amélie), and novelty voices (Grandma,
Rocko…) are excluded. On macOS this resolves to **Thomas** and **Marie**. Rate
and pitch jitter a few percent per line, because identical prosody every time is
most of what reads as "robot".

**A listed voice can be silently mute.** Chrome on macOS offers
`Daniel (French (France))`, accepts it, and then never produces a sound — which
is exactly why the two supers were silent for a while when an earlier version
picked voices by regex over list order. Every utterance is now watched: if it
has not started within 900 ms, that voice is blacklisted for the session and the
line is retried with no explicit voice, falling back to the system default.

**A rotating spotlight names the players the ball never reaches.** Measured
selection time over 400 s: the two supers take 47%, the front six take nearly
all the rest, the centre-backs under 1% — Anaé was never selected once. Gating
every mention on selection meant half the family was simply never named, so a
separate timer periodically shouts whichever non-super Acher has waited longest.

It also comments on the **match**, not just on players: turnovers ("Cadeau ! Un
cadeau à l'adversaire !"), balls out of play, saves, and the atmosphere in the
Dracénie — fired off real match events and possession changes, on a slower
budget so it never talks over a player line.

"But" is spelled correctly rather than stretched: a synthesiser reads `BUUUT` as
a nonsense word. The drama comes from repetition and prosody instead.

A **subtitle** always appears, so the commentary is visible even on a muted
device or one with no French voice installed. Press **M** to mute.

Browsers refuse speech until you have interacted with the page, so the first
line arrives after your first tap or keypress.

> **Voice quality is bounded by the OS.** The Web Speech API only exposes voices
> the system already has; genuinely neural-sounding speech would mean either a
> model download or a cloud TTS call, and this project ships no assets and makes
> no network requests. Installing better French voices at OS level (macOS:
> System Settings → Accessibility → Spoken Content → System Voice → Manage
> Voices; Android: Google Text-to-speech) improves it immediately, with no code
> change.

Everything in the scene is generated in code — there is not a single image, model,
font or audio file in the project. Grass, kits, crowd sprites, advertising boards,
concrete and the night sky are all painted onto canvases at load time; the players
are procedurally-built skinned meshes animated by code rather than by animation
clips.

**Play it: <https://blog.mathieuacher.com/fifacher/>**

## Run it locally

```bash
npm run serve          # http://localhost:8017
```

### Install it on a phone — APK

A sideloadable Android APK is built by CI and attached to a GitHub Release:

**<https://github.com/haahaaahhaah-crypto/fifacher/releases/latest>**

`android/` is a fullscreen-landscape WebView around this exact web build — no
port, no Unity. `tools/stage-android.mjs` copies the game into the APK assets at
build time, so the shell can never drift from `src/`. It asks for **no
permissions at all**, not even `INTERNET`: everything is generated in code and
bundled, so it runs fully offline.

The one non-obvious piece is `WebViewAssetLoader`: `index.html` uses ES modules
and an import map, and a module loaded from `file://` is blocked by CORS in
Chromium. Serving the same bytes from `https://appassets.androidplatform.net`
gives them a real origin, so the game loads unchanged.

> **The WebView has no `speechSynthesis`** — only full Chrome implements it. In
> the APK the commentary arrives as its **subtitle** (which the game always
> draws); the synthesised stadium audio works normally. For spoken commentary,
> install the web build from Chrome instead (below).

The application id stays `com.fifacher.app` on purpose: renaming it would make
the new APK a *different* app to Android, so it would install alongside the old
one instead of updating it. The label, icon and version are XFC.

Every push that touches the game rebuilds and republishes the APK, and the
release notes carry the `apksigner`/`zipalign` verification plus a file listing,
so a shell with missing assets can never be published silently. See
`android/README.md` for local builds.

### Install it on a phone — PWA (keeps the voice)

Open the site in Chrome on Android and choose **Add to Home screen**. The web
manifest gives it the XFC name, shield icon and a landscape, fullscreen launch,
and `sw.js` caches the whole game so it starts with no network at all. Because
this runs in Chrome rather than a WebView, the commentary keeps its voice.
iOS: Share → Add to Home Screen. **Use the `https://` URL** — home-screen
install, service workers and some browser APIs require a secure context.

The service worker is skipped in `?t=` capture mode (a stale cache would break
screenshot determinism) and inside the Android shell (every byte is already in
the APK).

Any static server works — three.js is vendored into `vendor/`, so the site needs
no build step, no CDN and no `npm install` to run. `npm install` is only needed
for the headless tooling in `tools/`. Requires a WebGL2 browser.

## Controls

You control the Draguignan (white) outfielder marked by the **ring at his feet
and the chevron above his head**. Control passes automatically to whoever receives
the ball. Stop giving input for three seconds and the AI takes over, so the game
doubles as an attract mode.

| Action | Keyboard | Gamepad (Switch labels) |
| --- | --- | --- |
| Move | `WASD` / arrows | Left stick (analog: half-tilt jogs, full sprints) |
| Sprint | `Shift` | `ZR` |
| Short pass | `X` | `B` (bottom face button) |
| Through ball | `C` | `Y` (left face button) |
| Lofted through ball | `V` | `X` (top face button) |
| Shoot | `Space` | `A` (right face button) |
| Switch player | `Q` / `Tab` | `L` or `R` |
| Choose teams | `T` | — |
| Menu / pause | `Esc` | — |
| Quality preset | `O` | — |
| Hide/show the FPS chip | `P` | — |
| Mute commentary | `M` | — |

**Switch** picks the outfielder *nearest the ball*, excluding whoever is already
selected — not a cycle through the squad, which would send you further from the
action on every press. The choice then holds for four seconds even while your
own team has the ball; without that hold the selection snapped straight back to
the carrier on the very next tick, and since Draguignan dominate possession the
button looked completely dead.

Off the ball, pass/through presses **contain and take the ball on your feet**, and
shoot commits to a **slide tackle** — so the buttons are never dead.

The AI defends the same way. `tryTackle()` plays `steal` — a standing poke, feet
on the ground, and he keeps what he wins — and only lunges into `tackle` (the
slide) when he is arriving at full tilt and still half a stride out of reach,
which is a few percent of takeaways. It used to play the slide for *every* steal,
so a match looked like a highlights reel of carrinhos with defenders permanently
on the grass. `node tools/tacklecheck.mjs` counts the animations the sim actually
plays and fails if slides stop being the exception.

Gamepad buttons are bound by **physical position**, not by printed letter, using
the Gamepad API's standard mapping (`buttons[0]` = bottom, `[1]` = right,
`[2]` = left, `[3]` = top). The table shows Nintendo's labels; an Xbox or
PlayStation pad works identically with its own letters in those positions. The
on-screen hint switches to pad labels as soon as a controller is detected.

**Through ball vs. short pass:** a short pass finds a teammate's feet. A through
ball ignores feet and plays into the *space* ahead of a runner, weighted toward
whichever direction you're holding the stick — hold toward the player you want
and it will pick him. The lofted version chips the same ball over the last
defensive line.

### Mobile

On a phone or tablet the game mounts a **floating thumbstick** (appears wherever
your left thumb lands, so you never have to look for it) and a four-button pad
in the gamepad face-button diamond, labelled by **action** rather than by
console letter — PASS, SHOOT, THRU, LOB — plus SWITCH and SPRINT. Portrait shows
a rotate prompt: a 105 × 68 m pitch has nowhere to go in a 9:16 frame.

Mobile also auto-selects the low-cost path: reduced crowd count, smaller
textures, and device pixel ratio capped at 1.5 (phone panels report 3, which
would render four times the pixels for detail invisible at arm's length).
Override with `?quality=high` if you want to push it.

Touch controls mount only when the **primary** pointer is coarse, so a
touchscreen laptop keeps its keyboard controls and a clean screen.

## Stadium atmosphere

`audio.js` synthesises the sound live with Web Audio — **no audio files**, same
rule as everything else.

- **Brouhaha** — four decorrelated noise bands (body at 180 Hz, babble at
  520 Hz, movement at 1.25 kHz, air at 3.2 kHz), each with its own slow swell.
  One filtered noise source reads as radio static; independent drifting bands
  read as a crowd. Sparse single voices — whistles, shouts — cut through, because
  a steady bed with no transients still sounds synthetic.
- **Cicadas** — Draguignan is in Provence, and the mix is deliberately
  caricatural: the cicadas ARE the soundtrack and the stadium sits behind them.
  A cicada is a narrow noise band amplitude-modulated at 40–70 Hz — the buzz
  *is* the modulation. They wind up, hold and wind down individually, and
  **every 10 minutes a whole hillside goes up at once**: 16–26 overlapping
  singers entering on a staggered ramp so the wall builds rather than switching
  on, held, then dying away raggedly. Tune with `?cicada=25` to hear one without
  waiting, or `?cicada=0` to switch choruses off.
- **Chant** — kick, massed claps and a sung two-note figure, but only once the
  crowd is genuinely up. A drum loop over a quiet match is what made the first
  version sound like a toy.
- **Roar** with whistles on every goal, and an **original** walk-out fanfare at
  kickoff.

Patterns are scheduled on the AudioContext clock, never from
requestAnimationFrame — rAF jitter is audible as unsteady rhythm.

Speech synthesis plays *outside* this AudioContext, so nothing mixes the two for
us: a bed loud enough to be caricatural would simply bury the commentary. The
ambience therefore **ducks to 30% whenever the commentator is speaking**, fast
on the way down and slow on the way back.

> **Why not a real anthem?** Chants like *Aux armes* and songs like *Jump* are
> copyrighted recordings. Shipping them in a public repository would be
> redistributing someone else's work, so this project synthesises its own
> atmosphere instead. Wiring a local audio file is trivial if you want one for
> private use — but it should not be committed or deployed.

## The XFC hub, and the switch that makes a phone playable

The front end is XFC 27's club hub, ported: deep navy shell, cyan for anything
active, gold reserved for the one action that matters, heavy uppercase headings,
and the stadium kept visible behind the panel — here it is the live 3D scene
rather than a photograph. `src/menu.js` owns two surfaces:

- **the hub**, opened on load and by `Esc` or the ☰ button: the fixture with both
  crests and overalls, Jogar, Trocar times, and cards for Times / Ajustes /
  Câmera;
- **settings**, opened from the hub or the gear during play: crowd, quality,
  stadium sound, commentary, FPS chip.

Both hold the match where it stands — the scene keeps rendering behind them but
the clock does not run — which makes them the pause screen the game never had.
"Voltar ao jogo" resumes. Choices persist in `localStorage` (`src/settings.js`);
a URL flag overrides them for one load so captures stay deterministic.

**The crowd switch is the point.** The bowl is ~43% of the frame, so turning it
off buys back more than any quality tier does:

| 640×360, software rasteriser | ms/frame |
| --- | --- |
| `low`, crowd on | 856 |
| `medium`, crowd on | 1181 |
| **`medium`, crowd off** | **674** |

Medium without a crowd is *cheaper than low with one* — better grass, real
depth of field, 3D spectators in the front row, and a faster frame. That is the
trade the settings panel exists to offer.

Crests come from `src/crest.js`: XFC 27's seven-point shield with a 145° two-tone
gradient and the club's initials, derived from each club's own kit colours. One
rule feeds the score bug, the picker and the hub, so all 300 clubs carry the same
mark and nothing is fetched.

## URL parameters

| Param | Values | Meaning |
| --- | --- | --- |
| `cam` | `broadcast` `closeup` `goal` `stadium` `replay` | Camera mode |
| `t` | seconds | Fast-forward the sim deterministically, then render one frame |
| `seed` | integer | RNG seed — same seed gives byte-identical results |
| `quality` | `high` `low` | Crowd count and texture sizes |
| `live` | `1` | Keep animating after a `t=` warm-up instead of freezing |
| `cicada` | seconds | Gap between cicada choruses (default 600; `0` disables) |
| `home` / `away` | club id | Fixture, e.g. `brazil-serie-a-bahia`. `acher-family` restores the exhibition |
| `q` | `ultra` `high` `medium` `low` | Pin a quality tier (disables the governor) |
| `lang` | `pt-BR` `fr-FR` | Force a commentary booth |
| `perf` | `0` | Hide the FPS/quality chip |
| `crowd` | `0` `1` | Force the crowd off/on for this load, overriding the saved setting |

`?t=` is what makes the screenshot tooling reproducible: it steps the fixed 120 Hz
simulation forward, settles the camera damping, renders once and sets
`window.__SHOT_READY`.

## Performance

The broadcast pipeline is expensive by design — HDR + MSAA scene buffer, bloom
chain, depth-of-field gather, SMAA, three 3072² floodlight shadow maps. That is a
comfortable 60 fps on a laptop GPU and a slideshow on a phone. `src/perf.js`
spreads the cost over four tiers and closes the loop around the frame clock.

| Tier | DPR cap | Min scale | MSAA | Shadow maps | Shadow refresh | DoF taps | Bloom | 3D crowd rows | Upper-tier fans | Aniso | Body detail | Pose rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ultra` | 2.0 | 0.75 | 4× | 3 × 3072² | 60 Hz | 12 | full | 6 | all | 8× | 1.00 | every frame |
| `high` | 1.5 | 0.65 | 2× | 2 × 1536² | 30 Hz | 8 | half | 3 | all | 4× | 1.00 | 60 Hz |
| `medium` (desktop start) | 1.25 | 0.55 | off | 1 × 1024² | 24 Hz | 6 | 0.45× | 1 | 1 in 2 | 2× | 0.72 | 45 Hz |
| `low` (mobile start) | 1.0 | 0.50 | off | 1 × 512² | 12 Hz | off | 0.30× | 0 | 1 in 3 | 1× | 0.72 | 30 Hz |

The desktop start is `medium`, not `high`: the controller climbs to `ultra`
within a few seconds on a machine that can afford it, and a weak one never has
to sit through a slideshow first to find out it cannot.

Two levers, in this order:

1. **Render scale** — fewer pixels, same effects. Quadratic saving, and at
   broadcast distance a 0.8 scale is nearly invisible under the lens pass.
2. **Tier** — only when scale has bottomed out.

Upgrades are probationary: a setting that already missed budget becomes a
ceiling and is never retried in the same session, which is what stops the
controller oscillating between two levels for a whole match. A single enormous
frame (tab switch, shader compile) is ignored; *sustained* slowness is not — a
device stuck at 4 fps is exactly what the governor exists for.

The chip in the top-right shows live fps and the active tier. Click it (or press
**O**) to cycle `auto → ultra → high → medium → low`; **P** hides it. Headless
capture mode (`?t=` without `live=1`) hides it automatically.

### What actually got cheaper

Measured on the same scene, same seed, same camera (`tools/` harness, software
rasteriser so the ratios are honest even though the absolute fps is not):

| | before | after (`high`) |
| --- | --- | --- |
| Simulation tick @120 Hz | 0.653 ms | **0.166 ms** |
| Draw calls / frame | 199 | **112** |
| Triangles / frame | 2,095,220 | **1,040,008** |
| Shadow texels / frame | 28.3 M | **4.7 M** |

Three changes carry most of that:

- **Animation is decoupled from the simulation.** `player.step(dt)` runs at
  120 Hz (locomotion, facing, gait phase); `player.pose(dt)` — the pose stack,
  two forced world-matrix traversals of a 19-bone skeleton and the sole contact
  solve — runs once per rendered frame. Posing 22 skeletons 120 times a second
  was the largest CPU item in the frame for work no monitor could display.
  `teams.update()` still does both, so the headless tools are unchanged.
- **Shadow maps refresh on the governor's clock**, not every frame. A floodlight
  shadow moving at 30 Hz is indistinguishable from one at 60.
- **Catch-up is capped at eight substeps.** A late frame used to buy itself up to
  30 substeps of AI and locomotion, which is how one hitch became a freeze.

### The second pass: it was the crowd, not the post-processing

The first pass left phones still stuttering, so the frame was profiled one
subsystem at a time (`node tools/rendercost.mjs 640 360 low`). Two things that
profiler gets right matter more than the numbers: `gl.finish()` does **not**
block under ANGLE/SwiftShader — only a `gl.readPixels()` drain does, or you time
command submission and call a two-second frame fast — and a single frame time
tells you nothing about what to fix. Hiding one subsystem at a time said:

| `low` tier, 640×360 | ms/frame |
| --- | --- |
| baseline after the first pass | 1344 |
| …with the crowd hidden | 759 |
| …with post-processing off | 1160 |

So bloom and depth of field were never the problem. The bowl was, and four
changes took it apart:

- **One draw call per stand.** A single `InstancedMesh` spanning the bowl has
  bounds that contain the pitch, so no camera can reject it: every fan was
  transformed and rasterised even with three stands behind the lens. That is why
  `frustumCulled` was off. Bucketing by stand costs three extra calls and lets
  the frustum do its job.
- **The seated sprite no longer rasterises its empty headroom.** The atlas cell
  is authored for the arms-up pose (2.04 m of a 2.22 m cell); a seated fan fills
  1.46 m. The quad is now trimmed to the pose and only that window is sampled —
  identical pixels, a third less fill on the most expensive surface in the frame.
- **Fewer, wider fans in the upper tier**, where a head is two pixels anyway, and
  a two-quad seat shell instead of a five-quad one. The seating plan, the mosaic
  and the empty-seat pattern all survive.
- **The scenery behind the players is Lambert at `low`.** Concrete and steel do
  not need a GGX lobe per fragment under four shadowed floodlights; the bowl alone
  was 24% of the frame. The floodlight gobo projection — one extra texture fetch
  per light per fragment, on every lit pixel — also goes at `low`.

Plus: bodies are lofted ring tubes, so one segment scale halves the cast's
triangles in **both** the colour and the shadow pass — though that turned out to
buy nothing measurable here (876k → 495k triangles moved the frame by 0.4%), so
the players keep 0.72 detail even on `low`; anisotropic filtering drops to 1×
(the grass is a screen-filling plane at a grazing angle, i.e. the worst case);
and the default framebuffer no longer asks for MSAA, because only a fullscreen
quad ever reaches it — all antialiasing lives in the composer.

Net at `low`: **876k → 495k triangles** and **1344 → 856 ms** on the software
rasteriser, on top of the first pass. Absolute milliseconds there mean nothing
for a phone; the ratios do.

`node tools/perfcheck.mjs` drives the governor with synthetic frame times and
asserts all of the above behaviour without a browser.

## Architecture

`src/main.js` builds a shared `ctx = { scene, renderer, rng, quality }`, calls each
factory in order, then runs a fixed 120 Hz simulation step decoupled from
requestAnimationFrame rendering.

| Module | Owns |
| --- | --- |
| `util.js` | World constants, seat iteration, seeded RNG, canvas-texture helper |
| `lighting.js` | Night sky, fog, four floodlights, shadows, exposure |
| `pitch.js` | Grass, markings, goals, nets, corner flags |
| `stadium.js` | Terraces, roofs, ad boards, pylons, dugouts, tunnel |
| `crowd.js` | ~27k instanced spectators, one draw call per stand |
| `ball.js` | Ball physics — drag, Magnus, bounce, roll |
| `players.js` | 22 players + referee: skeletons, kits, procedural animation |
| `match.js` | Formations, AI decisions, rules, scoring, user input |
| `cameraRig.js` | Five camera modes with damping |
| `hud.js` | Broadcast graphics package (DOM) |
| `postfx.js` | Bloom, grade, vignette, antialiasing |
| `input.js` | Keyboard + gamepad, unified into game intents |
| `touch.js` | Mobile thumbstick and action pad |
| `commentary.js` | Spoken commentary for players and match events, roster-driven |
| `lines.js` | The two commentary booths (pt-BR / fr-FR) as string pools |
| `audio.js` | Synthesised stadium atmosphere (Web Audio, no files) |
| `perf.js` | Quality tiers + the adaptive frame-time governor |
| `xfc27.js` | Imported club/league/player database (generated) |
| `club.js` | Database row → kit, crest, XI, attributes (pure data) |
| `teampick.js` | The team-picker modal and its HUD button |
| `crest.js` | The XFC 27 shield, one rule for the bug, the picker and the hub |
| `menu.js` | The XFC club hub and the settings/pause panel |
| `settings.js` | Persisted player preferences, URL-overridable |

Stadium terraces and crowd seats are both derived from `STANDS`/`TIERS` and
`forEachSeat()` in `util.js`, which is why spectators land exactly on the steps.

### Conventions

- Pitch is 105 × 68 m, centered on the origin. Length along **X** (goals at
  x = ±52.5), width along **Z**. The TV stand and broadcast camera are on **−Z**.
- Simulation never calls `Math.random()` or `Date.now()` — only `ctx.rng` and
  accumulated `dt`. This is what keeps `?seed=` reproducible.
- At most three shadow-casting lights, all owned by `lighting.js`.

## Tooling

```bash
node tools/shot.js "<url>" out.png     # headless 1080p screenshot, reports JS errors
tools/shots.sh shots/rN [seed]         # the ten-angle review set
node tools/simcheck.js [secs] [seed]   # headless gameplay stats: goals, shape, touches
node tools/perf.js [cam] [secs] --gpu  # frame timings + real WebGL renderer string
node tools/rendercost.mjs [w] [h] [q]  # true render cost, broken down by subsystem
node tools/tacklecheck.mjs [secs] [seed] # AI takeaways: standing vs slide, asserted
node tools/menucheck.mjs               # hub, crests, crowd switch, quality pin, pause
node tools/makeicons.mjs               # rasterise icon.svg to the PNG icon set
node tools/voicediag.mjs               # real-browser check of the spoken commentary
node tools/inputcheck.js               # asserts the keyboard drives the controlled player
node tools/fakepad.mjs                 # injects a synthetic pad to verify button/stick mapping
node tools/clubcheck.mjs               # all 300 imported clubs: legal XI, kits, clashes
node tools/perfcheck.mjs               # quality governor: degrade, ceiling, outliers
node tools/xfc27-import.mjs [dir]      # re-import the XFC 27 database
```

Every tool resolves a browser through `tools/browser.mjs`: `CHROME_PATH`, the
macOS bundle, `chromium`/`google-chrome` on PATH, or the self-contained
`@sparticuz/chromium` build (`npm i` installs it as a dev dependency). The old
hardcoded macOS path meant none of them ran anywhere else. `FIFACHER_TIMEOUT`
raises the navigation budget — a software rasteriser needs a minute or more just
to compile the scene's shaders.

`perf.js` reports wall-clock frame time, so a backgrounded window shows a
vsync-locked 30 or 60 fps regardless of load — tell them apart by the spread:
a GPU-bound scene has p95 well above p50, a throttled one has p95 ≈ p50. Use
`rendercost.mjs` when you need the real number: it drains the pipeline with a
1×1 `readPixels` (a `gl.finish` returns as soon as the commands are queued under
ANGLE) and re-times the frame with one subsystem disabled at a time, so the
output is a ranked list of costs instead of a guess.

`tools/critic-brief.md` is the review rubric used to score renders against
commercial football games.

## Measured

- **62.9 fps** mean at 1920×1080 on an Apple M4 Max (9.5 ms median frame).
- A 300-second headless match produced a goal, four saves, 16 distinct players
  touching the ball, a 29.9 m/s peak shot, and outfield shape holding a 15–22 m
  spread — formation discipline rather than ball-chasing.
