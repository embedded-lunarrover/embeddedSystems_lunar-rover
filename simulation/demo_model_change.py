"""Reproducible end-to-end model-change demonstration (Stages 05 and 06, V2, assignment Section 5).

Demonstrates changing `WATCHDOG_TIMEOUT` from 3 s to 4 s across the complete MDE chain
in an isolated temporary workspace (the baseline models and generated code are never written):

1. Model change: update WATCHDOG_TIMEOUT (3 -> 4) in temporary copies of
   `models/uppaal/lunar_rover.xml` and `models/itemis/safety_controller.ysc`.
2. Formal verification: run real UPPAAL `verifyta` on all queries in `verification/lunar_rover.q`
   (every E and P query must be satisfied, every N query must NOT be satisfied, as for the baseline).
3. Code generation: run the official itemis CREATE generator via `generator/run_scc.py`
   and diff the regenerated Python against baseline `generated/`. The only allowed difference is the line
   `self.WATCHDOG_TIMEOUT = 3` -> `self.WATCHDOG_TIMEOUT = 4` in safety_controller.py.
4. Simulation: run all 13 scenarios with the regenerated controllers in the core simulation.
   The seven affected scenarios (S4, S5, S6, S7, S8, S9, S11) are checked against the expectations for
   WATCHDOG_TIMEOUT = 4 in `simulation/scenarios.py` (MODEL_CHANGE_SCENARIOS, fixed before the run) and R1-R12
   with an expected timeout of 4 s. The six unrelated scenarios must give the same per-second log as the baseline.
5. Check that the baseline files are byte-identical before and after the run and that the temporary workspace is
   removed, and record the authentic tool outputs and comparisons in `results/model-change.log`.
"""

from __future__ import annotations

from dataclasses import replace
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
    MODEL_CHANGE_SCENARIOS,
    MODEL_CHANGE_TIMEOUT,
    SCENARIOS,
    WATCHDOG_TIMEOUT,
    evaluate_scenario,
)

UPPAAL_MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
ITEMIS_DIR = ROOT / "models" / "itemis"
QUERIES = ROOT / "verification" / "lunar_rover.q"
GENERATED_DIR = ROOT / "generated"
LOG_PATH = ROOT / "results" / "model-change.log"

BASELINE_TIMEOUT = WATCHDOG_TIMEOUT          # 3 s (docs/assumptions.md)
CHANGED_TIMEOUT = MODEL_CHANGE_TIMEOUT       # 4 s
EXPECTED_CHANGED = {spec.scenario_id: spec for spec in MODEL_CHANGE_SCENARIOS}
AFFECTED_SCENARIOS = tuple(EXPECTED_CHANGED)  # S4, S5, S6, S7, S8, S9, S11 (docs/assumptions.md)
# The only line of generated code the change may alter (safety_controller.py; mission_controller.py unchanged)
EXPECTED_SC_CHANGE = ([f"self.WATCHDOG_TIMEOUT = {BASELINE_TIMEOUT}"], [f"self.WATCHDOG_TIMEOUT = {CHANGED_TIMEOUT}"])

ID_RE = re.compile(r"^/\*\s*([EPN]\d+)\b", re.M)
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


def _expected_outcome(query_id: str) -> str:
    """Expectation as for the baseline model (verification/verify_model.py): N queries must fail."""
    return "NOT satisfied" if query_id.startswith("N") else "satisfied"


def _baseline_digests() -> dict[str, str]:
    """SHA-256 of every baseline file the demonstration copies or compares (must not change)."""
    files = [UPPAAL_MODEL, QUERIES, *sorted(ITEMIS_DIR.glob("*.ysc")), ITEMIS_DIR / "lunar_rover.sgen",
             *sorted(GENERATED_DIR.glob("*.py"))]
    return {str(path.relative_to(ROOT)): _sha256(path) for path in files}


def _format_transitions(transitions: tuple[tuple[int, str, str], ...]) -> str:
    if not transitions:
        return "none"
    return ", ".join(f"t={sec}: {src}->{dst}" for sec, src, dst in transitions)


def _changed_lines(diff: list[str]) -> tuple[list[str], list[str]]:
    """(removed, added) lines of a unified diff, without indentation."""
    removed = [line[1:].strip() for line in diff if line.startswith("-") and not line.startswith("---")]
    added = [line[1:].strip() for line in diff if line.startswith("+") and not line.startswith("+++")]
    return removed, added


def _only_change(original: str, changed: str, old: str, new: str) -> bool:
    """True if exactly one line differs and that line differs only by old -> new."""
    removed, added = _changed_lines(list(difflib.unified_diff(original.splitlines(), changed.splitlines(),
                                                              lineterm="")))
    return len(removed) == len(added) == 1 and removed[0].replace(old, new, 1) == added[0] != removed[0]


def _describe(transitions_mc, transitions_sc, final) -> str:
    return (f"mission=[{_format_transitions(transitions_mc)}] | safety=[{_format_transitions(transitions_sc)}] | "
            f"final={final[0]}/{final[1]}, distance={final[2]}, battery={final[3]}")


def _final(result) -> tuple:
    record = result.records[-1]
    return record.mission_state, record.safety_state, record.distance, record.battery


def _run_spec(spec, mission_cls=None, safety_cls=None):
    classes = {}
    if mission_cls is not None:
        classes = {"mission_cls": mission_cls, "safety_cls": safety_cls}
    return run_simulation(initial_battery=spec.initial_battery, missing_heartbeats=spec.missing_heartbeats,
                          driver_inputs=spec.driver_inputs, horizon=spec.horizon, scenario_id=spec.scenario_id,
                          description=spec.title, **classes)


def main() -> int:
    verifyta = find_verifyta()
    if verifyta is None:
        print("FAIL: verifyta not found (set VERIFYTA or add it to PATH).")
        return 2

    version_proc = subprocess.run([verifyta, "--version"], capture_output=True, text=True)
    verifyta_version = (version_proc.stdout + version_proc.stderr).strip().splitlines()[:1]

    baseline_before = _baseline_digests()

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
            verify_results.get(qid) == _expected_outcome(qid) for qid in query_ids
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

        # 4. Run all scenarios with the regenerated controllers
        mod_mc_cls = _load_class(
            mod_generated / "mission_controller.py", "mod_mission_controller", "MissionController"
        )
        mod_sc_cls = _load_class(
            mod_generated / "safety_controller.py", "mod_safety_controller", "SafetyController"
        )

        sim_ok = True
        comparison_lines: list[str] = []
        unrelated_lines: list[str] = []
        trace_sections: list[str] = []

        for spec in SCENARIOS:
            base_res = _run_spec(spec)
            mod_res = _run_spec(spec, mod_mc_cls, mod_sc_cls)
            base_report = evaluate_scenario(base_res, spec)
            if spec.scenario_id in EXPECTED_CHANGED:
                # Affected: fresh run with regenerated code vs. expectations fixed in simulation/scenarios.py
                expected = EXPECTED_CHANGED[spec.scenario_id]
                mod_report = evaluate_scenario(mod_res, expected)
                failures = list(mod_report.failures)
                failures += [f"baseline (WD={BASELINE_TIMEOUT}): {f}" for f in base_report.failures]
                comparison_lines += [
                    f"{spec.scenario_id} ({spec.title}): {'PASS' if not failures else 'FAIL'}",
                    f"  baseline (WD={BASELINE_TIMEOUT}, observed in this run): "
                    + _describe(base_report.mission_transitions, base_report.safety_transitions,
                                _final(base_res)),
                    f"  expected (WD={CHANGED_TIMEOUT}, fixed before the run):  "
                    + _describe(expected.expected_mission_transitions,
                                expected.expected_safety_transitions,
                                (expected.expected_final_mission_state, expected.expected_final_safety_state,
                                 expected.expected_final_distance, expected.expected_final_battery)),
                    f"  observed (WD={CHANGED_TIMEOUT}, regenerated code):     "
                    + _describe(mod_report.mission_transitions, mod_report.safety_transitions,
                                _final(mod_res)),
                ]
                if expected.expected_watchdog:
                    observed_wd = [(second, mod_res.records[second].watchdog_counter)
                                   for second, _ in expected.expected_watchdog]
                    comparison_lines.append(
                        f"  watchdog_counter (second, value): expected {list(expected.expected_watchdog)}, "
                        f"observed {observed_wd}")
                if spec.scenario_id in ("S4", "S7", "S8", "S9"):
                    trace_sections += [
                        "",
                        f"=== {spec.scenario_id} ({spec.title}) with WATCHDOG_TIMEOUT={CHANGED_TIMEOUT} ===",
                        *format_trace_table(mod_res),
                    ]
            else:
                # Unrelated: the same per-second log as the baseline, all checks pass with the 4 s timeout
                mod_report = evaluate_scenario(mod_res, replace(spec, watchdog_timeout=CHANGED_TIMEOUT))
                failures = list(mod_report.failures)
                failures += [f"baseline (WD={BASELINE_TIMEOUT}): {f}" for f in base_report.failures]
                identical = [r.to_dict() for r in mod_res.records] == [r.to_dict() for r in base_res.records]
                if not identical:
                    failures.append("per-second log differs from the baseline")
                unrelated_lines.append(
                    f"{spec.scenario_id} ({spec.title}): {'PASS' if not failures else 'FAIL'} | "
                    f"per-second log identical to WD={BASELINE_TIMEOUT}: {'yes' if identical else 'NO'}")
            if failures:
                sim_ok = False
            target = comparison_lines if spec.scenario_id in EXPECTED_CHANGED else unrelated_lines
            target += [f"  FAILURE: {failure}" for failure in failures]

        sc_removed, sc_added = _changed_lines(sc_diff)
        code_ok = not mc_diff and (sc_removed, sc_added) == EXPECTED_SC_CHANGE
        uppaal_change = (f"WATCHDOG_TIMEOUT = {BASELINE_TIMEOUT};", f"WATCHDOG_TIMEOUT = {CHANGED_TIMEOUT};")
        ysc_change = (f"WATCHDOG_TIMEOUT: integer = {BASELINE_TIMEOUT}",
                      f"WATCHDOG_TIMEOUT: integer = {CHANGED_TIMEOUT}")
        model_ok = (_only_change(uppaal_orig, uppaal_changed, *uppaal_change)
                    and _only_change(sc_orig, sc_changed, *ysc_change))
        body_lines = [
            f"timestamp: {dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
            f"python: {platform.python_version()}",
            f"verifyta: {verifyta_version[0] if verifyta_version else '(unknown)'}",
            f"baseline uppaal sha256: {_sha256(UPPAAL_MODEL)}",
            f"modified uppaal sha256: {_sha256(mod_uppaal)}",
            f"queries sha256: {_sha256(QUERIES)}",
            f"baseline safety_controller.py sha256: {_sha256(GENERATED_DIR / 'safety_controller.py')}",
            f"modified safety_controller.py sha256: {_sha256(mod_generated / 'safety_controller.py')}",
            "",
            "--- 0. Model change (temporary copies) ---",
            f"status: {'PASS' if model_ok else 'FAIL'} (exactly one line changed per model, nothing else)",
            f"lunar_rover.xml: '{uppaal_change[0]}' -> '{uppaal_change[1]}'",
            f"safety_controller.ysc: '{ysc_change[0]}' -> '{ysc_change[1]}'",
            "",
            "--- 1. UPPAAL verification (WATCHDOG_TIMEOUT=4) ---",
            f"status: {'PASS' if verify_ok else 'FAIL'} (exit code {verify_proc.returncode})",
            *(f"  {qid}: expected {_expected_outcome(qid)}, observed {verify_results.get(qid, 'missing')}"
              for qid in query_ids),
            "",
            "--- 2. Generated code diff (itemis CREATE) ---",
            f"status: {'PASS' if code_ok else 'FAIL'}",
            f"mission_controller.py changed: {'yes' if mc_diff else 'no (byte-identical)'}",
            f"safety_controller.py changed lines: removed {sc_removed}, added {sc_added} "
            f"(expected: removed {EXPECTED_SC_CHANGE[0]}, added {EXPECTED_SC_CHANGE[1]})",
            *(sc_diff or ["(no diff)"]),
            "",
            f"--- 3. Affected scenarios: expected (WD={CHANGED_TIMEOUT}, simulation/scenarios.py "
            f"MODEL_CHANGE_SCENARIOS) vs. observed ---",
            *comparison_lines,
            "",
            f"--- 4. Unrelated scenarios: regenerated code (WD={CHANGED_TIMEOUT}) vs. baseline ---",
            *unrelated_lines,
            f"status: {'PASS' if sim_ok else 'FAIL'} (all 13 scenarios)",
        ]

    baseline_after = _baseline_digests()
    baseline_unchanged = baseline_after == baseline_before
    workspace_removed = not tmp.exists()
    overall_ok = model_ok and verify_ok and code_ok and sim_ok and baseline_unchanged and workspace_removed
    log_lines = [
        f"# end-to-end model-change demonstration (WATCHDOG_TIMEOUT: {BASELINE_TIMEOUT} -> {CHANGED_TIMEOUT}): "
        f"{'PASS' if overall_ok else 'FAIL'}",
        *body_lines,
        "",
        "--- 5. Baseline files after the demonstration ---",
        f"unchanged: {'yes' if baseline_unchanged else 'NO'} "
        f"({len(baseline_after)} files compared by SHA-256; all changes were made in a temporary directory)",
        f"temporary directory removed: {'yes' if workspace_removed else 'NO'}",
        *(f"  {path}: {digest}" for path, digest in sorted(baseline_after.items())),
        *trace_sections,
    ]

    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    LOG_PATH.write_text("\n".join(log_lines) + "\n", encoding="utf-8")

    as_expected = sum(verify_results.get(qid) == _expected_outcome(qid) for qid in query_ids)
    print(f"UPPAAL verification (WD={CHANGED_TIMEOUT}): {'PASS' if verify_ok else 'FAIL'} "
          f"({as_expected}/{len(query_ids)} results as expected)")
    print(f"Code regeneration diff: {'PASS' if code_ok else 'FAIL'} (mission_controller unchanged={not mc_diff}, "
          f"safety_controller: {sc_removed} -> {sc_added})")
    print(f"Scenarios (WD={CHANGED_TIMEOUT}): {'PASS' if sim_ok else 'FAIL'} "
          f"({len(AFFECTED_SCENARIOS)} affected vs. expectations, {len(SCENARIOS) - len(AFFECTED_SCENARIOS)} "
          f"unrelated unchanged)")
    print(f"Baseline files unchanged: {'yes' if baseline_unchanged else 'NO'}; "
          f"temporary directory removed: {'yes' if workspace_removed else 'NO'}")
    print(f"log: {LOG_PATH.relative_to(ROOT)}")
    print("PASS: model-change demonstration" if overall_ok else "FAIL: model-change demonstration")
    return 0 if overall_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
