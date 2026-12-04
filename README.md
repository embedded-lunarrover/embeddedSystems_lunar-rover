# embeddedSystems_lunar-rover

University Embedded Systems project (HWR Berlin, WS 2026/27) applying **Model-Driven Engineering**
to an autonomous lunar rover. The planned chain is:

use case → requirements → behavioral models → formal verification (UPPAAL) → automatic controller
code generation → simulation.

The mandatory requirements come from the official assignment (`reference/assignment.pdf`).
`reference/reference.pdf` is another team's presentation and serves only as supporting material.

## Current stage

**Stage 01 — Requirements Engineering: completed.** The V1 requirements documentation is in `docs/`:
use case, system boundary, architecture, requirements, assumptions, interfaces and execution semantics, and
scenarios.

**Stage 02 — Formal Modeling: completed.** The UPPAAL model `models/uppaal/lunar_rover.xml`
(Mission Controller, Safety Controller, environment) is explained, with statecharts and traceability, in
`docs/models.md` (German).

**Stage 03 — Formal Verification (V2).** `make verify` checks 8 properties (E1–E8: deadlock freedom, safety
arbitration, mission flow, area, energy reserve, exact watchdog time bound, no false alarm, progress), 10 reachability
checks (P1–P10) and one necessity check (N1: progress fails without assumption A8) from `verification/lunar_rover.q`
with `verifyta`. On the model all E and P queries are satisfied and N1 is not. Two faulty variants, each with exactly
one error, are detected: `models/uppaal/lunar_rover_faulty.xml` (arbitration without the safety check) violates E2 and
E6, `models/uppaal/lunar_rover_faulty_return.xml` (the Mission Controller returns one second too late) violates E3,
E4 and E5; their counterexamples are logged. Results, assumptions and limits are explained in `docs/verification.md`
(German).

**Stage 04 — Code Generation (V2).** The two controllers are itemis CREATE statecharts
(`models/itemis/mission_controller.ysc`, `models/itemis/safety_controller.ysc`), transferred one-to-one from the UPPAAL model. The
official itemis CREATE Python generator turns them into `generated/` (`make generate`, or one click in the itemis
CREATE GUI). The hand-written `simulation/controllers.py` connects the generated code (inputs, outputs, the generated
name `RETURN_VARIABLE` for `RETURN`) and contains the stateless `arbitrate()`. `tests/test_itemis_codegen.py` checks
that the statecharts equal the UPPAAL templates and the generated classes equal the statecharts, that the generated
Mission Controller matches the UPPAAL one for every state and every battery/distance value, the watchdog boundary,
S1–S13, per-second equality with the UPPAAL controllers, and that regeneration gives identical code. V2 generation was
checked headless; the GUI run was checked in V1 with an unchanged `.sgen`. Details in `docs/codegen.md` (German).

**Stage 05 — Core Simulation (V2).** The hand-written core simulation in `simulation/runtime.py` drives the unmodified
generated controllers through `simulation/controllers.py`, one cycle per simulated second. Its environment tracks
battery and distance as integers, executes `STOP`, `MANUAL` (scripted driver input `HALT`, `WEG`, `HIN`) and `RETURN`,
and drops the heartbeats each scenario specifies; it contains no controller logic. `make simulate` runs all 13
scenarios (`S1`–`S13`), checks the scenario expectations and the acceptance criteria of R1–R12 at every second, and
logs full traces to `results/simulation.log` and `results/simulation.json`. `make model-change-demo` repeats the
chain for `WATCHDOG_TIMEOUT: 3 → 4` (UPPAAL re-verification, itemis CREATE regeneration, affected scenarios) in a
temporary directory and records it in `results/model-change.log`. Details in `docs/simulation.md` (German).

**Stage 06 — Validation (V2).** `docs/validation.md` (German) compares the expected behavior from the requirements
and scenarios with the generated controllers in the core simulation, lists the results of S1–S13, and contains the
traceability matrix for R1–R12 (model location, UPPAAL query, generated code, scenarios and tests, result). The
scenario checks take the watchdog timeout from `docs/assumptions.md`, not from the code under test. The model-change
demonstration now checks fixed expectations for the seven affected scenarios, the exact one-line code diff, identical
logs for the six unaffected scenarios, and that the baseline files are unchanged afterwards. The 3D world is not
part of this validation.

Stage 00 toolchain status (2026-12-03, macOS on Apple Silicon, UPPAAL 5.0.0 with an activated academic license):
`make check`, `make test` and `make verify-smoke` all pass. The smoke run gave the expected outcomes
`[True, True, True, False]`. This shows only that the toolchain works and says nothing about rover behavior.

## Technology stack

Python 3 (standard library), UPPAAL / `verifyta`, itemis CREATE (statecharts, Python code generation), JSON, pytest,
Mermaid, Make, Git.

## Directory structure

```
reference/      official assignment + reference presentation (PDF)
docs/           project documentation
models/uppaal/  UPPAAL verification models (verified source of truth + two faulty variants)
models/itemis/  itemis CREATE project lunar_rover (.project, .ysc, .sgen)
verification/   verification queries and scripts (smoke/ = infrastructure check only)
generator/      headless start of the itemis CREATE code generator (run_scc.py)
generated/      generated controller code — never edit by hand
simulation/     hand-written environment simulation and runtime integration
tests/          pytest test suite
results/        verification and simulation outputs
```

## Prerequisites

- macOS or Linux with Git and GNU Make
- Python ≥ 3.10 (pytest 9 requires it; on macOS the system `python3` 3.9 is too old, e.g. use Homebrew Python)
- UPPAAL 5.0.0 with a valid **academic license** (see below)
- itemis CREATE 5.6.3 with a license (only to regenerate `generated/`; the generated code itself needs only Python)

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

| Command | Purpose |
|---|---|
| `make help` | List commands |
| `make setup` | Create `.venv`, install pytest |
| `make check` | Show versions of Python, pytest, Git, Make, verifyta and check the reference PDFs (only checks that tools are present and run; it does not test the license) |
| `make test` | Run the pytest suite (infrastructure tests, structural model tests, code-generation feasibility check, consistency of the verification artifacts, itemis statecharts and generated code; no verifyta needed; the regeneration check is skipped without itemis CREATE) |
| `make check-model` | Let `verifyta` parse and type-check `models/uppaal/lunar_rover.xml` without verifying any property; output goes to `results/model-check.log` (with the model's SHA-256). Fails on any error or warning. |
| `make verify` | Verify all queries of `verification/lunar_rover.q` with `verifyta` on the rover model (all E and P must hold, N1 must fail) and on the two faulty variants (exactly the documented queries must fail; shortest counterexamples recorded). Output goes to `results/verification.log`, `results/verification-faulty.log` and `results/verification-faulty-return.log`. Fails on any deviation. |
| `make generate` | Regenerate `generated/` from `models/itemis/*.ysc` with the official itemis CREATE Python generator, without GUI (`generator/run_scc.py`; set `ITEMIS_CREATE_APP` if the app is not in `/Applications`). Fails if generation fails. |
| `make simulate` | Run the core simulation scenarios `S1`–`S13` against `generated/` (`simulation/run_scenarios.py`) and write `results/simulation.log` and `results/simulation.json`. Fails on any assertion mismatch. |
| `make model-change-demo` | Re-run the full MDE chain (`WATCHDOG_TIMEOUT: 3 → 4`) in an isolated temp workspace using real `verifyta`, itemis CREATE, and closed-loop simulation (`simulation/demo_model_change.py`); writes `results/model-change.log`. |
| `make verify-smoke` | Run real `verifyta` on a generic smoke model (`verification/smoke/`) and compare query outcomes to the expected ones; output goes to `results/verification-smoke.log`. Fails if verifyta is unlicensed or any result differs. |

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
