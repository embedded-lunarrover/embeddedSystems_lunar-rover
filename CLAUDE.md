# CLAUDE.md — embeddedSystems_lunar-rover

University Embedded Systems project (HWR Berlin, WS 2026/27): an autonomous lunar rover
built with Model-Driven Engineering. Chain: use case → requirements → models →
verification (UPPAAL) → code generation → simulation. Goal: the simplest technically
correct V1 (MVP) that meets every mandatory requirement, extensible to V2/V3 later.

## Sources of truth
- `reference/assignment.pdf` — the official assignment; the **only** normative source of mandatory requirements.
- `reference/reference.pdf` — another team's presentation; supporting material only, never normative.

## Permanent engineering rules
1. The official university assignment is the primary source of mandatory requirements.
2. The reference presentation is supporting material, not a normative specification.
3. Follow Model-Driven Engineering: requirements → models → verification → generation → simulation.
4. Prioritize minimal technical complexity.
5. Formal models are the source of truth for generated controllers.
6. Never edit generated controller code (`generated/`) by hand; change the model or generator and regenerate.
7. Maintain traceability between requirement IDs, models, verification queries, generated code and tests.
8. Never fabricate verification results, test results or implementation progress. An aborted or undecided run is not evidence.
9. Keep V2/V3 extensions possible, but do not implement them prematurely.
10. Avoid unnecessary abstractions and dependencies (Python standard library first; no Docker, ROS, databases or web frameworks).
11. Do not start the next major development stage without explicit user approval.
12. Clearly separate verified facts from assumptions and design decisions.
13. Never overwrite or delete existing user work without authorization.

## Layout
`docs/` documentation · `models/uppaal/` UPPAAL models · `models/itemis/` itemis CREATE statecharts & `.sgen` · `verification/` queries and verification scripts ·
`generator/` model→code generator · `generated/` generator output (do not edit) · `simulation/` hand-written
environment and runtime integration · `tests/` pytest · `results/` verification/simulation outputs · `demo/` interactive 3D world (Vite/Three.js/Rapier3D + Python controller bridge).

## Commands
`make help` · `make setup` · `make check` · `make test` · `make check-model` · `make verify` · `make verify-smoke` · `make generate` · `make simulate` · `make model-change-demo`

## Environment notes
- Python ≥ 3.10 in `.venv` (created by `make setup`); pytest pinned in `pyproject.toml`.
- `verifyta` is located via `$VERIFYTA` or `PATH`; never hardcode machine-specific paths in tracked files.
- UPPAAL 5.0.0 macOS `verifyta` is an x86_64 binary (runs via Rosetta 2 on Apple Silicon) and needs an academic license.
- itemis CREATE 5.6.3 is located via `$ITEMIS_CREATE_APP` or `/Applications/itemis CREATE.app`; its shipped macOS `scc`
  crashes, so headless generation goes through `generator/run_scc.py` (`make generate`).

## Current stage
Stage 01 — Requirements Engineering: completed (`docs/01_use_case_und_anforderungen.md`).
Stage 02 — Formal Modeling (V2): completed. `models/uppaal/lunar_rover.xml` is the single source of truth for MC
(IDLE, EXPLORING, RETURNING, COMPLETED; inputs battery and distance; return when battery <= distance + 2 or distance >=
AREA_LIMIT; requests STOP/MANUAL/RETURN) and SC (INIT, OPERATIONAL, EMERGENCY_STOP; unchanged from V1), with the
environment templates ClockAndHeartbeat and RoverPhysics (three movement rules, progress assumption).
`docs/02_architektur_und_modelle.md` explains architecture, statecharts, execution semantics, UPPAAL model and mapping;
`tests/test_model.py` checks model structure and doc consistency; `tests/test_codegen_feasibility.py` shows MC/SC can
be translated from it and reproduce S1–S13 (feasibility only, not the Stage 04 generator).
Stage 03 — Formal Verification (V2): completed. Properties E1–E8, reachability checks P1–P10 and the necessity check N1
in `verification/lunar_rover.q`; `make verify` runs them on the model (all E and P satisfied, N1 not satisfied as
expected) and on two faulty variants: `models/uppaal/lunar_rover_faulty.xml` (arbitration without safety check; E2, E6
violated) and `models/uppaal/lunar_rover_faulty_return.xml` (MC returns one second too late; E3, E4, E5 violated);
logs with model/query SHA-256 in `results/verification*.log`. `docs/03_verifikation.md` explains results and limits.
Stage 04 — Code Generation (V2): completed, approved 2026-12-04 (V2 generated headless; GUI generation checked in V1
with the unchanged `.sgen`). Eclipse/itemis CREATE project `lunar_rover` in `models/itemis/` (`.project` links its
folder `generated` to `<repo>/generated`): statecharts `mission_controller.ysc` (4 states) and `safety_controller.ysc`
(3 states), one-to-one transfers of the UPPAAL templates; `lunar_rover.sgen` drives the official `create::python`
generator (GUI: Generate Code Artifacts; headless: `make generate`). The UPPAAL model stays the verified source of truth.
itemis CREATE writes the constant RETURN as `RETURN_VARIABLE` (Python keyword); only the hand-written
`simulation/controllers.py` knows that name. It wraps the generated MC/SC (inputs, outputs, states) and holds
`arbitrate()`, a stateless function (not a statechart; not generated by itemis). `tests/test_itemis_codegen.py` checks
statecharts == UPPAAL templates, generated classes == statecharts, every MC step for all battery/distance values,
boundary cases, the watchdog boundary, S1–S13, per-second equality with the UPPAAL controllers, and byte-identical
regeneration. After a headless (CDT) import into a workspace, run Project → Clean once so the Xtext index resolves the
.sgen references. `docs/04_codegenerierung.md` explains it.
Stage 05 — Core Simulation & Validation (V2): completed (`docs/05_simulation_und_validierung.md`). `simulation/runtime.py`
(`RoverEnvironment`, `run_simulation`, 1 s cycle) drives the unmodified generated controllers via
`simulation/controllers.py` (wrappers accept another generated class for the model-change demo); it contains no MC/SC
logic. Core environment: integer battery and distance, no overrun, driver inputs HALT/WEG/HIN act only under MANUAL,
RETURN moves toward the base, STOP stands, no distance limit in the environment. `simulation/scenarios.py` holds S1–S13
and checks R1–R12 each second against the documented WATCHDOG_TIMEOUT = 3 (not the generated constant); `make simulate`
writes `results/simulation.{log,json}`. `make model-change-demo` repeats the chain for `WATCHDOG_TIMEOUT: 3 → 4` in a
temp directory (E/P satisfied, N1 not satisfied, one-line SC diff, S4–S9/S11 pass, six unaffected scenarios identical,
baseline hashes unchanged) → `results/model-change.log`. The Stage 02 reference cycle (`tests/test_codegen_feasibility.py::run`)
logs watchdog_counter before the SC step, so all trace columns are compared.
3D demonstration (`demo/`): interactive Three.js + Rapier3D world whose Vite middleware spawns `demo/adapter/controller_bridge.py`, calling `simulation/controllers.py` → `generated/` every simulated second (120 physics steps).
Documentation index: `docs/README.md` (`docs/01_use_case_und_anforderungen.md` .. `docs/05_simulation_und_validierung.md` + `docs/images/`).