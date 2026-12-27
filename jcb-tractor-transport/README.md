# JCB Tractor Transport (50 Levels)

Zero-dependency, offline-ready browser simulation game in the **Graph Paper Games** collection.

Operate a JCB excavator to dig and load soil into an articulated tractor trolley, haul loads through live traffic and signalized intersections alongside an NPC tractor convoy, unload hydraulically at the target site, and return for the next trip!

## Progressive 50-Level Structure

- **Level `N` requires exactly `N` full trolley deliveries** (Level 1 = 1 trolley, Level 2 = 2 trolleys, …, Level 50 = 50 trolleys).
- Every trolley must be loaded to **100%** and completely unloaded (**0%**) inside the target zone before the delivery counter increments.
- Difficulty scales deterministically across 6 bands (`1–5`, `6–10`, `11–20`, `21–30`, `31–40`, `41–50`) via larger sites, longer routes, more intersections, tighter unloading bays, denser traffic, and larger NPC tractor convoys (`1–5` tractors).

## 8 Environments & 3 Atmospheric Conditions

- **Environments:** Indian Village Roads, Agricultural Fields, Construction Areas, Industrial Roads, Highway Crossings, Small Town Roads, Hilly Roads, and Farm-to-Construction Routes.
- **Target Sites:** Road construction site, House foundation, Farm field levelling, Low-level land filling, Construction plot, Village road repair, Railway embankment, and Pond filling project.
- **Lighting/Weather:** Clear Day, Golden Evening (with headlights & glowing signals), and Cloudy Sky (with drifting cloud shadows).

## Gameplay Stages

1. **Stage A — JCB Excavation:** Swing the excavator turret, adjust boom reach, dig soil from piles, and dump into the tractor trolley (`0% → 100%`). Use manual buttons or press **E / LOAD** for a relaxed auto-scoop cycle.
2. **Stage B — Articulated Tractor Driving:** Drive the tractor with a single-hitch articulated trolley featuring realistic steering response, trailer swing, reverse articulation, speed/gear/fuel indicators, dust & exhaust particles, and 3 camera views.
3. **Stage C — Dynamic Traffic & Rules:** Cars, bikes, auto-rickshaws, buses, trucks, other tractors with trolleys, and pedestrians move in both directions and across intersections. Obey Red / Yellow / Green signals with live countdown timers. Red-light violations deduct points (`-100`); clean stops award bonus points (`+50`). Traffic patterns randomize fresh on every journey.
4. **Stage D — NPC Tractor Convoy:** `1–5` NPC tractors with articulated trolleys follow the exact same route, obey signals, keep safe spacing, avoid collisions, and display loaded vs. empty beds.
5. **Stage E — Target Unloading & Return:** Align forward or in reverse inside the glowing target zone, stop, and engage the hydraulic lift (**UNLOAD / E**) to pour soil into the filling pit (`+100` reverse bonus). If more deliveries remain, follow the return route back to the digging site.

## Controls

### Desktop
- **W / ↑:** Accelerate (Boom Out during digging)
- **S / ↓:** Brake / Reverse (Boom In during digging)
- **A / D** or **← / →:** Steer (Swing JCB during digging)
- **Space:** Handbrake (Dig / Dump toggle during digging)
- **E:** Interact (Auto-load scoop / Unload trolley / Start next trip)
- **H:** Dual-tone horn
- **C:** Switch camera (`Follow` / `Chase` / `Overhead`)
- **M:** Toggle sound mute
- **P / Esc:** Pause / Resume
- **R:** Restart level

### Mobile / Touch
- Large touch-and-hold steering buttons (or optional rotary steering wheel in Settings), Gas, Reverse, Stop/Brake, Horn, and dedicated JCB controls (`Swing`, `In/Out`, `Dig`, `Dump`, `Load`).
- Works in both portrait and landscape orientations with safe-area padding and zero accidental scrolling.

## Technical Architecture

- Zero external runtime dependencies, no backend, no database — 100% GitHub Pages & offline PWA compatible.
- **Files:**
  - `js/levels.js`: Deterministic 50-level generator, rounded route splines, intersections, props & obstacles.
  - `js/physics.js`: Off-axle single-hitch articulated bicycle model (`ω₂ = (v₁·sin(φ) - d₁·ω₁·cos(φ)) / L₂`), OBB/SAT collisions, JCB kinematics, traffic light cycles, and stop-line detection.
  - `js/traffic.js`: Bidirectional & cross-street traffic AI with signal obeying, headway, overtaking, and pedestrians.
  - `js/convoy.js`: Route-following NPC tractor convoy AI with articulated trailers and load/empty states.
  - `js/audio.js`: Procedural Web Audio SFX with mute control.
  - `js/renderer.js`: DPR-scaled Canvas 2D 2.5D-shaded renderer, 3 camera modes, particles, weather, and mini-map.
  - `js/storage.js`: Safe `localStorage` persistence (`gpg_jcb_tractor_transport_v1`) via `window.GPG.storage`.
  - `js/game.js`: Fixed-timestep simulation loop, stage state machine, controls, scoring, and UI controller.
  - `service-worker.js` & `manifest.webmanifest`: Subpath-safe offline PWA caching (`gpg-jcb-transport-`).
