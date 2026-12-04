"""Hand-written runtime integration and core simulation of the environment (Stage 05, V2).

Drives the unmodified itemis CREATE controllers in `generated/` through simulation/controllers.py, with the
1-second control cycle of `docs/interfaces.md` and the core simulation (Kernsimulation) of `docs/assumptions.md`:

    Before t = 0: power-on state (InitialSnapshot)
    For each second t = 0 .. SIMULATION_HORIZON:
        1. Measure:   battery, distance and the heartbeat of this second; the scripted driver input
        2. Compute:   mission.step(battery, distance), safety.step(heartbeat)   (generated code)
        3. Arbitrate: actuator_command = arbitrate(mission_request, move_permitted)
           Log:       record second t (watchdog_counter as it was before the SC step)
        4. Execute:   the environment carries out actuator_command for [t, t + 1)
        5. Count on:  safety.tick()

The simulation only measures, executes commands and records. Every mission and safety decision (states, return
condition, watchdog) is made by the generated controllers; this module contains no guard of MC or SC.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import asdict, dataclass
import hashlib
from pathlib import Path

from simulation.controllers import (
    COMMAND_NAMES,
    GENERATED_DIR,
    MANUAL,
    RETURN,
    STOP,
    MissionControl,
    MissionController,
    SafetyControl,
    SafetyController,
    arbitrate,
)

__all__ = [
    "BATTERY_MAX", "HEARTBEAT_PERIOD", "SIMULATION_HORIZON", "HALT", "WEG", "HIN", "DRIVER_INPUTS",
    "STOP", "MANUAL", "RETURN", "COMMAND_NAMES", "arbitrate", "controller_sha256",
    "InitialSnapshot", "CycleRecord", "SimulationResult", "RoverEnvironment", "run_simulation",
]

# Environment parameters (docs/assumptions.md)
BATTERY_MAX = 100
HEARTBEAT_PERIOD = 1
SIMULATION_HORIZON = 20

# Driver inputs of the core simulation (docs/assumptions.md, Kernsimulation): change of the distance under MANUAL
HALT, WEG, HIN = "HALT", "WEG", "HIN"
DRIVER_INPUTS = {HALT: 0, WEG: +1, HIN: -1}


def controller_sha256() -> dict[str, str]:
    """Return SHA-256 digests of the generated controller files."""
    digests = {}
    for filename in ("mission_controller.py", "safety_controller.py"):
        file_path = Path(GENERATED_DIR) / filename
        digests[f"generated/{filename}"] = hashlib.sha256(file_path.read_bytes()).hexdigest()
    return digests


@dataclass(frozen=True)
class InitialSnapshot:
    """System state directly after power-on, before the cycle of second 0."""

    battery: int
    distance: int
    mission_state: str
    safety_state: str
    watchdog_counter: int
    mission_request: int
    move_permitted: bool
    actuator_command: int


@dataclass(frozen=True)
class CycleRecord:
    """Logged state of one 1-second control cycle (recorded after step 3), in the order of docs/interfaces.md."""

    second: int
    heartbeat: bool
    driver_input: str
    battery: int
    distance: int
    mission_state: str
    safety_state: str
    watchdog_counter: int
    mission_request: int
    move_permitted: bool
    actuator_command: int

    def to_dict(self) -> dict:
        data = asdict(self)
        data["mission_request"] = COMMAND_NAMES[self.mission_request]
        data["actuator_command"] = COMMAND_NAMES[self.actuator_command]
        return data


@dataclass(frozen=True)
class SimulationResult:
    """Complete output of a closed-loop simulation run."""

    scenario_id: str
    description: str
    initial_battery: int
    missing_heartbeats: tuple[int, ...]
    driver_inputs: tuple[str, ...]
    horizon: int
    watchdog_timeout: int
    initial_snapshot: InitialSnapshot
    records: tuple[CycleRecord, ...]
    mission_completed: bool
    fault_detected: bool


class RoverEnvironment:
    """Core simulation: battery and distance as integers, scripted driver, deterministic heartbeat source.

    No overrun and no rounding offset: battery and distance change in the same second (docs/assumptions.md).
    The environment knows neither the area limit nor the reserve; it does not limit the distance.
    """

    def __init__(self, initial_battery: int, missing_heartbeats: set[int] | frozenset[int]):
        if not (0 <= initial_battery <= BATTERY_MAX):
            raise ValueError(f"initial_battery must be in [0, {BATTERY_MAX}], got {initial_battery}")
        self.battery = initial_battery
        self.distance = 0  # A6: the rover is in the base zone at power-on
        self.missing_heartbeats = frozenset(missing_heartbeats)

    def heartbeat_at(self, second: int) -> bool:
        """Return whether a heartbeat arrives at `second` (never at second 0)."""
        return second >= 1 and second not in self.missing_heartbeats

    def apply_command(self, actuator_command: int, driver_input: str) -> None:
        """Execute `actuator_command` over one second [t, t + 1).

        STOP: the rover stands. MANUAL: the driver input of this second (HALT, WEG, HIN). RETURN: one distance unit
        toward the base, the driver input has no effect. At the base, HIN and RETURN mean standing. Moving costs
        1 energy unit per distance unit; with an empty battery the rover does not move (A1).
        """
        if driver_input not in DRIVER_INPUTS:
            raise ValueError(f"unknown driver input {driver_input!r}")
        if actuator_command == STOP:
            change = 0
        elif actuator_command == MANUAL:
            change = DRIVER_INPUTS[driver_input]
        elif actuator_command == RETURN:
            change = -1
        else:
            raise ValueError(f"unknown actuator command {actuator_command!r}")
        if change == 0 or self.battery == 0 or self.distance + change < 0:
            return
        self.distance += change
        self.battery -= 1


def run_simulation(
    initial_battery: int,
    missing_heartbeats: set[int] | frozenset[int] | tuple[int, ...],
    driver_inputs: Sequence[str],
    horizon: int = SIMULATION_HORIZON,
    scenario_id: str = "",
    description: str = "",
    mission_cls: type = MissionController,
    safety_cls: type = SafetyController,
) -> SimulationResult:
    """Run a closed-loop simulation from second 0 through `horizon` inclusive.

    driver_inputs[t] is the driver input of second t. mission_cls and safety_cls are the generated classes
    (the model-change demonstration passes regenerated ones).
    """
    if len(driver_inputs) < horizon + 1:
        raise ValueError(f"driver_inputs must cover seconds 0..{horizon}, got {len(driver_inputs)} entries")
    missing_set = frozenset(missing_heartbeats)
    environment = RoverEnvironment(initial_battery=initial_battery, missing_heartbeats=missing_set)

    mission = MissionControl(mission_cls)
    safety = SafetyControl(safety_cls)

    initial_snapshot = InitialSnapshot(
        battery=environment.battery,
        distance=environment.distance,
        mission_state=mission.state,
        safety_state=safety.state,
        watchdog_counter=safety.watchdog_counter,
        mission_request=mission.mission_request,
        move_permitted=safety.move_permitted,
        actuator_command=arbitrate(mission.mission_request, safety.move_permitted),
    )

    records: list[CycleRecord] = []
    for second in range(horizon + 1):
        # 1. Measure (watchdog_counter is logged with its value before the SC step)
        battery = environment.battery
        distance = environment.distance
        heartbeat = environment.heartbeat_at(second)
        driver_input = driver_inputs[second]
        watchdog_before_step = safety.watchdog_counter

        # 2. Compute: one step of each generated controller
        mission_request = mission.step(battery, distance)
        move_permitted = safety.step(heartbeat)

        # 3. Arbitrate
        actuator_command = arbitrate(mission_request, move_permitted)

        records.append(
            CycleRecord(
                second=second,
                heartbeat=heartbeat,
                driver_input=driver_input,
                battery=battery,
                distance=distance,
                mission_state=mission.state,
                safety_state=safety.state,
                watchdog_counter=watchdog_before_step,
                mission_request=mission_request,
                move_permitted=move_permitted,
                actuator_command=actuator_command,
            )
        )

        # 4. Execute the command in the environment over [t, t + 1)
        environment.apply_command(actuator_command, driver_input)

        # 5. Count on: the watchdog of the SC (the MC has no tick)
        safety.tick()

    final_record = records[-1]
    return SimulationResult(
        scenario_id=scenario_id,
        description=description,
        initial_battery=initial_battery,
        missing_heartbeats=tuple(sorted(missing_set)),
        driver_inputs=tuple(driver_inputs[: horizon + 1]),
        horizon=horizon,
        watchdog_timeout=safety.watchdog_timeout,
        initial_snapshot=initial_snapshot,
        records=tuple(records),
        mission_completed=(final_record.mission_state == "COMPLETED"),
        fault_detected=(final_record.safety_state == "EMERGENCY_STOP"),
    )
