"""Stage 03 formal verification of the rover model with UPPAAL verifyta.

Runs every query of verification/lunar_rover.q with the real verifyta
1. on the approved model models/uppaal/lunar_rover.xml: every E and P query must be
   satisfied, every N query (necessity of an assumption) must NOT be satisfied;
2. on two faulty variants, each the approved model with exactly one error:
   models/uppaal/lunar_rover_faulty.xml (arbitration without the safety check) and
   models/uppaal/lunar_rover_faulty_return.xml (the MC returns one second too late).
   Exactly the queries in VARIANTS must fail, all others behave as in the approved model.
The shortest counterexample is recorded for each query in the last column of VARIANTS.

Each run is logged in results/ with the verifyta version, the command, the
SHA-256 of model and query file, and the full verifyta output. A missing tool,
a parse error, an aborted run or any outcome that differs from the expectation
makes the script fail. Never fakes a result.
"""

from __future__ import annotations

import datetime as _dt
import hashlib
import re
import subprocess
import sys
from pathlib import Path

from verify_smoke import ROOT, find_verifyta

QUERIES = ROOT / "verification" / "lunar_rover.q"
MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
FAULTY = ROOT / "models" / "uppaal" / "lunar_rover_faulty.xml"
FAULTY_RETURN = ROOT / "models" / "uppaal" / "lunar_rover_faulty_return.xml"

# (model, log, queries that must be violated besides the N queries, queries whose counterexample is recorded)
# docs/verification.md explains every entry.
VARIANTS = (
    (MODEL, ROOT / "results" / "verification.log", (), ("N1",)),
    (FAULTY, ROOT / "results" / "verification-faulty.log", ("E2", "E6", "P5"), ("E2", "E6")),
    (FAULTY_RETURN, ROOT / "results" / "verification-faulty-return.log", ("E3", "E4", "E5", "P3"), ("E4", "E5")),
)

ID_RE = re.compile(r"^/\*\s*([EPN]\d+)\b", re.M)
RESULT_RE = re.compile(r"-- Formula (is NOT|is|MAY be|MAY NOT be) satisfied")
OUTCOME = {"is": "satisfied", "is NOT": "NOT satisfied"}  # anything else is no proof


def _rel(path: Path) -> str:
    return str(path.relative_to(ROOT))


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _run(verifyta: str, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run([verifyta, *args], capture_output=True, text=True, cwd=ROOT)


def _check(verifyta, version_line, ids, model, expected, log, extra=()):
    """Verify all queries on one model, compare with `expected` and write the log."""
    args = ["-q", "-s", _rel(model), _rel(QUERIES)]
    proc = _run(verifyta, *args)
    found = [OUTCOME.get(m.group(1), "UNDECIDED") for m in RESULT_RE.finditer(proc.stdout)]
    observed = dict(zip(ids, found)) if len(found) == len(ids) else {}
    ok = proc.returncode == 0 and observed == expected
    rows = [f"{i}: expected {expected[i]}, observed {observed.get(i, 'missing')}" for i in ids]
    traces = []
    for title, extra_args in extra:  # counterexamples: violated again and a trace is shown
        trace = _run(verifyta, *extra_args)
        generated = (trace.returncode == 0 and "Formula is NOT satisfied" in trace.stdout
                     and "State:" in trace.stdout)
        ok = ok and generated
        rows.append(f"{title}: {'generated' if generated else 'MISSING'}")
        traces += [f"--- {title} ---", f"command: verifyta {' '.join(extra_args)}",
                   (trace.stdout + trace.stderr).strip()]

    lines = [
        f"# verifyta verification of {_rel(model)}: {'PASS' if ok else 'FAIL'}"
        " (PASS = every result below is as expected)",
        f"timestamp: {_dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
        f"model: {_rel(model)}",
        f"model sha256: {_sha256(model)}",
        f"queries: {_rel(QUERIES)}",
        f"queries sha256: {_sha256(QUERIES)}",
        f"command: verifyta {' '.join(args)}",
        f"exit code: {proc.returncode}",
        "--- verifyta version ---",
        *(version_line or ["(no version output)"]),
        "--- results ---",
        *rows,
        "--- verifyta output ---",
        (proc.stdout + proc.stderr).strip() or "(none)",
        *traces,
    ]
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_text("\n".join(lines) + "\n")

    print(f"{_rel(model)}: {'PASS' if ok else 'FAIL'}")
    for row in rows:
        print("  " + row)
    if proc.returncode != 0:
        print((proc.stdout + proc.stderr).strip())
    print(f"  log: {_rel(log)}")
    return ok


def main() -> int:
    verifyta = find_verifyta()
    if verifyta is None:
        print("FAIL: verifyta not found (set VERIFYTA or add it to PATH).")
        return 2

    version = _run(verifyta, "--version")
    # First line only; later lines name the license holder and are not logged.
    version_line = (version.stdout + version.stderr).strip().splitlines()[:1]
    ids = ID_RE.findall(QUERIES.read_text())

    ok = True
    for model, log, violated, traced in VARIANTS:
        expected = {i: "NOT satisfied" if i in violated or i.startswith("N") else "satisfied" for i in ids}
        # -t 1: shortest trace; --query-index counts from 0.
        traces = [(f"shortest counterexample for {i}",
                   ["-q", "-s", "-t", "1", "--query-index", str(ids.index(i)), _rel(model), _rel(QUERIES)])
                  for i in traced]
        ok &= _check(verifyta, version_line, ids, model, expected, log, extra=traces)

    print("PASS: formal verification" if ok else "FAIL: formal verification")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
