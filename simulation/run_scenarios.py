"""Run all validation scenarios (S1-S11) against the generated controllers.

    python simulation/run_scenarios.py                  # = make simulate: run S1-S11 -> results/
    python simulation/run_scenarios.py --scenario S1 S4 # run specific scenarios (no default log overwrite unless --log given)
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
from pathlib import Path
import platform
import sys

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from simulation.runtime import (  # noqa: E402
    BASE_POSITION,
    BATTERY_LOW,
    BATTERY_MAX,
    COMMAND_NAMES,
    HEARTBEAT_PERIOD,
    SIMULATION_HORIZON,
    TARGET_POSITION,
    SimulationResult,
    controller_sha256,
    run_simulation,
)
from simulation.scenarios import (  # noqa: E402
    SCENARIOS,
    SCENARIOS_BY_ID,
    EvaluationReport,
    ScenarioSpec,
    evaluate_scenario,
)

DEFAULT_LOG = ROOT / "results" / "simulation.log"
DEFAULT_JSON = ROOT / "results" / "simulation.json"


def _format_missing(missing: tuple[int, ...]) -> str:
    if not missing:
        return "none"
    return ",".join(str(second) for second in missing)


def _format_transitions(transitions: tuple[tuple[int, str, str], ...]) -> str:
    if not transitions:
        return "none"
    return ", ".join(f"t={sec}: {src}->{dst}" for sec, src, dst in transitions)


def format_trace_table(result: SimulationResult) -> list[str]:
    """Render a compact per-second trace table for human-readable logs."""
    lines = [
        "  second  heartbeat  position  battery  watchdog  mission_state  safety_state    mission_request  permitted  actuator_command",
        "  ------  ---------  --------  -------  --------  -------------  --------------  ---------------  ---------  ----------------",
    ]
    for record in result.records:
        lines.append(
            f"  {record.second:>6}  {'yes' if record.heartbeat else 'no':>9}  "
            f"{record.position:>8}  {record.battery:>7}  {record.watchdog_counter:>8}  "
            f"{record.mission_state:<13}  {record.safety_state:<14}  "
            f"{COMMAND_NAMES[record.mission_request]:<15}  "
            f"{'true' if record.move_permitted else 'false':<9}  "
            f"{COMMAND_NAMES[record.actuator_command]:<16}"
        )
    return lines


def format_log(
    runs: list[tuple[ScenarioSpec, SimulationResult, EvaluationReport]],
    digests: dict[str, str],
) -> str:
    """Format the full simulation report matching the repository's results/*.log style."""
    all_passed = all(report.passed for _, _, report in runs)
    watchdog_timeout = runs[0][1].watchdog_timeout if runs else 0
    lines = [
        f"# closed-loop simulation of generated controllers: {'PASS' if all_passed else 'FAIL'}",
        f"timestamp: {dt.datetime.now().astimezone().isoformat(timespec='seconds')}",
        f"python: {platform.python_version()}",
        f"parameters: BASE_POSITION={BASE_POSITION}, TARGET_POSITION={TARGET_POSITION}, "
        f"BATTERY_MAX={BATTERY_MAX}, BATTERY_LOW={BATTERY_LOW}, "
        f"HEARTBEAT_PERIOD={HEARTBEAT_PERIOD}, WATCHDOG_TIMEOUT={watchdog_timeout}, "
        f"SIMULATION_HORIZON={SIMULATION_HORIZON}",
        "random_seed: none (fully deterministic simulation)",
    ]
    for path, digest in sorted(digests.items()):
        lines.append(f"{path} sha256: {digest}")
    lines.append("--- summary ---")
    for spec, result, report in runs:
        final = result.records[-1]
        status = "PASS" if report.passed else "FAIL"
        lines.append(
            f"{spec.scenario_id} ({spec.title}): {status} | "
            f"initial_battery={spec.initial_battery}, missing_heartbeats={_format_missing(spec.missing_heartbeats)} | "
            f"final={final.mission_state}/{final.safety_state}, position={final.position}, battery={final.battery}"
        )
        for failure in report.failures:
            lines.append(f"  FAILURE: {failure}")

    for spec, result, report in runs:
        init = result.initial_snapshot
        lines += [
            "",
            f"=== {spec.scenario_id}: {spec.title} [{spec.assignment_category}] ===",
            f"status: {'PASS' if report.passed else 'FAIL'}",
            f"inputs: initial_battery={spec.initial_battery}, missing_heartbeats={_format_missing(spec.missing_heartbeats)}, "
            f"horizon={spec.horizon}",
            f"init (before second 0): position={init.position}, battery={init.battery}, "
            f"mission_state={init.mission_state}, safety_state={init.safety_state}, "
            f"watchdog_counter={init.watchdog_counter}, mission_request={COMMAND_NAMES[init.mission_request]}, "
            f"move_permitted={init.move_permitted}, actuator_command={COMMAND_NAMES[init.actuator_command]}",
            f"mission_transitions: {_format_transitions(report.mission_transitions)}",
            f"safety_transitions:  {_format_transitions(report.safety_transitions)}",
            f"outcomes: mission_completed={result.mission_completed}, fault_detected={result.fault_detected}, "
            f"normal_conditions={report.normal_conditions_hold}",
            *format_trace_table(result),
        ]
    return "\n".join(lines) + "\n"


def build_json_payload(
    runs: list[tuple[ScenarioSpec, SimulationResult, EvaluationReport]],
    digests: dict[str, str],
) -> dict:
    """Build machine-readable JSON output for all executed scenarios."""
    watchdog_timeout = runs[0][1].watchdog_timeout if runs else 0
    return {
        "status": "PASS" if all(report.passed for _, _, report in runs) else "FAIL",
        "timestamp": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "python": platform.python_version(),
        "random_seed": None,
        "parameters": {
            "BASE_POSITION": BASE_POSITION,
            "TARGET_POSITION": TARGET_POSITION,
            "BATTERY_MAX": BATTERY_MAX,
            "BATTERY_LOW": BATTERY_LOW,
            "HEARTBEAT_PERIOD": HEARTBEAT_PERIOD,
            "WATCHDOG_TIMEOUT": watchdog_timeout,
            "SIMULATION_HORIZON": SIMULATION_HORIZON,
        },
        "controller_sha256": digests,
        "scenarios": [
            {
                "scenario_id": spec.scenario_id,
                "title": spec.title,
                "assignment_category": spec.assignment_category,
                "passed": report.passed,
                "failures": list(report.failures),
                "initial_battery": spec.initial_battery,
                "missing_heartbeats": list(spec.missing_heartbeats),
                "normal_conditions": report.normal_conditions_hold,
                "mission_completed": result.mission_completed,
                "fault_detected": result.fault_detected,
                "mission_transitions": [
                    {"second": sec, "from": src, "to": dst}
                    for sec, src, dst in report.mission_transitions
                ],
                "safety_transitions": [
                    {"second": sec, "from": src, "to": dst}
                    for sec, src, dst in report.safety_transitions
                ],
                "final_state": {
                    "mission_state": result.records[-1].mission_state,
                    "safety_state": result.records[-1].safety_state,
                    "position": result.records[-1].position,
                    "battery": result.records[-1].battery,
                },
                "trace": [record.to_dict() for record in result.records],
            }
            for spec, result, report in runs
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run closed-loop validation scenarios S1-S11.")
    parser.add_argument(
        "--scenario",
        nargs="+",
        choices=[spec.scenario_id for spec in SCENARIOS],
        help="Run only specific scenario IDs (default: all S1-S11).",
    )
    parser.add_argument("--log", type=Path, default=DEFAULT_LOG, help="Human-readable log output path.")
    parser.add_argument("--json", type=Path, default=DEFAULT_JSON, help="Structured JSON output path.")
    parser.add_argument("--no-write", action="store_true", help="Print summary only without writing log files.")
    args = parser.parse_args(argv)

    selected = [SCENARIOS_BY_ID[sid] for sid in args.scenario] if args.scenario else list(SCENARIOS)
    digests = controller_sha256()

    runs: list[tuple[ScenarioSpec, SimulationResult, EvaluationReport]] = []
    for spec in selected:
        result = run_simulation(
            initial_battery=spec.initial_battery,
            missing_heartbeats=spec.missing_heartbeats,
            horizon=spec.horizon,
            scenario_id=spec.scenario_id,
            description=spec.title,
        )
        report = evaluate_scenario(result, spec)
        runs.append((spec, result, report))
        final = result.records[-1]
        status = "PASS" if report.passed else "FAIL"
        print(
            f"{spec.scenario_id:<3} {status}  {spec.title:<38} "
            f"final={final.mission_state}/{final.safety_state}, pos={final.position}, bat={final.battery}"
        )
        for failure in report.failures:
            print(f"    FAILURE: {failure}")

    if not args.no_write:
        args.log.parent.mkdir(parents=True, exist_ok=True)
        args.log.write_text(format_log(runs, digests), encoding="utf-8")
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(build_json_payload(runs, digests), indent=2) + "\n", encoding="utf-8")
        print(f"log:  {args.log}")
        print(f"json: {args.json}")

    all_passed = all(report.passed for _, _, report in runs)
    print("PASS: closed-loop simulation" if all_passed else "FAIL: closed-loop simulation")
    return 0 if all_passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
