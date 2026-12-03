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

**Stage 02 — Formal Modeling: completed.** The UPPAAL model `models/lunar_rover.xml`
(Mission Controller, Safety Controller, environment) is explained, with statecharts and traceability, in
`docs/models.md` (German).

**Stage 03 — Formal Verification: completed.** `make verify` checks 7 properties (E1–E7: deadlock freedom, safety,
time bound, progress) and 7 reachability checks (P1–P7) from `verification/lunar_rover.q` with `verifyta`; all are
satisfied. The faulty variant `models/lunar_rover_faulty.xml` (arbitration without the safety check) violates E2 and
E5, and its counterexamples are logged. Results, counterexample and limits are explained in `docs/verification.md`
(German). **Next: Stage 04 — Code Generation (not started).** No generator, generated code or simulation exist yet.

Stage 00 toolchain status (2026-12-03, macOS on Apple Silicon, UPPAAL 5.0.0 with an activated academic license):
`make check`, `make test` and `make verify-smoke` all pass. The smoke run gave the expected outcomes
`[True, True, True, False]`. This shows only that the toolchain works and says nothing about rover behavior.

## Technology stack

Python 3 (standard library), UPPAAL / `verifyta`, JSON, pytest, Mermaid, Make, Git.

## Directory structure

```
reference/      official assignment + reference presentation (PDF)
docs/           project documentation
models/         behavioral / timed-automata models (source of truth)
verification/   verification queries and scripts (smoke/ = infrastructure check only)
generator/      model → controller code generator
generated/      generated controller code — never edit by hand
simulation/     hand-written environment simulation and runtime integration
tests/          pytest test suite
results/        verification and simulation outputs
```

## Prerequisites

- macOS or Linux with Git and GNU Make
- Python ≥ 3.10 (pytest 9 requires it; on macOS the system `python3` 3.9 is too old, e.g. use Homebrew Python)
- UPPAAL 5.0.0 with a valid **academic license** (see below)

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
| `make test` | Run the pytest suite (infrastructure tests, structural model tests, code-generation feasibility check, consistency of the verification artifacts; no verifyta needed) |
| `make check-model` | Let `verifyta` parse and type-check `models/lunar_rover.xml` without verifying any property; output goes to `results/model-check.log` (with the model's SHA-256). Fails on any error or warning. |
| `make verify` | Verify all properties of `verification/lunar_rover.q` with `verifyta` on the rover model (all must hold) and on the faulty variant (exactly E2 and E5 must fail; shortest counterexamples recorded). Output goes to `results/verification.log` and `results/verification-faulty.log`. Fails on any deviation. |
| `make verify-smoke` | Run real `verifyta` on a generic smoke model (`verification/smoke/`) and compare query outcomes to the expected ones; output goes to `results/verification-smoke.log`. Fails if verifyta is unlicensed or any result differs. |

## Known limitations

- The `verifyta` 5.0.0 build for macOS is x86_64 only, so it runs through Rosetta 2 on Apple Silicon.
- `verifyta` verifies only with an activated academic license, which is a per-user setup step (see above).
  The license is bound to the computer for the lease period (`--lease` hours, default 48) and then renewed
  over the Internet. If verification fails after the lease ends, check the Internet connection first.
- The smoke model is for checking the toolchain only and has nothing to do with rover behavior.
