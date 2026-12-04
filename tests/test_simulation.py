"""Stage 05 core simulation tests (V2)."""

from __future__ import annotations

from dataclasses import fields, replace
import hashlib
import json
from pathlib import Path
import re

import pytest

from test_codegen_feasibility import gen, run  # noqa: F401  (gen is a fixture)

from simulation import controllers
from simulation.runtime import (
    CycleRecord,
    HALT,
    HIN,
    MANUAL,
    RETURN,
    STOP,
    WEG,
    MissionController,
    RoverEnvironment,
    SafetyController,
    arbitrate,
    controller_sha256,
    run_simulation,
)
from simulation import scenarios as oracle
from simulation.scenarios import (
    AREA_LIMIT,
    MODEL_CHANGE_SCENARIOS,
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
ASSUMPTIONS_DOC = ROOT / "docs" / "assumptions.md"
VALIDATION_DOC = ROOT / "docs" / "validation.md"
UPPAAL_MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
QUERIES = ROOT / "verification" / "lunar_rover.q"


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _run(spec, mission_cls=MissionController, safety_cls=SafetyController):
    return run_simulation(spec.initial_battery, spec.missing_heartbeats, spec.driver_inputs, spec.horizon,
                          spec.scenario_id, spec.title, mission_cls, safety_cls)


# ----------------------------------------------------------------------------- 1. runtime & environment

@pytest.mark.parametrize(
    "mission_request, move_permitted, expected",
    [
        (STOP, False, STOP),
        (MANUAL, False, STOP),
        (RETURN, False, STOP),
        (STOP, True, STOP),
        (MANUAL, True, MANUAL),
        (RETURN, True, RETURN),
    ],
)
def test_arbitrate_truth_table(mission_request, move_permitted, expected):
    """All 6 combinations of mission_request x move_permitted (R4)."""
    assert arbitrate(mission_request, move_permitted) == expected


def test_runtime_uses_the_stage_04_integration():
    """No second arbitration and no own command values: everything comes from simulation/controllers.py."""
    assert arbitrate is controllers.arbitrate
    assert (STOP, MANUAL, RETURN) == (controllers.STOP, controllers.MANUAL, controllers.RETURN)


# (command, driver input, distance before) -> (distance change, battery change) of the core simulation
# (docs/assumptions.md, Kernsimulation). Battery 10 before.
RESPONSE = {
    (STOP, WEG, 2): (0, 0), (STOP, HIN, 2): (0, 0), (STOP, HALT, 2): (0, 0),
    (MANUAL, HALT, 2): (0, 0), (MANUAL, WEG, 2): (+1, -1), (MANUAL, HIN, 2): (-1, -1),
    (MANUAL, WEG, 0): (+1, -1), (MANUAL, HIN, 0): (0, 0),          # at the base HIN = HALT
    (RETURN, WEG, 2): (-1, -1), (RETURN, HALT, 2): (-1, -1), (RETURN, HIN, 2): (-1, -1),
    (RETURN, WEG, 0): (0, 0),                                        # RETURN at the base: the rover stands
    (MANUAL, WEG, AREA_LIMIT): (+1, -1),                             # the environment does not enforce R7
}


@pytest.mark.parametrize("command, driver_input, distance", RESPONSE)
def test_environment_response(command, driver_input, distance):
    env = RoverEnvironment(initial_battery=10, missing_heartbeats=set())
    env.distance = distance
    env.apply_command(command, driver_input)
    assert (env.distance - distance, env.battery - 10) == RESPONSE[(command, driver_input, distance)]


def test_environment_power_on_heartbeats_and_empty_battery():
    env = RoverEnvironment(initial_battery=1, missing_heartbeats={3})
    assert (env.battery, env.distance) == (1, 0)  # A6: power-on in the base zone
    assert [env.heartbeat_at(t) for t in range(5)] == [False, True, True, False, True]
    env.apply_command(MANUAL, WEG)
    assert (env.distance, env.battery) == (1, 0)
    env.apply_command(RETURN, WEG)  # empty battery: no movement (A1)
    env.apply_command(MANUAL, WEG)
    assert (env.distance, env.battery) == (1, 0)


def test_environment_rejects_invalid_values():
    with pytest.raises(ValueError):
        RoverEnvironment(initial_battery=101, missing_heartbeats=set())
    env = RoverEnvironment(initial_battery=10, missing_heartbeats=set())
    with pytest.raises(ValueError):
        env.apply_command(MANUAL, "BOOST")
    with pytest.raises(ValueError):
        env.apply_command(99, WEG)
    with pytest.raises(ValueError):
        run_simulation(10, (), (WEG,) * 5, horizon=20)


# ----------------------------------------------------------------------------- 2. scenarios S1-S13

def test_all_thirteen_scenarios_are_defined():
    assert [spec.scenario_id for spec in SCENARIOS] == [f"S{i}" for i in range(1, 14)]
    for spec in SCENARIOS:
        assert len(spec.driver_inputs) == spec.horizon + 1 == 21
        assert set(spec.driver_inputs) <= {HALT, WEG, HIN}


@pytest.mark.parametrize("spec", SCENARIOS, ids=[spec.scenario_id for spec in SCENARIOS])
def test_scenario_passes_all_assertions(spec):
    report = evaluate_scenario(_run(spec), spec)
    assert report.passed, "\n".join(report.failures)


def test_normal_conditions_hold_exactly_in_the_documented_scenarios():
    """docs/scenarios.md: timely heartbeats (and the normal conditions) in S1, S2, S3, S6, S10, S12, S13."""
    normal = {spec.scenario_id for spec in SCENARIOS if check_requirements(_run(spec))[1]}
    assert normal == {"S1", "S2", "S3", "S6", "S10", "S12", "S13"}


@pytest.mark.parametrize("spec", SCENARIOS, ids=[spec.scenario_id for spec in SCENARIOS])
def test_logged_values_follow_the_command(spec):
    """Every second of every log: STOP stands, MANUAL follows the driver, RETURN drives toward the base."""
    records = _run(spec).records
    for now, after in zip(records, records[1:]):
        change = (after.distance - now.distance, after.battery - now.battery)
        toward_base = (-1, -1) if now.distance > 0 else (0, 0)
        if now.actuator_command == MANUAL:
            expected = {HALT: (0, 0), WEG: (+1, -1), HIN: toward_base}[now.driver_input]
        elif now.actuator_command == RETURN:
            expected = toward_base
        else:
            expected = (0, 0)
        assert change == expected, (spec.scenario_id, now.second)


@pytest.mark.parametrize("spec", SCENARIOS, ids=[spec.scenario_id for spec in SCENARIOS])
def test_core_simulation_equals_the_stage_02_cycle(gen, spec):
    """Same per-second log as the minimal cycle of tests/test_codegen_feasibility.py with the controllers
    translated directly from the UPPAAL model (independent of itemis CREATE and of simulation/runtime.py).
    Both log watchdog_counter before the SC step (docs/interfaces.md); every column is compared."""
    reference = run(gen, spec.initial_battery, set(spec.missing_heartbeats), spec.horizon,
                    lambda second: spec.driver_inputs[second])
    columns = [field.name for field in fields(CycleRecord)]
    assert set(reference[0]) == set(columns)
    observed = [{key: getattr(record, key) for key in columns} for record in _run(spec).records]
    assert observed == [{key: entry[key] for key in columns} for entry in reference]


def test_timing_boundary_variants_s6_s7_s8():
    """S6 (before), S7 (at), S8 (after) show the WATCHDOG_TIMEOUT = 3 semantics."""
    s6, s7, s8 = (_run(SCENARIOS_BY_ID[sid]) for sid in ("S6", "S7", "S8"))

    # S6: heartbeat at t=4 (2 s after t=2) accepted -> stays OPERATIONAL, completes
    assert s6.records[4].heartbeat and s6.records[4].watchdog_counter == 2
    assert s6.records[4].safety_state == "OPERATIONAL"
    assert s6.records[5].watchdog_counter == 1
    assert s6.mission_completed and not s6.fault_detected

    # S7: heartbeat at t=5 (3 s after t=2) is at the deadline -> timeout wins, driver input WEG has no effect
    assert s7.records[5].heartbeat is True
    assert s7.records[5].watchdog_counter == 3
    assert s7.records[5].safety_state == "EMERGENCY_STOP"
    assert (s7.records[5].driver_input, s7.records[5].actuator_command) == (WEG, STOP)
    assert (s7.records[6].distance, s7.records[6].battery) == (1, 7)
    assert not s7.mission_completed and s7.fault_detected

    # S8: heartbeat at t=6 (4 s after t=2) arrives after the timeout -> same outputs as S7
    assert s8.records[5].safety_state == "EMERGENCY_STOP"
    assert s8.records[6].heartbeat is True
    assert s8.records[6].safety_state == "EMERGENCY_STOP"
    assert [(r.distance, r.battery, r.actuator_command) for r in s8.records] == [
        (r.distance, r.battery, r.actuator_command) for r in s7.records
    ]


# ----------------------------------------------------------------------------- 3. negative checks

def test_requirement_checker_catches_faulty_arbitration():
    """Mutating a single record to violate safety priority must be caught by R4 (and R11)."""
    result = _run(SCENARIOS_BY_ID["S1"])
    mutated_records = list(result.records)
    mutated_records[0] = replace(mutated_records[0], actuator_command=MANUAL)  # permitted=False at t=0
    failures, _ = check_requirements(replace(result, records=tuple(mutated_records)))
    assert any(failure.startswith("R4") for failure in failures)
    assert any(failure.startswith("R11") for failure in failures)


def test_requirement_checker_catches_late_emergency_stop():
    """Delaying EMERGENCY_STOP by 1 second in S9 must be caught by R8/R9."""
    result = _run(SCENARIOS_BY_ID["S9"])
    mutated_records = list(result.records)
    mutated_records[3] = replace(mutated_records[3], safety_state="INIT")
    failures, _ = check_requirements(replace(result, records=tuple(mutated_records)))
    assert any(failure.startswith("R8/R9") for failure in failures)


def test_requirement_checker_catches_area_and_energy_violations():
    result = _run(SCENARIOS_BY_ID["S12"])
    mutated_records = list(result.records)
    mutated_records[6] = replace(mutated_records[6], distance=AREA_LIMIT + 1)
    mutated_records[7] = replace(mutated_records[7], battery=0)
    failures, _ = check_requirements(replace(result, records=tuple(mutated_records)))
    assert any(failure.startswith("R7") for failure in failures)
    assert any(failure.startswith("R12") for failure in failures)


class _NoAreaLimit(MissionController):
    """Faulty MC for the test only: returns at distance 5 instead of 4. generated/ is not touched."""

    def __init__(self):
        super().__init__()
        self.AREA_LIMIT = 5


class _NoReserve(MissionController):
    """Faulty MC for the test only: reserve 0 instead of 1."""

    def __init__(self):
        super().__init__()
        self.BATTERY_RESERVE = 0


class _LateWatchdog(SafetyController):
    """Faulty SC for the test only: timeout 4 instead of 3, but the scenarios still expect 3."""

    def __init__(self):
        super().__init__()
        self.WATCHDOG_TIMEOUT = 4


@pytest.mark.parametrize("scenario_id, mission_cls, safety_cls, marker", [
    ("S12", _NoAreaLimit, SafetyController, "R7"),
    ("S2", _NoReserve, SafetyController, "R12"),
    ("S7", MissionController, _LateWatchdog, "Scenario S7"),
    ("S9", MissionController, _LateWatchdog, "R8/R9"),  # timeout checked against the documented 3 s
])
def test_faulty_controllers_fail_the_scenario(scenario_id, mission_cls, safety_cls, marker):
    spec = SCENARIOS_BY_ID[scenario_id]
    report = evaluate_scenario(_run(spec, mission_cls, safety_cls), spec)
    assert not report.passed
    assert any(failure.startswith(marker) for failure in report.failures), report.failures


def test_oracle_parameters_equal_the_documented_values():
    """The oracle takes AREA_LIMIT, BATTERY_RESERVE and WATCHDOG_TIMEOUT from docs/assumptions.md, not from the
    generated code."""
    doc = ASSUMPTIONS_DOC.read_text(encoding="utf-8")
    documented = {name: int(value) for name, value in re.findall(r"^\| `(\w+)` \| (\d+) ", doc, re.M)}
    assert documented["AREA_LIMIT"] == oracle.AREA_LIMIT == 4
    assert documented["BATTERY_RESERVE"] == oracle.BATTERY_RESERVE == 1
    assert documented["WATCHDOG_TIMEOUT"] == oracle.WATCHDOG_TIMEOUT == 3
    assert oracle.MODEL_CHANGE_TIMEOUT == 4
    assert all(spec.watchdog_timeout == 3 for spec in SCENARIOS)


# ----------------------------------------------------------------------------- 4. model-change expectations

def test_model_change_expectations_cover_the_affected_scenarios():
    """docs/assumptions.md: the change affects S4, S5, S6, S7, S8, S9 and S11. Inputs stay the same."""
    assert [spec.scenario_id for spec in MODEL_CHANGE_SCENARIOS] == ["S4", "S5", "S6", "S7", "S8", "S9", "S11"]
    for spec in MODEL_CHANGE_SCENARIOS:
        base = SCENARIOS_BY_ID[spec.scenario_id]
        assert spec.watchdog_timeout == 4
        assert (spec.initial_battery, spec.driver_inputs, spec.missing_heartbeats) == (
            base.initial_battery, base.driver_inputs, base.missing_heartbeats)


@pytest.mark.parametrize("spec", MODEL_CHANGE_SCENARIOS, ids=[spec.scenario_id for spec in MODEL_CHANGE_SCENARIOS])
def test_model_change_expectations_reject_the_baseline_controllers(spec):
    """The 4 s expectations are not met by the unchanged 3 s controllers, so the demonstration can fail."""
    report = evaluate_scenario(_run(spec), spec)
    assert not report.passed
    assert any(failure.startswith("Parameter") for failure in report.failures)


@pytest.mark.parametrize("spec", MODEL_CHANGE_SCENARIOS, ids=[spec.scenario_id for spec in MODEL_CHANGE_SCENARIOS])
def test_model_change_expectations_fit_a_4_s_watchdog(spec):
    """Quick check without itemis CREATE: the generated SC with only the constant set to 4 meets the expectations.
    The real check with regenerated code is make model-change-demo."""
    report = evaluate_scenario(_run(spec, MissionController, _LateWatchdog), spec)
    assert report.passed, "\n".join(report.failures)


# ----------------------------------------------------------------------------- 5. artifacts & docs consistency

def test_simulation_logs_belong_to_current_generated_controllers():
    digests = controller_sha256()

    log_text = SIM_LOG.read_text(encoding="utf-8")
    assert log_text.startswith("# core simulation of generated controllers (V2): PASS")
    for path, digest in digests.items():
        assert f"{path} sha256: {digest}" in log_text
    for spec in SCENARIOS:
        assert f"{spec.scenario_id} ({spec.title}): PASS" in log_text

    payload = json.loads(SIM_JSON.read_text(encoding="utf-8"))
    assert payload["status"] == "PASS"
    assert payload["controller_sha256"] == digests
    assert [item["scenario_id"] for item in payload["scenarios"]] == [spec.scenario_id for spec in SCENARIOS]
    assert all(item["passed"] for item in payload["scenarios"])
    for item, spec in zip(payload["scenarios"], SCENARIOS):
        assert [entry["driver_input"] for entry in item["trace"]] == list(spec.driver_inputs)
        assert item["trace"] == [record.to_dict() for record in _run(spec).records]


def test_model_change_log_matches_current_baseline_artifacts():
    text = MODEL_CHANGE_LOG.read_text(encoding="utf-8")
    assert text.startswith("# end-to-end model-change demonstration (WATCHDOG_TIMEOUT: 3 -> 4): PASS")
    assert f"baseline uppaal sha256: {_sha256(UPPAAL_MODEL)}" in text
    assert f"queries sha256: {_sha256(QUERIES)}" in text
    assert f"baseline safety_controller.py sha256: {controller_sha256()['generated/safety_controller.py']}" in text
    assert "--- 0. Model change (temporary copies) ---\nstatus: PASS" in text
    assert "lunar_rover.xml: 'WATCHDOG_TIMEOUT = 3;' -> 'WATCHDOG_TIMEOUT = 4;'" in text
    assert "safety_controller.ysc: 'WATCHDOG_TIMEOUT: integer = 3' -> 'WATCHDOG_TIMEOUT: integer = 4'" in text
    assert "-		self.WATCHDOG_TIMEOUT = 3" in text
    assert "+		self.WATCHDOG_TIMEOUT = 4" in text
    assert ("safety_controller.py changed lines: removed ['self.WATCHDOG_TIMEOUT = 3'], "
            "added ['self.WATCHDOG_TIMEOUT = 4']") in text
    assert "mission_controller.py changed: no (byte-identical)" in text
    assert "N1: expected NOT satisfied, observed NOT satisfied" in text
    for query in [f"E{i}" for i in range(1, 9)] + [f"P{i}" for i in range(1, 11)]:
        assert f"  {query}: expected satisfied, observed satisfied" in text
    for spec in SCENARIOS:
        if spec.scenario_id in {s.scenario_id for s in MODEL_CHANGE_SCENARIOS}:
            assert f"{spec.scenario_id} ({spec.title}): PASS\n" in text
        else:
            assert f"{spec.scenario_id} ({spec.title}): PASS | per-second log identical to WD=3: yes" in text
    assert "FAILURE" not in text
    assert "unchanged: yes" in text
    assert "temporary directory removed: yes" in text


def test_simulation_doc_lists_all_scenarios_and_commands():
    doc = SIM_DOC.read_text(encoding="utf-8")
    assert "(V2)" in doc.splitlines()[0]
    for spec in SCENARIOS:
        assert f"| {spec.scenario_id} |" in doc, spec.scenario_id
    for command in ("make simulate", "make model-change-demo", "make test"):
        assert command in doc


def test_validation_doc_traces_every_requirement_and_scenario():
    """docs/validation.md: one matrix row per requirement, one result row per scenario, and every query ID and
    test name it cites exists."""
    doc = VALIDATION_DOC.read_text(encoding="utf-8")
    for number in range(1, 13):
        assert f"| R{number} |" in doc, number
    for spec in SCENARIOS:
        assert f"| {spec.scenario_id} |" in doc, spec.scenario_id
    queries = set(re.findall(r"^/\*\s*([EPN]\d+)\b", QUERIES.read_text(encoding="utf-8"), re.M))
    assert set(re.findall(r"\b([EPN]\d+)\b", doc)) <= queries
    test_sources = "".join(path.read_text(encoding="utf-8") for path in (ROOT / "tests").glob("test_*.py"))
    for name in set(re.findall(r"`(test_\w+)`", doc)):
        assert f"def {name}(" in test_sources, name
