"""Stage 05 closed-loop simulation and validation tests."""

from __future__ import annotations

from dataclasses import replace
import hashlib
import json
from pathlib import Path
import re

import pytest

from simulation.runtime import (
    BACKWARD,
    BASE_POSITION,
    FORWARD,
    STOP,
    TARGET_POSITION,
    RoverEnvironment,
    arbitrate,
    controller_sha256,
    run_simulation,
)
from simulation.scenarios import (
    SCENARIOS,
    SCENARIOS_BY_ID,
    check_requirements,
    evaluate_scenario,
)

ROOT = Path(__file__).resolve().parent.parent
SIM_LOG = ROOT / "results" / "simulation.log"
SIM_JSON = ROOT / "results" / "simulation.json"
MODEL_CHANGE_LOG = ROOT / "results" / "model-change.log"
SIM_DOC = ROOT / "docs" / "simulation.md"
UPPAAL_MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
QUERIES = ROOT / "verification" / "lunar_rover.q"


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


# ----------------------------------------------------------------------------- 1. runtime & environment

@pytest.mark.parametrize(
    "mission_request, move_permitted, expected",
    [
        (STOP, False, STOP),
        (FORWARD, False, STOP),
        (BACKWARD, False, STOP),
        (STOP, True, STOP),
        (FORWARD, True, FORWARD),
        (BACKWARD, True, BACKWARD),
    ],
)
def test_arbitrate_truth_table(mission_request, move_permitted, expected):
    """All 6 combinations of mission_request x move_permitted (Requirement 4)."""
    assert arbitrate(mission_request, move_permitted) == expected


def test_environment_dynamics_and_clamping():
    env = RoverEnvironment(initial_battery=2, missing_heartbeats={3})
    assert env.heartbeat_at(0) is False
    assert env.heartbeat_at(1) is True
    assert env.heartbeat_at(3) is False

    # Cannot move backward past BASE_POSITION
    env.apply_command(BACKWARD)
    assert (env.position, env.battery) == (BASE_POSITION, 2)

    # Forward consumes 1 battery per field
    env.apply_command(FORWARD)
    assert (env.position, env.battery) == (1, 1)

    # STOP consumes no battery
    env.apply_command(STOP)
    assert (env.position, env.battery) == (1, 1)

    # Empty battery stops further movement
    env.apply_command(FORWARD)
    assert (env.position, env.battery) == (2, 0)
    env.apply_command(FORWARD)
    assert (env.position, env.battery) == (2, 0)

    # Cannot move forward past TARGET_POSITION
    env_top = RoverEnvironment(initial_battery=10, missing_heartbeats=set())
    env_top.position = TARGET_POSITION
    env_top.apply_command(FORWARD)
    assert (env_top.position, env_top.battery) == (TARGET_POSITION, 10)


# ----------------------------------------------------------------------------- 2. scenarios S1-S11

@pytest.mark.parametrize("spec", SCENARIOS, ids=[spec.scenario_id for spec in SCENARIOS])
def test_closed_loop_scenario_passes_all_assertions(spec):
    result = run_simulation(
        initial_battery=spec.initial_battery,
        missing_heartbeats=spec.missing_heartbeats,
        horizon=spec.horizon,
        scenario_id=spec.scenario_id,
        description=spec.title,
    )
    report = evaluate_scenario(result, spec)
    assert report.passed, "\n".join(report.failures)


def test_timing_boundary_variants_s6_s7_s8():
    """S6 (before), S7 (at), S8 (after) demonstrate exact WATCHDOG_TIMEOUT=3 semantics."""
    s6 = run_simulation(100, {3}, scenario_id="S6")
    s7 = run_simulation(100, {3, 4}, scenario_id="S7")
    s8 = run_simulation(100, {3, 4, 5}, scenario_id="S8")

    # S6: heartbeat at t=4 (2 s after t=2) accepted -> stays OPERATIONAL, completes
    assert s6.records[4].watchdog_counter == 2
    assert s6.records[4].safety_state == "OPERATIONAL"
    assert s6.records[5].watchdog_counter == 1
    assert s6.mission_completed and not s6.fault_detected

    # S7: heartbeat at t=5 (3 s after t=2) is at deadline -> timeout wins
    assert s7.records[5].heartbeat is True
    assert s7.records[5].watchdog_counter == 3
    assert s7.records[5].safety_state == "EMERGENCY_STOP"
    assert s7.records[5].actuator_command == STOP
    assert not s7.mission_completed and s7.fault_detected

    # S8: heartbeat at t=6 (4 s after t=2) arrives after timeout -> same outputs as S7
    assert s8.records[5].safety_state == "EMERGENCY_STOP"
    assert s8.records[6].heartbeat is True
    assert s8.records[6].safety_state == "EMERGENCY_STOP"
    assert [(r.position, r.battery, r.actuator_command) for r in s8.records] == [
        (r.position, r.battery, r.actuator_command) for r in s7.records
    ]


# ----------------------------------------------------------------------------- 3. negative checks

def test_requirement_checker_catches_faulty_arbitration():
    """Mutating a single record to violate safety priority must be caught by Req 4."""
    spec = SCENARIOS_BY_ID["S1"]
    result = run_simulation(spec.initial_battery, spec.missing_heartbeats)
    mutated_records = list(result.records)
    mutated_records[0] = replace(mutated_records[0], actuator_command=FORWARD)  # permitted=False at t=0
    mutated = replace(result, records=tuple(mutated_records))
    failures, _ = check_requirements(mutated)
    assert any("Req 4" in failure for failure in failures)


def test_requirement_checker_catches_late_emergency_stop():
    """Delaying EMERGENCY_STOP by 1 second in S9 must be caught by Req 8/9."""
    spec = SCENARIOS_BY_ID["S9"]
    result = run_simulation(spec.initial_battery, spec.missing_heartbeats)
    mutated_records = list(result.records)
    mutated_records[3] = replace(mutated_records[3], safety_state="INIT")
    mutated = replace(result, records=tuple(mutated_records))
    failures, _ = check_requirements(mutated)
    assert any("Req 8/9" in failure for failure in failures)


# ----------------------------------------------------------------------------- 4. artifacts & docs consistency

def test_simulation_logs_belong_to_current_generated_controllers():
    digests = controller_sha256()

    log_text = SIM_LOG.read_text(encoding="utf-8")
    assert log_text.startswith("# closed-loop simulation of generated controllers: PASS")
    for path, digest in digests.items():
        assert f"{path} sha256: {digest}" in log_text
    for spec in SCENARIOS:
        assert f"{spec.scenario_id} ({spec.title}): PASS" in log_text

    payload = json.loads(SIM_JSON.read_text(encoding="utf-8"))
    assert payload["status"] == "PASS"
    assert payload["controller_sha256"] == digests
    assert [item["scenario_id"] for item in payload["scenarios"]] == [spec.scenario_id for spec in SCENARIOS]
    assert all(item["passed"] for item in payload["scenarios"])


def test_model_change_log_matches_current_baseline_artifacts():
    text = MODEL_CHANGE_LOG.read_text(encoding="utf-8")
    assert text.startswith("# end-to-end model-change demonstration (WATCHDOG_TIMEOUT: 3 -> 4): PASS")
    assert f"baseline uppaal sha256: {_sha256(UPPAAL_MODEL)}" in text
    assert f"queries sha256: {_sha256(QUERIES)}" in text
    assert f"baseline safety_controller.py sha256: {controller_sha256()['generated/safety_controller.py']}" in text
    assert "-		self.WATCHDOG_TIMEOUT = 3" in text
    assert "+		self.WATCHDOG_TIMEOUT = 4" in text


def test_simulation_doc_contains_complete_traceability_table():
    doc = SIM_DOC.read_text(encoding="utf-8")
    traced_reqs = re.findall(r"^\| R(\d+) \|", doc, re.M)
    assert traced_reqs == [str(req_id) for req_id in range(1, 11)]
    for spec in SCENARIOS:
        assert spec.scenario_id in doc, spec.scenario_id
