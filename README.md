# embeddedSystems_lunar-rover

A university project for the Embedded Systems course at HWR Berlin (winter semester 2026/27). We built the control
software for a lunar rover using model-driven engineering: the behaviour is first described as a model and checked,
and the program code is then generated from the model automatically.

The rover is driven freely by a person. The control software watches two things. Every second it compares the battery
level with the distance to the base and brings the rover back on its own before the energy runs short or the rover
leaves the allowed area. It also expects a sign of life (a "heartbeat") from the sensor system every second. If none
arrives for 3 seconds, it stops the rover for good.

The work follows the steps the assignment asks for: use case, requirements, models, formal verification with UPPAAL,
code generation with itemis CREATE, and a simulation in Python. The official assignment is
`reference/assignment.pdf`. `reference/reference.pdf` is another team's presentation that we used only for orientation.

## Where to start reading

The documentation is in German and lives in `docs/`. Start with
[docs/README.md](docs/README.md). It explains the project in plain language, includes a 30-minute quick-start reading
guide for teammates, and links to the five chapters following `reference/assignment.pdf` (`01_use_case_und_anforderungen.md`
through `05_simulation_und_validierung.md`).

## Status

All steps of the assignment are done: requirements, models, verification, code generation, simulation and
validation. The interactive 3D lunar rover demonstration is also integrated in [`demo/`](demo/README.md) and runs
the unmodified generated controllers from `generated/` in the loop via a Python bridge. The assignment does not
require a 3D world, so all formal verification and validation results come from the UPPAAL model and the Python
core simulation. A work-in-progress prototype of the German final presentation lives in `presentation/`.

## Technology stack

Python 3 (standard library), UPPAAL / `verifyta`, itemis CREATE (statecharts, Python code generation), JSON, pytest,
Mermaid, Make, Git; Node.js, Vite, Three.js and Rapier3D for the 3D demo in `demo/`; Node.js and Playwright for the
HTML/SVG-to-PDF presentation generator in `presentation/`.

## Directory structure

```
reference/      official assignment + reference presentation (PDF)
docs/           project documentation
models/uppaal/  UPPAAL verification models (verified source of truth + two faulty variants)
models/itemis/  itemis CREATE project lunar_rover (.project, .ysc, .sgen)
verification/   verification queries and scripts (smoke/ = infrastructure check only)
generator/      headless start of the itemis CREATE code generator (run_scc.py)
generated/      generated controller code (never edit by hand)
simulation/     hand-written environment simulation and runtime integration
tests/          pytest test suite
results/        verification and simulation outputs
demo/           interactive 3D lunar rover demo (Three.js, Rapier3D, Python controller bridge)
presentation/   final presentation prototype (HTML/CSS/SVG -> PDF build, WIP)
```

## Prerequisites

- macOS or Linux with Git and GNU Make
- Python ≥ 3.10 (pytest 9 requires it; on macOS the system `python3` 3.9 is too old, e.g. use Homebrew Python)
- UPPAAL 5.0.0 with a valid academic license (see below)
- itemis CREATE 5.6.3 with a license (only to regenerate `generated/`; the generated code itself needs only Python)
- Node.js 20.19+ or 22.12+ (only for the 3D demo in `demo/` and rebuilding the PDF in `presentation/`)

## Setup

```sh
make setup      # creates .venv and installs pinned dev dependencies (pytest)
make check      # prints tool versions, fails if something is missing
make test       # runs pytest
make verify-smoke
```

`make setup` picks the newest `python3.1x` (≥ 3.10) on `PATH`; override with `make setup PYTHON=/path/to/python3`.

### UPPAAL / verifyta

1. Download UPPAAL 5.0.0 from <https://uppaal.org/downloads/> (macOS: `UPPAAL-5.0.0-app.zip`), unzip,
   move `UPPAAL-5.0.0.app` to `/Applications`. If Gatekeeper blocks the GUI, use *Open Anyway* in
   System Settings → Privacy & Security (do not "Move to Bin").
2. On Apple Silicon, the bundled `verifyta` is an x86_64 binary and requires Rosetta 2
   (`softwareupdate --install-rosetta`).
3. Make `verifyta` reachable, either on `PATH`, e.g.
   `ln -s /Applications/UPPAAL-5.0.0.app/Contents/Resources/uppaal/bin/verifyta ~/.local/bin/verifyta`,
   or per call: `make verify-smoke VERIFYTA=/path/to/verifyta`.
4. Register for a free academic license at <https://uppaal.veriaal.dk/academic.html>, then activate
   it (needs Internet access): `verifyta --lease 168 --key YOUR_LICENSE_KEY`.
   License/lease files are stored in `~/.config/uppaal` and must never be committed.

## Make commands

| Command | What it does |
|---|---|
| `make help` | Lists the commands. |
| `make setup` | Creates the Python environment `.venv` and installs pytest. |
| `make check` | Shows the versions of Python, pytest, Git, Make and verifyta and checks that the reference PDFs exist. It does not check the UPPAAL license. |
| `make test` | Runs all automatic tests. They need neither UPPAAL nor itemis CREATE; the one test that regenerates code is skipped if itemis CREATE is missing. |
| `make check-model` | Lets UPPAAL read the model and report errors, without checking any property. Output: `results/model-check.log`. |
| `make verify` | Checks all properties in `verification/lunar_rover.q` on the model and on the two deliberately faulty models. Fails if any result differs from what is expected. Output: `results/verification*.log`, including counterexamples. Takes about a minute. |
| `make generate` | Regenerates the controller code in `generated/` from the statecharts, without opening itemis CREATE. Set `ITEMIS_CREATE_APP` if the app is not in `/Applications`. |
| `make simulate` | Runs the 13 simulation scenarios with the generated code and checks every second. Output: `results/simulation.log` and `results/simulation.json`. |
| `make model-change-demo` | Changes the heartbeat timeout from 3 to 4 seconds in a temporary copy, then verifies, regenerates and repeats the affected scenarios. Output: `results/model-change.log`. |
| `make verify-smoke` | Runs UPPAAL on a tiny test model to check that the installation and license work. It says nothing about the rover. |

## 3D demo

The `demo/` folder contains an interactive 3D lunar surface simulation (Petavius crater, Curiosity rover, LK lander)
that runs the unmodified generated controllers in `generated/` once per simulated second through
`demo/adapter/controller_bridge.py`:

```sh
cd demo
npm install
npm run dev         # opens http://localhost:5173 with the controller bridge running
npm test            # Node unit tests + Python bridge parity tests against S1-S13
npm run check-runs  # checks logged missions in demo/logs/missions/ against assumptions A1-A8
```

See [demo/README.md](demo/README.md) for controls and options, and [demo/docs/integration.md](demo/docs/integration.md)
for integration details (German).

## Presentation (prototype)

The `presentation/` folder contains a work-in-progress prototype of the German final presentation generated from
HTML/CSS/SVG via Playwright Chromium ([`presentation/Lunar_Rover_Abschlusspraesentation.pdf`](presentation/Lunar_Rover_Abschlusspraesentation.pdf)):

```sh
npm ci --prefix presentation
npx --prefix presentation playwright install chromium  # once per machine
node presentation/src/build.mjs                        # rebuilds presentation/Lunar_Rover_Abschlusspraesentation.pdf
```

## Known limitations

- The `verifyta` 5.0.0 build for macOS is x86_64 only, so it runs through Rosetta 2 on Apple Silicon.
- `verifyta` verifies only with an activated academic license, which is a per-user setup step (see above).
  The license is bound to the computer for the lease period (`--lease` hours, default 48) and then renewed
  over the Internet. If verification fails after the lease ends, check the Internet connection first.
- The smoke model is for checking the toolchain only and has nothing to do with rover behavior.
- The `scc` launcher shipped with itemis CREATE 5.6.3 for macOS crashes (it references an Equinox launcher and an
  x86_64 JRE missing from the arm64 bundle); `generator/run_scc.py` starts the same official generator with a
  working launcher configuration.
- itemis CREATE currently runs with a trial license that expires on 2027-01-02.
