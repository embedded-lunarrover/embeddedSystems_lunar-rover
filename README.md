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

**Stage 03 — Formal Verification: completed.** `make verify` checks 7 properties (E1–E7: deadlock freedom, safety,
time bound, progress) and 7 reachability checks (P1–P7) from `verification/lunar_rover.q` with `verifyta`; all are
satisfied. The faulty variant `models/uppaal/lunar_rover_faulty.xml` (arbitration without the safety check) violates E2 and
E5, and its counterexamples are logged. Results, counterexample and limits are explained in `docs/verification.md`
(German).

**Stage 04 — Code Generation: completed (approved 2026-12-03).** The two controllers are itemis CREATE statecharts
(`models/itemis/mission_controller.ysc`, `models/itemis/safety_controller.ysc`), transferred one-to-one from the UPPAAL model. The
official itemis CREATE Python generator turns them into `generated/` (`make generate`, or one click in the itemis
CREATE GUI). `tests/test_itemis_codegen.py` checks that the statecharts equal the UPPAAL templates, that the generated
code reproduces S1–S11 and matches the UPPAAL controllers second by second, and that regeneration gives identical
code. Generation was checked headless and with one click in the itemis CREATE GUI; both give identical code.
Details in `docs/codegen.md` (German).

**Stage 05 — Simulation & Validation: completed.** Hand-written closed-loop environment simulation and stateless
`arbitrate()` runtime integration in `simulation/` drive the unmodified generated controllers in `generated/`.
`make simulate` runs all 11 scenarios (`S1`–`S11`), checks every requirement (1–10) at every second, and logs full
traces to `results/simulation.log` and `results/simulation.json`. `make model-change-demo` demonstrates the complete
MDE chain on `WATCHDOG_TIMEOUT: 3 → 4` (UPPAAL re-verification, itemis CREATE regeneration, and affected simulation
runs) in `results/model-change.log`. Details, traceability table, and limits are documented in `docs/simulation.md`
(German).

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
models/uppaal/  UPPAAL verification models (verified source of truth + faulty variant)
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
| `make verify` | Verify all properties of `verification/lunar_rover.q` with `verifyta` on the rover model (all must hold) and on the faulty variant (exactly E2 and E5 must fail; shortest counterexamples recorded). Output goes to `results/verification.log` and `results/verification-faulty.log`. Fails on any deviation. |
| `make generate` | Regenerate `generated/` from `models/itemis/*.ysc` with the official itemis CREATE Python generator, without GUI (`generator/run_scc.py`; set `ITEMIS_CREATE_APP` if the app is not in `/Applications`). Fails if generation fails. |
| `make simulate` | Run closed-loop validation scenarios `S1`–`S11` against `generated/` (`simulation/run_scenarios.py`) and write `results/simulation.log` and `results/simulation.json`. Fails on any assertion mismatch. |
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
