"""Scenario specifications (S1-S13) and requirement assertions (R1-R12), V2.

Scenarios match `docs/scenarios.md` 1:1. `check_requirements` checks the observable acceptance criteria of
`docs/requirements.md` at every logged second. It is the test oracle: it uses the documented parameter values of
`docs/assumptions.md` and never feeds anything back into the simulation. The watchdog timeout the oracle expects is
one of these documented values (or 4 s for the model change), never the constant of the controller under test.

MODEL_CHANGE_SCENARIOS holds the expectations for WATCHDOG_TIMEOUT = 4 (Stage 06, docs/validation.md): the seven
affected scenarios with the same inputs, but their own expected events and final states, worked out by hand from
the cycle of `docs/interfaces.md` before the model-change demonstration runs.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

from simulation.runtime import (
    HALT,
    HIN,
    MANUAL,
    RETURN,
    SIMULATION_HORIZON,
    STOP,
    WEG,
    SimulationResult,
)

# Documented parameters for the oracle (docs/assumptions.md). The simulation itself does not use them.
AREA_LIMIT = 4
BATTERY_RESERVE = 1
WATCHDOG_TIMEOUT = 3
MODEL_CHANGE_TIMEOUT = 4  # planned model change (docs/assumptions.md, Geplante Modelländerung)


def _driver(inputs_by_second: dict[int, str], default: str) -> tuple[str, ...]:
    return tuple(inputs_by_second.get(second, default) for second in range(SIMULATION_HORIZON + 1))


# docs/scenarios.md: "wie S1" = 0-2 WEG, 3 HALT, 4 HIN, from 5 WEG
S1_DRIVER = _driver({3: HALT, 4: HIN}, WEG)
S1_DRIVER_TEXT = "0-2 WEG, 3 HALT, 4 HIN, ab 5 WEG"
ALWAYS_WEG = _driver({}, WEG)
ALWAYS_WEG_TEXT = "immer WEG"


@dataclass(frozen=True)
class ScenarioSpec:
    """Expected behavior of one validation scenario from `docs/scenarios.md`."""

    scenario_id: str
    title: str
    assignment_category: str
    initial_battery: int
    driver_text: str
    driver_inputs: tuple[str, ...]
    missing_heartbeats: tuple[int, ...]
    expected_mission_transitions: tuple[tuple[int, str, str], ...]  # (second, from_state, to_state)
    expected_safety_transitions: tuple[tuple[int, str, str], ...]   # (second, from_state, to_state)
    expected_values: tuple[tuple[int, int, int], ...]               # (second, distance, battery) of an event
    expected_final_mission_state: str
    expected_final_safety_state: str
    expected_final_distance: int
    expected_final_battery: int
    horizon: int = SIMULATION_HORIZON
    watchdog_timeout: int = WATCHDOG_TIMEOUT                         # expected by the oracle, not read from code
    expected_watchdog: tuple[tuple[int, int], ...] = ()               # (second, logged watchdog_counter)


START = (0, "IDLE", "EXPLORING")
FIRST_HEARTBEAT = (1, "INIT", "OPERATIONAL")


def _s1_like(scenario_id, title, category, missing, mission, safety, values, final, watchdog=()) -> ScenarioSpec:
    """Scenario that starts like S1: start battery 10, driver as in S1."""
    return ScenarioSpec(scenario_id, title, category, 10, S1_DRIVER_TEXT, S1_DRIVER, tuple(missing),
                        mission, safety, values, *final, expected_watchdog=watchdog)


SCENARIOS: tuple[ScenarioSpec, ...] = (
    _s1_like("S1", "Normalbetrieb", "Normalbetrieb", (),
             (START, (7, "EXPLORING", "RETURNING"), (10, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
             ((3, 2, 8), (4, 2, 8), (7, 3, 5), (10, 0, 2)), ("COMPLETED", "OPERATIONAL", 0, 2)),
    ScenarioSpec("S2", "Fahrer will zu weit", "Störfall 2 (zusätzlich: Fahrer gegen Energieschutz)", 6,
                 ALWAYS_WEG_TEXT, ALWAYS_WEG, (),
                 (START, (3, "EXPLORING", "RETURNING"), (5, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
                 ((3, 2, 4), (5, 0, 2)), "COMPLETED", "OPERATIONAL", 0, 2),
    ScenarioSpec("S3", "Energiegrenze genau am Gebietsrand", "Grenzfall", 9, ALWAYS_WEG_TEXT, ALWAYS_WEG, (),
                 (START, (5, "EXPLORING", "RETURNING"), (9, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
                 ((5, 4, 5), (9, 0, 1)), "COMPLETED", "OPERATIONAL", 0, 1),
    _s1_like("S4", "Heartbeat-Ausfall auf der Rückfahrt", "Störfall 1", range(7, 12),
             (START, (7, "EXPLORING", "RETURNING")),
             (FIRST_HEARTBEAT, (9, "OPERATIONAL", "EMERGENCY_STOP")),
             ((7, 3, 5), (9, 1, 3)), ("RETURNING", "EMERGENCY_STOP", 1, 3)),
    _s1_like("S5", "Rückfahrt und Timeout gleichzeitig", "Störfall 2 (kritische Interaktion)", range(5, 21),
             (START, (7, "EXPLORING", "RETURNING")),
             (FIRST_HEARTBEAT, (7, "OPERATIONAL", "EMERGENCY_STOP")),
             ((7, 3, 5),), ("RETURNING", "EMERGENCY_STOP", 3, 5)),
    _s1_like("S6", "Timeout-Grenze: 1 s davor", "Zeitlicher Grenzfall (vor der Grenze)", (3,),
             (START, (7, "EXPLORING", "RETURNING"), (10, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
             ((7, 3, 5), (10, 0, 2)), ("COMPLETED", "OPERATIONAL", 0, 2), ((4, 2), (5, 1))),
    _s1_like("S7", "Timeout-Grenze: genau daran", "Zeitlicher Grenzfall (an der Grenze)", (3, 4),
             (START,), (FIRST_HEARTBEAT, (5, "OPERATIONAL", "EMERGENCY_STOP")),
             ((5, 1, 7),), ("EXPLORING", "EMERGENCY_STOP", 1, 7), ((5, 3), (6, 3))),
    _s1_like("S8", "Timeout-Grenze: 1 s danach", "Zeitlicher Grenzfall (nach der Grenze)", (3, 4, 5),
             (START,), (FIRST_HEARTBEAT, (5, "OPERATIONAL", "EMERGENCY_STOP")),
             ((5, 1, 7),), ("EXPLORING", "EMERGENCY_STOP", 1, 7), ((5, 3), (6, 3))),
    _s1_like("S9", "Kein Heartbeat nach dem Einschalten", "Grenzfall", range(1, 21),
             (START,), ((3, "INIT", "EMERGENCY_STOP"),),
             ((3, 0, 10),), ("EXPLORING", "EMERGENCY_STOP", 0, 10), ((2, 2), (3, 3), (4, 3))),
    ScenarioSpec("S10", "Akku beim Start zu niedrig", "Grenzfall", 2, S1_DRIVER_TEXT, S1_DRIVER, (),
                 (), (FIRST_HEARTBEAT,), (), "IDLE", "OPERATIONAL", 0, 2),
    _s1_like("S11", "Ankunft und Timeout gleichzeitig", "Grenzfall", range(8, 21),
             (START, (7, "EXPLORING", "RETURNING"), (10, "RETURNING", "COMPLETED")),
             (FIRST_HEARTBEAT, (10, "OPERATIONAL", "EMERGENCY_STOP")),
             ((10, 0, 2),), ("COMPLETED", "EMERGENCY_STOP", 0, 2)),
    ScenarioSpec("S12", "Fahrer will das Gebiet verlassen", "Störfall 2 (zusätzlich: Fahrer gegen Gebietsschutz)",
                 20, ALWAYS_WEG_TEXT, ALWAYS_WEG, (),
                 (START, (5, "EXPLORING", "RETURNING"), (9, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
                 ((5, 4, 16), (9, 0, 12)), "COMPLETED", "OPERATIONAL", 0, 12),
    ScenarioSpec("S13", "Kleinster Startakku", "Grenzfall", 3, ALWAYS_WEG_TEXT, ALWAYS_WEG, (),
                 (START, (2, "EXPLORING", "RETURNING"), (3, "RETURNING", "COMPLETED")), (FIRST_HEARTBEAT,),
                 ((0, 0, 3), (2, 1, 2), (3, 0, 1)), "COMPLETED", "OPERATIONAL", 0, 1),
)

SCENARIOS_BY_ID: dict[str, ScenarioSpec] = {spec.scenario_id: spec for spec in SCENARIOS}


def _with_timeout_4(scenario_id, mission, safety, values, final, watchdog=()) -> ScenarioSpec:
    """Same inputs as the scenario in SCENARIOS, expectations for WATCHDOG_TIMEOUT = 4 (all given explicitly)."""
    mission_state, safety_state, distance, battery = final
    return replace(SCENARIOS_BY_ID[scenario_id], expected_mission_transitions=mission,
                   expected_safety_transitions=safety, expected_values=values,
                   expected_final_mission_state=mission_state, expected_final_safety_state=safety_state,
                   expected_final_distance=distance, expected_final_battery=battery,
                   watchdog_timeout=MODEL_CHANGE_TIMEOUT, expected_watchdog=watchdog)


# Expectations for WATCHDOG_TIMEOUT = 4, derived by hand from docs/interfaces.md: the emergency stop comes 4 s
# after the last accepted heartbeat (or power-on), a heartbeat 3 s after the last one is now accepted.
RETURN_AT_7 = (7, "EXPLORING", "RETURNING")
COMPLETED_AT_10 = (10, "RETURNING", "COMPLETED")
MODEL_CHANGE_SCENARIOS: tuple[ScenarioSpec, ...] = (
    # last accepted heartbeat 6 -> stop at 10, the same second the rover reaches the base
    _with_timeout_4("S4", (START, RETURN_AT_7, COMPLETED_AT_10),
                    (FIRST_HEARTBEAT, (10, "OPERATIONAL", "EMERGENCY_STOP")),
                    ((7, 3, 5), (10, 0, 2)), ("COMPLETED", "EMERGENCY_STOP", 0, 2)),
    # last accepted heartbeat 4 -> stop at 8, after one second of return
    _with_timeout_4("S5", (START, RETURN_AT_7), (FIRST_HEARTBEAT, (8, "OPERATIONAL", "EMERGENCY_STOP")),
                    ((7, 3, 5), (8, 2, 4)), ("RETURNING", "EMERGENCY_STOP", 2, 4)),
    # heartbeat 2 s after the last one accepted, as before
    _with_timeout_4("S6", (START, RETURN_AT_7, COMPLETED_AT_10), (FIRST_HEARTBEAT,),
                    ((7, 3, 5), (10, 0, 2)), ("COMPLETED", "OPERATIONAL", 0, 2), ((4, 2), (5, 1))),
    # heartbeat 3 s after the last one is now 1 s before the deadline: accepted, run as S1
    _with_timeout_4("S7", (START, RETURN_AT_7, COMPLETED_AT_10), (FIRST_HEARTBEAT,),
                    ((5, 1, 7), (7, 3, 5), (10, 0, 2)), ("COMPLETED", "OPERATIONAL", 0, 2), ((5, 3), (6, 1))),
    # heartbeat 4 s after the last one is exactly at the deadline: ignored, stop at 6
    _with_timeout_4("S8", (START,), (FIRST_HEARTBEAT, (6, "OPERATIONAL", "EMERGENCY_STOP")),
                    ((5, 1, 7), (6, 2, 6)), ("EXPLORING", "EMERGENCY_STOP", 2, 6), ((5, 3), (6, 4), (7, 4))),
    # no heartbeat: stop at 4, the rover never moves
    _with_timeout_4("S9", (START,), ((4, "INIT", "EMERGENCY_STOP"),),
                    ((4, 0, 10),), ("EXPLORING", "EMERGENCY_STOP", 0, 10), ((3, 3), (4, 4), (5, 4))),
    # last accepted heartbeat 7 -> arrival at 10, stop at 11
    _with_timeout_4("S11", (START, RETURN_AT_7, COMPLETED_AT_10),
                    (FIRST_HEARTBEAT, (11, "OPERATIONAL", "EMERGENCY_STOP")),
                    ((10, 0, 2), (11, 0, 2)), ("COMPLETED", "EMERGENCY_STOP", 0, 2)),
)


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


def heartbeats_are_timely(result: SimulationResult, watchdog_timeout: int = WATCHDOG_TIMEOUT) -> bool:
    """Normal condition of R9/R10: no window of watchdog_timeout seconds without a heartbeat."""
    timeout = watchdog_timeout
    last_heartbeat = 0
    for record in result.records:
        if record.second == 0:
            continue
        if record.second - last_heartbeat >= timeout:
            return False
        if record.heartbeat:
            last_heartbeat = record.second
    return True


def check_requirements(
    result: SimulationResult, watchdog_timeout: int = WATCHDOG_TIMEOUT
) -> tuple[list[str], bool]:
    """Check the observable acceptance criteria of R1-R12 at every second.

    watchdog_timeout is the timeout the oracle expects: the documented 3 s, or 4 s for the model-change runs. It is
    not read from the controller under test. Returns the failures and whether the normal conditions hold. In the
    core simulation A8 always holds (no overrun, every second of RETURN reduces the distance); the normal
    conditions are therefore the timely heartbeats.
    """
    failures: list[str] = []
    init = result.initial_snapshot
    records = result.records
    timeout = watchdog_timeout
    if result.watchdog_timeout != timeout:
        failures.append(f"Parameter: generated WATCHDOG_TIMEOUT={result.watchdog_timeout}, expected {timeout}")
    previous_states = [init.mission_state] + [record.mission_state for record in records[:-1]]

    # Init check before second 0 (docs/scenarios.md)
    if (
        init.distance != 0
        or init.battery != result.initial_battery
        or init.mission_state != "IDLE"
        or init.safety_state != "INIT"
        or init.watchdog_counter != 0
        or init.move_permitted is not False
        or init.mission_request != STOP
        or init.actuator_command != STOP
    ):
        failures.append(f"Init: unexpected power-on snapshot {init}")

    # R1: the mission starts iff the start battery is above BATTERY_RESERVE + 1 (= 2)
    mission_starts = result.initial_battery > BATTERY_RESERVE + 1
    if mission_starts:
        if records[0].mission_state != "EXPLORING" or records[0].mission_request != MANUAL:
            failures.append(
                f"R1: expected EXPLORING/MANUAL at t=0 for battery={result.initial_battery}, "
                f"got {records[0].mission_state}/{records[0].mission_request}"
            )
    else:
        for record in records:
            if record.mission_state != "IDLE" or record.mission_request != STOP or record.distance != 0:
                failures.append(f"R1: low start battery {result.initial_battery} started or moved at t={record.second}")
                break

    # R2: return exactly in the first second of EXPLORING with battery <= distance + 2 or distance >= 4,
    # at most once; while RETURNING the mission request is RETURN
    turnaround_seconds = [
        record.second
        for record, previous in zip(records, previous_states)
        if record.mission_state == "RETURNING" and previous != "RETURNING"
    ]
    if len(turnaround_seconds) > 1:
        failures.append(f"R2: turned around more than once at {turnaround_seconds}")
    expected_turnaround = next(
        (
            record.second
            for record, previous in zip(records, previous_states)
            if previous == "EXPLORING"
            and (record.battery <= record.distance + BATTERY_RESERVE + 1 or record.distance >= AREA_LIMIT)
        ),
        None,
    )
    observed_turnaround = turnaround_seconds[0] if turnaround_seconds else None
    if observed_turnaround != expected_turnaround:
        failures.append(f"R2: expected turnaround at t={expected_turnaround}, observed t={observed_turnaround}")
    for record in records:
        if record.mission_state == "RETURNING" and record.mission_request != RETURN:
            failures.append(f"R2: mission request is not RETURN while RETURNING at t={record.second}")

    # R3: COMPLETED in the first second after the turnaround with distance 0; then STOP at the base forever
    completed_second = next((record.second for record in records if record.mission_state == "COMPLETED"), None)
    expected_completion = None
    if observed_turnaround is not None:
        expected_completion = next(
            (record.second for record in records if record.second > observed_turnaround and record.distance == 0),
            None,
        )
    if completed_second != expected_completion:
        failures.append(f"R3: expected COMPLETED at t={expected_completion}, observed t={completed_second}")
    if completed_second is not None:
        for record in records[completed_second:]:
            if record.mission_state != "COMPLETED" or record.mission_request != STOP or record.distance != 0:
                failures.append(f"R3: left COMPLETED or the base at t={record.second}")
                break

    # R4: safety priority in the arbitration (at power-on and every second)
    if init.move_permitted or init.actuator_command != STOP:
        failures.append("R4: actuator not STOP without permission at power-on")
    for record in records:
        expected_command = record.mission_request if record.move_permitted else STOP
        if record.actuator_command != expected_command:
            failures.append(
                f"R4: arbitration mismatch at t={record.second} (permitted={record.move_permitted}, "
                f"request={record.mission_request}, command={record.actuator_command})"
            )

    # R5, R8, R9: watchdog deadline from the heartbeats, permission lifecycle
    last_accepted_hb = 0
    first_accepted_hb: int | None = None
    expected_estop_second: int | None = None
    observed_estop_second = next(
        (record.second for record in records if record.safety_state == "EMERGENCY_STOP"), None
    )
    for record in records:
        if expected_estop_second is None:
            if record.second - last_accepted_hb >= timeout:
                expected_estop_second = record.second
            elif record.heartbeat:
                if first_accepted_hb is None:
                    first_accepted_hb = record.second
                last_accepted_hb = record.second

        # R5: no permission before the first accepted heartbeat, no movement up to it; permission until the stop
        if first_accepted_hb is None or record.second <= first_accepted_hb:
            if record.distance != 0 or record.battery != result.initial_battery:
                failures.append(f"R5: rover moved before the first accepted heartbeat (t={record.second})")
        if first_accepted_hb is None or record.second < first_accepted_hb:
            if record.move_permitted:
                failures.append(f"R5: permission before the first accepted heartbeat at t={record.second}")
        elif expected_estop_second is None or record.second < expected_estop_second:
            if not record.move_permitted:
                failures.append(f"R5: expected move_permitted=True at t={record.second}")

    # R8/R9: emergency stop exactly at the deadline (never early, never late)
    if observed_estop_second != expected_estop_second:
        failures.append(
            f"R8/R9: expected EMERGENCY_STOP at t={expected_estop_second}, observed t={observed_estop_second}"
        )

    # R6: once in EMERGENCY_STOP: stays there, only STOP, and the rover stands (no overrun in the core simulation)
    if observed_estop_second is not None:
        stop_record = records[observed_estop_second]
        for record in records[observed_estop_second:]:
            if (
                record.safety_state != "EMERGENCY_STOP"
                or record.move_permitted
                or record.actuator_command != STOP
                or (record.distance, record.battery) != (stop_record.distance, stop_record.battery)
            ):
                failures.append(f"R6: rover did not remain stopped after EMERGENCY_STOP at t={record.second}")
                break

    # R7: the distance is at most AREA_LIMIT in every second
    for record in records:
        if record.distance > AREA_LIMIT:
            failures.append(f"R7: distance {record.distance} > {AREA_LIMIT} at t={record.second}")

    # R9: timely heartbeats -> never an emergency stop
    timely = heartbeats_are_timely(result, timeout)
    if timely and observed_estop_second is not None:
        failures.append(f"R9: unexpected EMERGENCY_STOP at t={observed_estop_second} with timely heartbeats")

    # R10: under normal conditions the rover reports COMPLETED after the return began (within the horizon)
    normal_conditions = timely
    if normal_conditions and observed_turnaround is not None and completed_second is None:
        failures.append(f"R10: return began at t={observed_turnaround}, but no COMPLETED up to t={result.horizon}")

    # R11: MANUAL exactly in EXPLORING with permission
    for record in records:
        manual_expected = record.mission_state == "EXPLORING" and record.move_permitted
        if (record.actuator_command == MANUAL) != manual_expected:
            failures.append(f"R11: MANUAL mismatch at t={record.second}")

    # R12: once the mission has started, battery >= distance; at the base on the return at least the reserve
    for record in records:
        if record.mission_state == "IDLE":
            continue
        if record.battery < record.distance:
            failures.append(
                f"R12: battery {record.battery} < distance {record.distance} at t={record.second}"
            )
        if (
            record.mission_state in ("RETURNING", "COMPLETED")
            and record.distance == 0
            and record.battery < BATTERY_RESERVE
        ):
            failures.append(f"R12: battery {record.battery} below the reserve at the base at t={record.second}")

    return failures, normal_conditions


def evaluate_scenario(result: SimulationResult, spec: ScenarioSpec) -> EvaluationReport:
    """Check all requirement criteria AND the exact scenario events, values and final state."""
    failures, normal_conditions = check_requirements(result, spec.watchdog_timeout)
    records = result.records

    mission_transitions = extract_transitions(result.initial_snapshot.mission_state, records, "mission_state")
    safety_transitions = extract_transitions(result.initial_snapshot.safety_state, records, "safety_state")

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

    for second, distance, battery in spec.expected_values:
        observed = (records[second].distance, records[second].battery)
        if observed != (distance, battery):
            failures.append(
                f"Scenario {spec.scenario_id}: (distance, battery) at t={second} is {observed}, "
                f"expected {(distance, battery)}"
            )

    # After the last listed event the actuator gets STOP in every second (docs/scenarios.md)
    last_event = max((second for second, _, _ in mission_transitions + safety_transitions), default=0)
    for record in records[last_event:]:
        if record.actuator_command != STOP:
            failures.append(f"Scenario {spec.scenario_id}: command is not STOP at t={record.second} after the last event")
            break

    final_record = records[-1]
    observed_final = (final_record.mission_state, final_record.safety_state, final_record.distance, final_record.battery)
    expected_final = (
        spec.expected_final_mission_state,
        spec.expected_final_safety_state,
        spec.expected_final_distance,
        spec.expected_final_battery,
    )
    if observed_final != expected_final:
        failures.append(f"Scenario {spec.scenario_id}: final state {observed_final} != expected {expected_final}")

    # Logged watchdog_counter at the timing boundary (S6 as documented in docs/scenarios.md; S7-S9 from the cycle
    # of docs/interfaces.md: value before the SC step, frozen in EMERGENCY_STOP)
    for second, counter in spec.expected_watchdog:
        if records[second].watchdog_counter != counter:
            failures.append(
                f"Scenario {spec.scenario_id}: watchdog_counter at t={second} is "
                f"{records[second].watchdog_counter}, expected {counter}"
            )

    return EvaluationReport(
        scenario_id=spec.scenario_id,
        passed=not failures,
        failures=tuple(failures),
        mission_transitions=mission_transitions,
        safety_transitions=safety_transitions,
        normal_conditions_hold=normal_conditions,
    )
