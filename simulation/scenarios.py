"""Scenario specifications (S1-S11) and requirement assertions (Requirements 1-10).

Scenarios match `docs/scenarios.md` 1:1. Requirement checks implement every
observable acceptance criterion from `docs/requirements.md` at every second.
"""

from __future__ import annotations

from dataclasses import dataclass

from simulation.runtime import (
    BACKWARD,
    BASE_POSITION,
    BATTERY_LOW,
    FORWARD,
    SIMULATION_HORIZON,
    STOP,
    TARGET_POSITION,
    SimulationResult,
)


@dataclass(frozen=True)
class ScenarioSpec:
    """Expected behavior of one validation scenario from `docs/scenarios.md`."""

    scenario_id: str
    title: str
    assignment_category: str
    initial_battery: int
    missing_heartbeats: tuple[int, ...]
    expected_mission_transitions: tuple[tuple[int, str, str], ...]  # (second, from_state, to_state)
    expected_safety_transitions: tuple[tuple[int, str, str], ...]   # (second, from_state, to_state)
    expected_final_mission_state: str
    expected_final_safety_state: str
    expected_final_position: int
    expected_final_battery: int
    horizon: int = SIMULATION_HORIZON


SCENARIOS: tuple[ScenarioSpec, ...] = (
    ScenarioSpec(
        scenario_id="S1",
        title="Normalbetrieb",
        assignment_category="Normalbetrieb",
        initial_battery=100,
        missing_heartbeats=(),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (6, "EXPLORING", "RETURNING"),
            (11, "RETURNING", "COMPLETED"),
        ),
        expected_safety_transitions=((1, "INIT", "OPERATIONAL"),),
        expected_final_mission_state="COMPLETED",
        expected_final_safety_state="OPERATIONAL",
        expected_final_position=0,
        expected_final_battery=90,
    ),
    ScenarioSpec(
        scenario_id="S2",
        title="Akku niedrig",
        assignment_category="Störfall 2 (zusätzlich)",
        initial_battery=9,
        missing_heartbeats=(),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (4, "EXPLORING", "RETURNING"),
            (7, "RETURNING", "COMPLETED"),
        ),
        expected_safety_transitions=((1, "INIT", "OPERATIONAL"),),
        expected_final_mission_state="COMPLETED",
        expected_final_safety_state="OPERATIONAL",
        expected_final_position=0,
        expected_final_battery=3,
    ),
    ScenarioSpec(
        scenario_id="S3",
        title="Akku niedrig genau am Ziel",
        assignment_category="Grenzfall",
        initial_battery=11,
        missing_heartbeats=(),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (6, "EXPLORING", "RETURNING"),
            (11, "RETURNING", "COMPLETED"),
        ),
        expected_safety_transitions=((1, "INIT", "OPERATIONAL"),),
        expected_final_mission_state="COMPLETED",
        expected_final_safety_state="OPERATIONAL",
        expected_final_position=0,
        expected_final_battery=1,
    ),
    ScenarioSpec(
        scenario_id="S4",
        title="Heartbeat-Ausfall auf der Rückfahrt",
        assignment_category="Störfall 1",
        initial_battery=100,
        missing_heartbeats=tuple(range(8, 13)),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (6, "EXPLORING", "RETURNING"),
        ),
        expected_safety_transitions=(
            (1, "INIT", "OPERATIONAL"),
            (10, "OPERATIONAL", "EMERGENCY_STOP"),
        ),
        expected_final_mission_state="RETURNING",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=1,
        expected_final_battery=91,
    ),
    ScenarioSpec(
        scenario_id="S5",
        title="Akku niedrig und Timeout gleichzeitig",
        assignment_category="Störfall 2 (kritische Interaktion)",
        initial_battery=9,
        missing_heartbeats=tuple(range(2, 21)),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (4, "EXPLORING", "RETURNING"),
        ),
        expected_safety_transitions=(
            (1, "INIT", "OPERATIONAL"),
            (4, "OPERATIONAL", "EMERGENCY_STOP"),
        ),
        expected_final_mission_state="RETURNING",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=3,
        expected_final_battery=6,
    ),
    ScenarioSpec(
        scenario_id="S6",
        title="Timeout-Grenze: 1 s davor",
        assignment_category="Zeitlicher Grenzfall (vor Grenze)",
        initial_battery=100,
        missing_heartbeats=(3,),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (6, "EXPLORING", "RETURNING"),
            (11, "RETURNING", "COMPLETED"),
        ),
        expected_safety_transitions=((1, "INIT", "OPERATIONAL"),),
        expected_final_mission_state="COMPLETED",
        expected_final_safety_state="OPERATIONAL",
        expected_final_position=0,
        expected_final_battery=90,
    ),
    ScenarioSpec(
        scenario_id="S7",
        title="Timeout-Grenze: genau daran",
        assignment_category="Zeitlicher Grenzfall (an Grenze)",
        initial_battery=100,
        missing_heartbeats=(3, 4),
        expected_mission_transitions=((0, "IDLE", "EXPLORING"),),
        expected_safety_transitions=(
            (1, "INIT", "OPERATIONAL"),
            (5, "OPERATIONAL", "EMERGENCY_STOP"),
        ),
        expected_final_mission_state="EXPLORING",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=4,
        expected_final_battery=96,
    ),
    ScenarioSpec(
        scenario_id="S8",
        title="Timeout-Grenze: 1 s danach",
        assignment_category="Zeitlicher Grenzfall (nach Grenze)",
        initial_battery=100,
        missing_heartbeats=(3, 4, 5),
        expected_mission_transitions=((0, "IDLE", "EXPLORING"),),
        expected_safety_transitions=(
            (1, "INIT", "OPERATIONAL"),
            (5, "OPERATIONAL", "EMERGENCY_STOP"),
        ),
        expected_final_mission_state="EXPLORING",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=4,
        expected_final_battery=96,
    ),
    ScenarioSpec(
        scenario_id="S9",
        title="Kein Heartbeat nach dem Einschalten",
        assignment_category="Grenzfall",
        initial_battery=100,
        missing_heartbeats=tuple(range(1, 21)),
        expected_mission_transitions=((0, "IDLE", "EXPLORING"),),
        expected_safety_transitions=((3, "INIT", "EMERGENCY_STOP"),),
        expected_final_mission_state="EXPLORING",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=0,
        expected_final_battery=100,
    ),
    ScenarioSpec(
        scenario_id="S10",
        title="Akku beim Start zu niedrig",
        assignment_category="Grenzfall",
        initial_battery=6,
        missing_heartbeats=(),
        expected_mission_transitions=(),
        expected_safety_transitions=((1, "INIT", "OPERATIONAL"),),
        expected_final_mission_state="IDLE",
        expected_final_safety_state="OPERATIONAL",
        expected_final_position=0,
        expected_final_battery=6,
    ),
    ScenarioSpec(
        scenario_id="S11",
        title="Ankunft und Timeout gleichzeitig",
        assignment_category="Grenzfall",
        initial_battery=100,
        missing_heartbeats=tuple(range(9, 21)),
        expected_mission_transitions=(
            (0, "IDLE", "EXPLORING"),
            (6, "EXPLORING", "RETURNING"),
            (11, "RETURNING", "COMPLETED"),
        ),
        expected_safety_transitions=(
            (1, "INIT", "OPERATIONAL"),
            (11, "OPERATIONAL", "EMERGENCY_STOP"),
        ),
        expected_final_mission_state="COMPLETED",
        expected_final_safety_state="EMERGENCY_STOP",
        expected_final_position=0,
        expected_final_battery=90,
    ),
)

SCENARIOS_BY_ID: dict[str, ScenarioSpec] = {spec.scenario_id: spec for spec in SCENARIOS}


@dataclass(frozen=True)
class EvaluationReport:
    """Assertion evaluation result for one simulation run."""

    scenario_id: str
    passed: bool
    failures: tuple[str, ...]
    mission_transitions: tuple[tuple[int, str, str], ...]
    safety_transitions: tuple[tuple[int, str, str], ...]
    normal_conditions_hold: bool


def extract_transitions(
    initial_state: str,
    records: tuple,
    attribute: str,
) -> tuple[tuple[int, str, str], ...]:
    """Return every (second, previous_state, new_state) transition in the run."""
    transitions: list[tuple[int, str, str]] = []
    previous_state = initial_state
    for record in records:
        current_state = getattr(record, attribute)
        if current_state != previous_state:
            transitions.append((record.second, previous_state, current_state))
            previous_state = current_state
    return tuple(transitions)


def heartbeats_are_timely(result: SimulationResult) -> bool:
    """Check whether every heartbeat window meets the normal-condition assumption."""
    timeout = result.watchdog_timeout
    last_heartbeat = 0
    for record in result.records:
        if record.second == 0:
            continue
        if record.heartbeat:
            if record.second - last_heartbeat >= timeout:
                return False
            last_heartbeat = record.second
        elif record.second - last_heartbeat >= timeout:
            return False
    return True


def check_requirements(result: SimulationResult) -> tuple[list[str], bool]:
    """Verify all observable acceptance criteria (Requirements 1-10) on every second.

    Parameterized by `result.watchdog_timeout` so the same checks also validate
    model-change runs (e.g. WATCHDOG_TIMEOUT = 4).
    """
    failures: list[str] = []
    init = result.initial_snapshot
    records = result.records
    timeout = result.watchdog_timeout

    # Init check before second 0 (docs/scenarios.md)
    if (
        init.position != BASE_POSITION
        or init.battery != result.initial_battery
        or init.mission_state != "IDLE"
        or init.safety_state != "INIT"
        or init.watchdog_counter != 0
        or init.move_permitted is not False
        or init.mission_request != STOP
        or init.actuator_command != STOP
    ):
        failures.append(f"Init: unexpected power-on snapshot {init}")

    # Requirement 1: Mission starts iff initial_battery > BATTERY_LOW
    if result.initial_battery > BATTERY_LOW:
        if records[0].mission_state != "EXPLORING" or records[0].mission_request != FORWARD:
            failures.append(
                f"Req 1: expected EXPLORING/FORWARD at t=0 for battery={result.initial_battery}, "
                f"got {records[0].mission_state}/{records[0].mission_request}"
            )
    else:
        for record in records:
            if (
                record.mission_state != "IDLE"
                or record.mission_request != STOP
                or record.position != BASE_POSITION
            ):
                failures.append(
                    f"Req 1: low start battery {result.initial_battery} moved or started at t={record.second}"
                )
                break

    # Requirement 2: Turnaround at exact second of TARGET_POSITION or battery <= BATTERY_LOW,
    # at most once, with battery >= position + 1 during RETURNING
    turnaround_seconds = [
        record.second
        for index, record in enumerate(records)
        if record.mission_state == "RETURNING"
        and (index == 0 or records[index - 1].mission_state != "RETURNING")
    ]
    if len(turnaround_seconds) > 1:
        failures.append(f"Req 2: turned around more than once at {turnaround_seconds}")

    if result.initial_battery > BATTERY_LOW:
        expected_turnaround = next(
            (
                record.second
                for record in records
                if record.position >= TARGET_POSITION or record.battery <= BATTERY_LOW
            ),
            None,
        )
        observed_turnaround = turnaround_seconds[0] if turnaround_seconds else None
        if observed_turnaround != expected_turnaround:
            failures.append(
                f"Req 2: expected turnaround at t={expected_turnaround}, observed t={observed_turnaround}"
            )

    for record in records:
        if record.mission_state == "RETURNING" and record.battery < record.position + 1:
            failures.append(
                f"Req 2: insufficient return reserve at t={record.second} "
                f"(battery={record.battery}, position={record.position})"
            )

    # Requirement 3: At base during return -> COMPLETED, STOP, stays at base forever
    completed_second = next(
        (record.second for record in records if record.mission_state == "COMPLETED"),
        None,
    )
    if turnaround_seconds:
        turn_second = turnaround_seconds[0]
        base_return = next(
            (
                record.second
                for record in records
                if record.second > turn_second and record.position == BASE_POSITION
            ),
            None,
        )
        if completed_second != base_return:
            failures.append(
                f"Req 3: expected COMPLETED at t={base_return}, observed t={completed_second}"
            )
    if completed_second is not None:
        for record in records[completed_second:]:
            if (
                record.mission_state != "COMPLETED"
                or record.mission_request != STOP
                or record.position != BASE_POSITION
            ):
                failures.append(f"Req 3: left COMPLETED or BASE_POSITION at t={record.second}")
                break

    # Requirement 4: Safety priority in arbitration (at init and every second)
    if init.move_permitted or init.actuator_command != STOP:
        failures.append("Req 4: actuator not STOP without permission at init")
    for record in records:
        expected_command = record.mission_request if record.move_permitted else STOP
        if record.actuator_command != expected_command:
            failures.append(
                f"Req 4: arbitration mismatch at t={record.second} "
                f"(permitted={record.move_permitted}, req={record.mission_request}, cmd={record.actuator_command})"
            )

    # Requirements 5, 6, 8, 9: Watchdog timing, permission lifecycle, latching emergency stop
    last_accepted_hb = 0
    first_accepted_hb: int | None = None
    expected_estop_second: int | None = None
    observed_estop_second = next(
        (record.second for record in records if record.safety_state == "EMERGENCY_STOP"),
        None,
    )

    for record in records:
        elapsed = record.second - last_accepted_hb
        if expected_estop_second is None:
            if elapsed >= timeout:
                expected_estop_second = record.second
            elif record.heartbeat:
                if first_accepted_hb is None:
                    first_accepted_hb = record.second
                last_accepted_hb = record.second

        # Req 5: no permission before first accepted heartbeat; permission while operational
        if first_accepted_hb is None or record.second < first_accepted_hb:
            if record.move_permitted or record.position != BASE_POSITION:
                failures.append(f"Req 5: permission or motion before first heartbeat at t={record.second}")
        elif expected_estop_second is None or record.second < expected_estop_second:
            if not record.move_permitted:
                failures.append(f"Req 5: expected move_permitted=True at t={record.second}")

    # Req 8 & 9: exact timeout deadline (never early, never late)
    if observed_estop_second != expected_estop_second:
        failures.append(
            f"Req 8/9: expected EMERGENCY_STOP at t={expected_estop_second}, observed t={observed_estop_second}"
        )

    # Req 6: once in EMERGENCY_STOP, never leaves, always STOP, position never changes
    if observed_estop_second is not None:
        stop_position = records[observed_estop_second].position
        for record in records[observed_estop_second:]:
            if (
                record.safety_state != "EMERGENCY_STOP"
                or record.move_permitted
                or record.actuator_command != STOP
                or record.position != stop_position
            ):
                failures.append(f"Req 6: Rover did not remain stopped after EMERGENCY_STOP at t={record.second}")
                break

    # Requirement 7: Track bounds and no outward commands at endpoints
    for record in records:
        if not (BASE_POSITION <= record.position <= TARGET_POSITION):
            failures.append(f"Req 7: position out of bounds at t={record.second}: {record.position}")
        if record.position == TARGET_POSITION and record.actuator_command == FORWARD:
            failures.append(f"Req 7: FORWARD command at TARGET_POSITION at t={record.second}")
        if record.position == BASE_POSITION and record.actuator_command == BACKWARD:
            failures.append(f"Req 7: BACKWARD command at BASE_POSITION at t={record.second}")

    # Requirement 9 (timely heartbeats -> never emergency stop) & Requirement 10 (progress)
    timely = heartbeats_are_timely(result)
    if timely and observed_estop_second is not None:
        failures.append(f"Req 9: unexpected EMERGENCY_STOP at t={observed_estop_second} with timely heartbeats")

    normal_conditions = result.initial_battery > BATTERY_LOW and timely
    if normal_conditions:
        track_length = TARGET_POSITION - BASE_POSITION
        max_turnaround = (timeout - 1) + track_length
        if not turnaround_seconds or turnaround_seconds[0] > max_turnaround:
            failures.append(
                f"Req 10: expected turnaround by t={max_turnaround}, observed {turnaround_seconds}"
            )
        elif completed_second is None or completed_second > turnaround_seconds[0] + track_length:
            failures.append(
                f"Req 10: expected completion within {track_length}s after turnaround "
                f"t={turnaround_seconds[0]}, observed t={completed_second}"
            )

    return failures, normal_conditions


def evaluate_scenario(result: SimulationResult, spec: ScenarioSpec) -> EvaluationReport:
    """Check all requirement criteria AND exact scenario transitions/final state."""
    failures, normal_conditions = check_requirements(result)

    mission_transitions = extract_transitions(
        result.initial_snapshot.mission_state, result.records, "mission_state"
    )
    safety_transitions = extract_transitions(
        result.initial_snapshot.safety_state, result.records, "safety_state"
    )

    if mission_transitions != spec.expected_mission_transitions:
        failures.append(
            f"Scenario {spec.scenario_id}: mission transitions {mission_transitions} "
            f"!= expected {spec.expected_mission_transitions}"
        )
    if safety_transitions != spec.expected_safety_transitions:
        failures.append(
            f"Scenario {spec.scenario_id}: safety transitions {safety_transitions} "
            f"!= expected {spec.expected_safety_transitions}"
        )

    final_record = result.records[-1]
    observed_final = (
        final_record.mission_state,
        final_record.safety_state,
        final_record.position,
        final_record.battery,
    )
    expected_final = (
        spec.expected_final_mission_state,
        spec.expected_final_safety_state,
        spec.expected_final_position,
        spec.expected_final_battery,
    )
    if observed_final != expected_final:
        failures.append(
            f"Scenario {spec.scenario_id}: final state {observed_final} != expected {expected_final}"
        )

    # Special watchdog check documented for S6 (docs/scenarios.md)
    if spec.scenario_id == "S6":
        if result.records[4].watchdog_counter != 2 or result.records[5].watchdog_counter != 1:
            failures.append(
                f"Scenario S6: expected watchdog_counter=2 at t=4 and 1 at t=5, got "
                f"{result.records[4].watchdog_counter} and {result.records[5].watchdog_counter}"
            )

    return EvaluationReport(
        scenario_id=spec.scenario_id,
        passed=not failures,
        failures=tuple(failures),
        mission_transitions=mission_transitions,
        safety_transitions=safety_transitions,
        normal_conditions_hold=normal_conditions,
    )
