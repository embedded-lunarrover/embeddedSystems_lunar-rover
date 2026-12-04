"""Reproducible end-to-end model-change demonstration (Stage 05, assignment Section 5).

Demonstrates changing `WATCHDOG_TIMEOUT` from 3 s to 4 s across the complete MDE chain
in an isolated temporary workspace (leaving the baseline V1 models and generated code untouched):

1. Model change: update WATCHDOG_TIMEOUT (3 -> 4) in temporary copies of
   `models/uppaal/lunar_rover.xml` and `models/itemis/safety_controller.ysc`.
2. Formal verification: run real UPPAAL `verifyta` on all 14 queries in `verification/lunar_rover.q`.
3. Code generation: run the official itemis CREATE generator via `generator/run_scc.py`
   and diff the regenerated Python against baseline `generated/`.
4. Simulation: run all affected scenarios (S4, S5, S6, S7, S8, S9, S11) with the regenerated
   controllers, verify all requirements (1-10) for WATCHDOG_TIMEOUT = 4, and compare baseline vs.
   changed outcomes.
5. Record the authentic tool outputs and comparisons in `results/model-change.log`.
"""

from __future__ import annotations

import datetime as dt
import difflib
import hashlib
import importlib.util
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
for extra_path in (ROOT, ROOT / "verification", ROOT / "generator"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from run_scc import generate as run_itemis_generate  # noqa: E402
from verify_smoke import find_verifyta  # noqa: E402
from simulation.run_scenarios import format_trace_table  # noqa: E402
from simulation.runtime import run_simulation  # noqa: E402
from simulation.scenarios import (  # noqa: E402
    SCENARIOS_BY_ID,
    check_requirements,
    extract_transitions,
)

UPPAAL_MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
ITEMIS_DIR = ROOT / "models" / "itemis"
QUERIES = ROOT / "verification" / "lunar_rover.q"
GENERATED_DIR = ROOT / "generated"
LOG_PATH = ROOT / "results" / "model-change.log"

BASELINE_TIMEOUT = 3
CHANGED_TIMEOUT = 4
AFFECTED_SCENARIOS = ("S4", "S5", "S6", "S7", "S8", "S9", "S11")

ID_RE = re.compile(r"^/\*\s*([EP]\d+)\b", re.M)
RESULT_RE = re.compile(r"-- Formula (is NOT|is|MAY be|MAY NOT be) satisfied")
OUTCOME = {"is": "satisfied", "is NOT": "NOT satisfied"}


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _load_class(module_path: Path, module_name: str, class_name: str):
    spec = importlib.util.spec_from_file_location(module_name, module_path)
    module = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(module)
    return getattr(module, class_name)


def _replace_once(text: str, old: str, new: str, label: str) -> str:
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"Expected exactly 1 occurrence of {old!r} in {label}, found {count}")
    return text.replace(old, new, 1)


def _format_transitions(transitions: tuple[tuple[int, str, str], ...]) -> str:
    if not transitions:
        return "none"
    return ", ".join(f"t={sec}: {src}->{dst}" for sec, src, dst in transitions)


def main() -> int:
    verifyta = find_verifyta()
    if verifyta is None:
        print("FAIL: verifyta not found (set VERIFYTA or add it to PATH).")
        return 2

    version_proc = subprocess.run([verifyta, "--version"], capture_output=True, text=True)
    verifyta_version = (version_proc.stdout + version_proc.stderr).strip().splitlines()[:1]

    with tempfile.TemporaryDirectory(prefix="rover-model-change-") as tmp_root:
        tmp = Path(tmp_root)

        # 1. Create modified UPPAAL model (WATCHDOG_TIMEOUT: 3 -> 4)
        mod_uppaal = tmp / "lunar_rover_wd4.xml"
        uppaal_orig = UPPAAL_MODEL.read_text(encoding="utf-8")
        uppaal_changed = _replace_once(
            uppaal_orig,
            f"const int WATCHDOG_TIMEOUT = {BASELINE_TIMEOUT};",
            f"const int WATCHDOG_TIMEOUT = {CHANGED_TIMEOUT};",
            str(UPPAAL_MODEL),
        )
        mod_uppaal.write_text(uppaal_changed, encoding="utf-8")

        # 2. Verify all queries with real verifyta
        verify_proc = subprocess.run(
            [verifyta, "-q", "-s", str(mod_uppaal), str(QUERIES)],
            capture_output=True,
            text=True,
            cwd=ROOT,
        )
        query_ids = ID_RE.findall(QUERIES.read_text(encoding="utf-8"))
        found = [OUTCOME.get(match.group(1), "UNDECIDED") for match in RESULT_RE.finditer(verify_proc.stdout)]
        verify_results = dict(zip(query_ids, found)) if len(found) == len(query_ids) else {}
        verify_ok = verify_proc.returncode == 0 and all(
            verify_results.get(qid) == "satisfied" for qid in query_ids
        )

        # 3. Create modified itemis CREATE models and regenerate code
        mod_itemis = tmp / "itemis"
        mod_itemis.mkdir()
        for filename in ("mission_controller.ysc", "safety_controller.ysc", "lunar_rover.sgen"):
            shutil.copyfile(ITEMIS_DIR / filename, mod_itemis / filename)

        sc_ysc = mod_itemis / "safety_controller.ysc"
        sc_orig = sc_ysc.read_text(encoding="utf-8")
        sc_changed = _replace_once(
            sc_orig,
            f"const WATCHDOG_TIMEOUT: integer = {BASELINE_TIMEOUT}",
            f"const WATCHDOG_TIMEOUT: integer = {CHANGED_TIMEOUT}",
            str(sc_ysc),
        )
        sc_ysc.write_text(sc_changed, encoding="utf-8")

        mod_generated = tmp / "generated"
        run_itemis_generate(mod_generated, models_dir=mod_itemis)

        mc_diff = list(
            difflib.unified_diff(
                (GENERATED_DIR / "mission_controller.py").read_text(encoding="utf-8").splitlines(),
                (mod_generated / "mission_controller.py").read_text(encoding="utf-8").splitlines(),
                fromfile="generated/mission_controller.py (WATCHDOG_TIMEOUT=3)",
                tofile="regenerated/mission_controller.py (WATCHDOG_TIMEOUT=4)",
                lineterm="",
            )
        )
        sc_diff = list(
            difflib.unified_diff(
                (GENERATED_DIR / "safety_controller.py").read_text(encoding="utf-8").splitlines(),
                (mod_generated / "safety_controller.py").read_text(encoding="utf-8").splitlines(),
                fromfile="generated/safety_controller.py (WATCHDOG_TIMEOUT=3)",
                tofile="regenerated/safety_controller.py (WATCHDOG_TIMEOUT=4)",
                lineterm="",
            )
        )

        # 4. Run affected scenarios with regenerated controllers vs. baseline
        mod_mc_cls = _load_class(
            mod_generated / "mission_controller.py", "mod_mission_controller", "MissionController"
        )
        mod_sc_cls = _load_class(
            mod_generated / "safety_controller.py", "mod_safety_controller", "SafetyController"
        )

        sim_ok = True
        comparison_lines: list[str] = []
        trace_sections: list[str] = []

        for scenario_id in AFFECTED_SCENARIOS:
            spec = SCENARIOS_BY_ID[scenario_id]
            base_res = run_simulation(
                initial_battery=spec.initial_battery,
                missing_heartbeats=spec.missing_heartbeats,
                horizon=spec.horizon,
                scenario_id=spec.scenario_id,
                description=spec.title,
            )
            mod_res = run_simulation(
                initial_battery=spec.initial_battery,
                missing_heartbeats=spec.missing_heartbeats,
                horizon=spec.horizon,
                scenario_id=spec.scenario_id,
                description=spec.title,
                mission_cls=mod_mc_cls,
                safety_cls=mod_sc_cls,
            )
            failures, _ = check_requirements(mod_res)
            if failures:
                sim_ok = False

            base_sc_tr = extract_transitions(
                base_res.initial_snapshot.safety_state, base_res.records, "safety_state"
            )
            mod_sc_tr = extract_transitions(
                mod_res.initial_snapshot.safety_state, mod_res.records, "safety_state"
            )
            base_final = base_res.records[-1]
            mod_final = mod_res.records[-1]

            comparison_lines.append(
                f"{scenario_id} ({spec.title}): req_check={'PASS' if not failures else 'FAIL'}\n"
                f"  baseline (WD=3): safety=[{_format_transitions(base_sc_tr)}] | "
                f"final={base_final.mission_state}/{base_final.safety_state}, "
                f"position={base_final.position}, battery={base_final.battery}\n"
                f"  changed  (WD=4): safety=[{_format_transitions(mod_sc_tr)}] | "
                f"final={mod_final.mission_state}/{mod_final.safety_state}, "
                f"position={mod_final.position}, battery={mod_final.battery}"
            )
            for failure in failures:
                comparison_lines.append(f"  FAILURE: {failure}")

            if scenario_id in ("S4", "S7", "S8", "S9"):
                trace_sections += [
                    "",
                    f"=== {scenario_id} ({spec.title}) with WATCHDOG_TIMEOUT={CHANGED_TIMEOUT} ===",
                    *format_trace_table(mod_res),
                ]

        overall_ok = verify_ok and sim_ok and not mc_diff and bool(sc_diff)
        log_lines = [
            f"# end-to-end model-change demonstration (WATCHDOG_TIMEOUT: {BASELINE_TIMEOUT} -> {CHANGED_TIMEOUT}): "
            f"{'PASS' if overall_ok else 'FAIL'}",
            f"timestamp: {dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
            f"python: {platform.python_version()}",
            f"verifyta: {verifyta_version[0] if verifyta_version else '(unknown)'}",
            f"baseline uppaal sha256: {_sha256(UPPAAL_MODEL)}",
            f"modified uppaal sha256: {_sha256(mod_uppaal)}",
            f"queries sha256: {_sha256(QUERIES)}",
            f"baseline safety_controller.py sha256: {_sha256(GENERATED_DIR / 'safety_controller.py')}",
            f"modified safety_controller.py sha256: {_sha256(mod_generated / 'safety_controller.py')}",
            "",
            "--- 1. UPPAAL verification (WATCHDOG_TIMEOUT=4) ---",
            f"status: {'PASS' if verify_ok else 'FAIL'} (exit code {verify_proc.returncode})",
            *(f"  {qid}: {verify_results.get(qid, 'missing')}" for qid in query_ids),
            "",
            "--- 2. Generated code diff (itemis CREATE) ---",
            f"mission_controller.py changed: {'yes' if mc_diff else 'no (byte-identical)'}",
            *(sc_diff or ["(no diff)"]),
            "",
            "--- 3. Affected simulation scenarios (baseline WD=3 vs. changed WD=4) ---",
            *comparison_lines,
            *trace_sections,
        ]

        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        LOG_PATH.write_text("\n".join(log_lines) + "\n", encoding="utf-8")

    print(f"UPPAAL verification (WD={CHANGED_TIMEOUT}): {'PASS' if verify_ok else 'FAIL'} ({len(query_ids)}/14 satisfied)")
    print(f"Code regeneration diff: mission_controller unchanged={not mc_diff}, safety_controller diff lines={len(sc_diff)}")
    print(f"Affected scenarios (WD={CHANGED_TIMEOUT}): {'PASS' if sim_ok else 'FAIL'}")
    print(f"log: {LOG_PATH.relative_to(ROOT)}")
    print("PASS: model-change demonstration" if overall_ok else "FAIL: model-change demonstration")
    return 0 if overall_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
