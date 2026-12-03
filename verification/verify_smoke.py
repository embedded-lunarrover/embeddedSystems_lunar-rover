"""Infrastructure smoke check for UPPAAL verifyta.

Runs the real verifyta on a generic (non-rover) timed automaton and compares
each query outcome with the expected outcome. Never fakes a result: any
missing tool, missing license, parse error or mismatch makes the script fail.

verifyta is located via the VERIFYTA environment variable, else via PATH.
The verification output is written to results/verification-smoke.log. Only
the verifyta version line is recorded (not the license-holder details), and
paths are passed relative to the repository root so the log is not
machine-specific.
"""

from __future__ import annotations

import datetime as _dt
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / "verification" / "smoke" / "smoke.xml"
QUERIES = ROOT / "verification" / "smoke" / "smoke.q"
LOG = ROOT / "results" / "verification-smoke.log"

# Expected outcome per query, in file order (True = satisfied).
EXPECTED = [True, True, True, False]

RESULT_RE = re.compile(r"Formula is (NOT )?satisfied")


def find_verifyta() -> str | None:
    # Absolute path, because verifyta is run with cwd=ROOT.
    env = os.environ.get("VERIFYTA")
    if env:
        return str(Path(env).resolve()) if Path(env).is_file() else None
    found = shutil.which("verifyta")
    return str(Path(found).resolve()) if found else None


def main() -> int:
    verifyta = find_verifyta()
    if verifyta is None:
        print("FAIL: verifyta not found (set VERIFYTA or add it to PATH).")
        return 2

    version = subprocess.run(
        [verifyta, "--version"], capture_output=True, text=True
    )
    # First line only, e.g. "UPPAAL 5.0.0 (rev. ...), June 2023"; later lines
    # name the license holder and are deliberately not logged.
    version_line = (version.stdout + version.stderr).strip().splitlines()[:1]
    # -q: no option summary; -s: no progress indicator (terminal control codes).
    args = ["-q", "-s", str(MODEL.relative_to(ROOT)), str(QUERIES.relative_to(ROOT))]
    proc = subprocess.run([verifyta, *args], capture_output=True, text=True, cwd=ROOT)
    outcomes = [m.group(1) is None for m in RESULT_RE.finditer(proc.stdout)]
    ok = proc.returncode == 0 and outcomes == EXPECTED

    LOG.parent.mkdir(parents=True, exist_ok=True)
    LOG.write_text(
        "\n".join(
            [
                f"# verifyta smoke run: {'PASS' if ok else 'FAIL'}",
                f"timestamp: {_dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
                f"command: verifyta {' '.join(args)}",
                f"exit code: {proc.returncode}",
                f"expected: {EXPECTED}",
                f"observed: {outcomes}",
                "--- verifyta version ---",
                *(version_line or ["(no version output)"]),
                "--- verification stdout ---",
                proc.stdout.strip(),
                "--- verification stderr ---",
                proc.stderr.strip(),
                "",
            ]
        )
    )

    print(proc.stdout.strip())
    if proc.stderr.strip():
        print(proc.stderr.strip(), file=sys.stderr)
    print(f"expected: {EXPECTED}")
    print(f"observed: {outcomes}")
    print(f"log: {LOG.relative_to(ROOT)}")
    print("PASS: verifyta smoke verification" if ok else "FAIL: verifyta smoke verification")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
