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
`docs/` documentation · `models/` UPPAAL/behavior models · `verification/` queries and verification scripts ·
`generator/` model→code generator · `generated/` generator output (do not edit) · `simulation/` hand-written
environment and runtime integration · `tests/` pytest · `results/` verification/simulation outputs.

## Commands
`make help` · `make setup` · `make check` · `make test` · `make check-model` · `make verify` · `make verify-smoke`

## Environment notes
- Python ≥ 3.10 in `.venv` (created by `make setup`); pytest pinned in `pyproject.toml`.
- `verifyta` is located via `$VERIFYTA` or `PATH`; never hardcode machine-specific paths in tracked files.
- UPPAAL 5.0.0 macOS `verifyta` is an x86_64 binary (runs via Rosetta 2 on Apple Silicon) and needs an academic license.

## Current stage
Stage 01 — Requirements Engineering: completed (documentation in `docs/`; the execution semantics and
event priorities are authoritative in `docs/interfaces.md`).
Stage 02 — Formal Modeling: completed. `models/lunar_rover.xml` is the single source
of truth for MC and SC (code generation reads it in Stage 04); `docs/models.md` explains it, and
`tests/test_model.py` keeps its diagrams structurally identical to the model; `tests/test_codegen_feasibility.py`
shows MC/SC can be generated from it and reproduce S1–S11 (feasibility only, not the Stage 04 generator).
Stage 03 — Formal Verification: completed. Queries E1–E7 (properties) and P1–P7 (reachability) in
`verification/lunar_rover.q`; `make verify` runs them on the model (all satisfied) and on the faulty variant
`models/lunar_rover_faulty.xml` (only E2, E5 violated; counterexamples in `results/verification-faulty.log`).
`docs/verification.md` explains results and limits. Next: Stage 04 — Code Generation, not started.
Generator and simulation do not exist yet.
