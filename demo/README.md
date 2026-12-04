# Lunar Rover: 3D world

An interactive 3D world for the [Lunar Rover embedded systems project](../README.md)
(HWR Berlin, Model-Driven Engineering): NASA's Curiosity rover beside a Soviet LK lander, its base, on the floor
of the Petavius crater.

You drive the rover with a keyboard or a gamepad. Every second, the generated Mission Controller and Safety
Controller in `../generated/` decide whether it may go on (`MANUAL`), must drive back to the base (`RETURN`) or
must stop (`STOP`). The 3D world measures battery and distance, sends the heartbeat and carries out the command with
Rapier physics under lunar gravity. It decides nothing that the controllers decide.

How the 3D world and the generated controllers work together, what was measured and what is not covered:
[docs/integration.md](docs/integration.md) (German).

## Start

Requirements:

- Node.js 20.19+ or 22.12+
- Python 3.9+ with no extra packages

```sh
cd demo
npm install
npm run dev
```

Open http://localhost:5173 and click into the glowing disc (or press Enter, or the gamepad's A / ✕). The mission
starts with a full battery (100). `?battery=8` starts with another value, and `#skip` shortens the spawn
sequence. `npm run build` followed by `npm run preview` serves the production build with the same bridge.

The dev server starts `adapter/controller_bridge.py` once and keeps it running (`python3`, or `$PYTHON`). The
source line at the bottom of the operator panel shows whether the generated controllers are connected (with their
SHA-256 digests on hover). If the bridge cannot start or does not answer, the rover stops and the panel says so.

## Operation

The panel at the top right shows the second, battery, distance to the base, heartbeat, watchdog, the states of
both controllers and the drive command. The status bar at the top says why the controllers intervened.

- **Drive**: in `MANUAL` the driver's inputs go to the vehicle unchanged.
- **Return**: when the distance reaches 4 (the edge of the area) or the battery only just covers the way back,
  the Mission Controller asks to return. The rover brakes, turns towards the base, drives there and stops inside
  the base zone (the blue ring around the lander). Inputs have no effect until the mission is complete.
- **Emergency stop**: press **B** (or the "Interrupt heartbeat" button) to stop sending heartbeats. One missing
  heartbeat is tolerated, the second one in a row makes the Safety Controller stop the rover. Heartbeats that
  come back later do not release it.
- **New mission**: **N** (or the form under the panel, with a start battery) moves the rover back to the base
  and starts fresh controllers. This is the only way out of an emergency stop or a link failure.

## Controls

| | Keyboard / mouse | Gamepad (standard mapping) | RC transmitter (calibrated) |
| --- | --- | --- | --- |
| throttle, brake, reverse | W / S, ↑ / ↓ | left stick vertical, RT / LT | left stick vertical |
| steer | A / D, ← / → | left stick horizontal | left stick horizontal |
| brake | Space | A / ✕ | |
| boost | Shift | X / □ | |
| look around | left drag, Q / E | right stick (vertical inverted) | right stick (vertical inverted) |
| zoom | scroll | LB / RB, L1 / R1 | |
| reset view | C, F, double click | R3 | |
| hide interface | H | Y / △ | |
| heartbeat on / off | B | | |
| new mission | N | | |
| calibrate a controller | K | | |

The left stick drives on its own, in proportion: forward accelerates, back brakes then reverses, sideways steers.
Triggers are not needed. A device without the standard mapping, such as an ExpressLRS transmitter in joystick
mode, gets only its X / Y axes as the left stick until it is calibrated (K, or the button under the title): let go
of both sticks, then push each stick fully in each direction. The calibration is stored per controller in the
browser. `#gamepad` in the URL opens a panel with the raw axes and buttons.

## Tests

```sh
npm test            # sensors, return rule, inputs (Node), and the bridge against the Core Simulation (Python)
npm run check-runs  # checks the logged missions in logs/missions against A1-A8 and rules 1-3
```

The scripted drives in `test/integration/drive.js` run in the browser, in the running demonstration, with the
real physics and controllers. From the browser console:

```js
const drive = await import('/test/integration/drive.js')
await drive.runAll()
```

Then `npm run check-runs`. Every mission, driven by hand or by script, is logged by the bridge to
`logs/missions/<session>.jsonl` (not committed).

## Code

`src/` follows the structure of folio-2025: a `Game` singleton creates the modules, and each module subscribes
to an ordered `tick` (the order is listed in `Game.js`). The physics runs in fixed steps of 1/120 s.

| Module | Role |
| --- | --- |
| `Mission/Mission.js` | control cycle every 120 physics steps, heartbeat, link to the bridge, new mission |
| `Mission/Sensors.js` | battery (A1) and distance (A2) readings, odometer |
| `Mission/Actuator.js` | carries out `MANUAL`, `RETURN` and `STOP` before every physics step |
| `Mission/ReturnRule.js` | brake, turn towards the base, drive straight, stop in the zone |
| `adapter/controller_bridge.py` | runs the generated controllers and `arbitrate()` from the project, logs every cycle |
| `adapter/check_runs.py` | checks logged missions against the environment assumptions |
| `Physics/Physics.js`, `Physics/PhysicsVehicle.js` | Rapier world (lunar gravity), ray-cast vehicle |
| `Player.js` | the driver's inputs |
| `Inputs/` | keyboard, gamepad (calibration panel, `#gamepad` diagnostics), pointer and wheel |
| `Reveal.js`, `Intro.js`, `Grid.js`, `Overlay.js` | spawn sequence, loading ring, grid, wipe |
| `Rover.js`, `Lander.js`, `Base.js` | the Curiosity model and its status lamp, the LK lander, the base zone |
| `Terrain.js`, `Tracks.js`, `Rocks.js` | Petavius height map with detail near the base, wheel tracks, rocks |
| `Sky.js`, `Lighting.js`, `View.js` | Sun and Earth on a black sky, a single hard light, camera |
| `Interface.js` | panel, operator controls, hints and notices |

The status lamp on the rover's deck follows the Safety Controller's state and flashes when a heartbeat arrives.
It is a visual aid, not part of the modelled system.

## Assets

`static/` holds the prepared web assets. The downloaded originals go in `resources/`, which is not committed:

- `resources/petavius-crater.glb`: Sketchfab, "Moon - Petavius crater", download of the glTF
- `resources/blue-marble-2002.png`: Wikimedia Commons, `Blue_Marble_2002.png`
- `resources/nasa-curiosity-clean.glb`: Sketchfab, "NASA Curiosity (Clean)", download of the glTF
- `resources/lunar-ship-lk-lander.glb`: Sketchfab, "Lunar Ship LK LANDER", download of the glTF

`npm run prepare-assets` turns them into `static/terrain/petavius.glb`, `static/earth/blue-marble.webp`,
`static/rover/curiosity.glb` and `static/lander/lk-lander.glb`.

## Credits

- Engine, spawn sequence, inputs, camera and vehicle physics adapted from
  [folio-2025](https://github.com/brunosimon/folio-2025) by Bruno Simon, MIT
- Rover: [NASA Curiosity (Clean)](https://sketchfab.com/3d-models/nasa-curiosity-clean-0696a383f3e841d2b5c7636ee8a58aba)
  by Thomas Flynn, CC BY 4.0
- Lander: [Lunar Ship LK LANDER](https://sketchfab.com/3d-models/lunar-ship-lk-lander-e8de5a44582d41e99fb1ebeed6664e4d)
  by leopro, CC BY 4.0
- Terrain: [Moon – Petavius crater](https://sketchfab.com/3d-models/moon-petavius-crater-ce9c009b517b421eab8c8429b536382f)
  by Sebastian Sosnowski, CC BY 4.0
- Earth: NASA Blue Marble 2002, public domain

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
