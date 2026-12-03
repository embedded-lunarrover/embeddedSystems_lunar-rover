"""Stage 02 syntax check of the rover model with UPPAAL verifyta.

Lets the real verifyta parse and type-check models/uppaal/lunar_rover.xml with an
empty query list, so no property is verified (that is Stage 03). The check
fails on a missing tool, a non-zero exit code, or any error or warning that
verifyta reports. Never fakes a result.

The output goes to results/model-check.log together with the SHA-256 of the
model file, so the log names the exact model version that was checked.
"""

from __future__ import annotations

import datetime as _dt
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

from verify_smoke import ROOT, find_verifyta

MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
LOG = ROOT / "results" / "model-check.log"

PROBLEM_RE = re.compile(r"\[(error|warning)\]", re.IGNORECASE)


def main() -> int:
    verifyta = find_verifyta()
    if verifyta is None:
        print("FAIL: verifyta not found (set VERIFYTA or add it to PATH).")
        return 2

    version = subprocess.run([verifyta, "--version"], capture_output=True, text=True)
    # First line only; later lines name the license holder and are not logged.
    version_line = (version.stdout + version.stderr).strip().splitlines()[:1]
    # Empty query file: verifyta only parses and type-checks the model.
    args = ["-q", "-s", str(MODEL.relative_to(ROOT)), os.devnull]
    proc = subprocess.run([verifyta, *args], capture_output=True, text=True, cwd=ROOT)
    output = (proc.stdout + proc.stderr).strip()
    problems = [line for line in output.splitlines() if PROBLEM_RE.search(line)]
    ok = proc.returncode == 0 and not problems
    digest = hashlib.sha256(MODEL.read_bytes()).hexdigest()

    LOG.parent.mkdir(parents=True, exist_ok=True)
    LOG.write_text(
        "\n".join(
            [
                f"# verifyta model syntax check: {'PASS' if ok else 'FAIL'}",
                f"timestamp: {_dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
                f"model: {MODEL.relative_to(ROOT)}",
                f"model sha256: {digest}",
                f"command: verifyta {' '.join(args)}",
                f"exit code: {proc.returncode}",
                f"errors/warnings: {len(problems)}",
                "--- verifyta version ---",
                *(version_line or ["(no version output)"]),
                "--- verifyta output ---",
                output or "(none)",
                "",
            ]
        )
    )

    if output:
        print(output)
    print(f"model sha256: {digest}")
    print(f"log: {LOG.relative_to(ROOT)}")
    print("PASS: model parses without errors or warnings" if ok else "FAIL: model syntax check")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
