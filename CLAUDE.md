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
environment and runtime integration · `tests/` pytest · `results/` verification/simulation outputs.

## Commands
`make help` · `make setup` · `make check` · `make test` · `make check-model` · `make verify` · `make verify-smoke` · `make generate` · `make simulate` · `make model-change-demo`

## Environment notes
- Python ≥ 3.10 in `.venv` (created by `make setup`); pytest pinned in `pyproject.toml`.
- `verifyta` is located via `$VERIFYTA` or `PATH`; never hardcode machine-specific paths in tracked files.
- UPPAAL 5.0.0 macOS `verifyta` is an x86_64 binary (runs via Rosetta 2 on Apple Silicon) and needs an academic license.
- itemis CREATE 5.6.3 is located via `$ITEMIS_CREATE_APP` or `/Applications/itemis CREATE.app`; its shipped macOS `scc`
  crashes, so headless generation goes through `generator/run_scc.py` (`make generate`).

## Current stage
Stage 01 — Requirements Engineering: completed (documentation in `docs/`; the execution semantics and
event priorities are authoritative in `docs/interfaces.md`).
Stage 02 — Formal Modeling: completed. `models/uppaal/lunar_rover.xml` is the single source
of truth for MC and SC (Stage 04 transfers it one-to-one into itemis CREATE statecharts); `docs/models.md` explains it, and
`tests/test_model.py` keeps its diagrams structurally identical to the model; `tests/test_codegen_feasibility.py`
shows MC/SC can be generated from it and reproduce S1–S11 (feasibility only, not the Stage 04 generator).
Stage 03 — Formal Verification: completed. Queries E1–E7 (properties) and P1–P7 (reachability) in
`verification/lunar_rover.q`; `make verify` runs them on the model (all satisfied) and on the faulty variant
`models/uppaal/lunar_rover_faulty.xml` (only E2, E5 violated; counterexamples in `results/verification-faulty.log`).
`docs/verification.md` explains results and limits.
Stage 04 — Code Generation: completed, approved 2026-12-03 (headless and GUI generation verified).
Eclipse/itemis CREATE project `lunar_rover` in `models/itemis/` (`.project` links its folder `generated` to
`<repo>/generated`): statecharts `mission_controller.ysc` (4 states) and `safety_controller.ysc` (3 states),
one-to-one transfers of the UPPAAL templates; `lunar_rover.sgen` drives the official `create::python` generator (GUI:
Generate Code Artifacts; headless: `make generate`). The UPPAAL model stays the verified source of truth;
`tests/test_itemis_codegen.py` checks statecharts == UPPAAL templates, S1–S11, per-second equality with the UPPAAL
controllers, and byte-identical regeneration. Arbitration stays a stateless function (not a statechart; not generated
by itemis), to be implemented in the runtime integration. After a headless (CDT) import into a workspace, run Project
→ Clean once so the Xtext index resolves the .sgen references. `docs/codegen.md` explains it.
Stage 05 — Simulation & Validation: completed. Hand-written runtime integration (`arbitrate()`, `RoverEnvironment`,
1 s cycle) in `simulation/runtime.py` drives the unmodified generated controllers in `generated/`. `simulation/scenarios.py`
and `simulation/run_scenarios.py` (`make simulate`) execute and assert S1–S11 and Requirements 1–10 at every second,
logging to `results/simulation.log` and `results/simulation.json`. `simulation/demo_model_change.py` (`make model-change-demo`)
demonstrates the full MDE chain on `WATCHDOG_TIMEOUT: 3 → 4` (UPPAAL + itemis CREATE + simulation) in `results/model-change.log`.
`docs/simulation.md` documents runtime mapping, dynamics, scenario results, the compact traceability table, and the
model-change demonstration; `tests/test_simulation.py` verifies all scenarios, negative mutation checks, and log consistency.
