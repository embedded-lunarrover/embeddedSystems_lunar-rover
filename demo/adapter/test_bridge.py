"""The bridge runs a cycle exactly as the Core Simulation does (Stage 05, simulation/runtime.py).

For each validation scenario S1-S13 of the project, the measurements of every second (battery, distance, heartbeat)
are taken from run_simulation() and fed to the bridge, one cycle per second. Every logged output must be equal:
states, watchdog_counter (before the SC step), mission request, permission and actuator command, and the
power-on state. The scenario check of the project (evaluate_scenario) must pass on the Core Simulation run too.

Run: python3 -I adapter/test_bridge.py   (npm run test:bridge)
"""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

os.environ.setdefault("LUNAR_ROVER_LOGS", tempfile.mkdtemp(prefix="lunar-rover-bridge-test-"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import controller_bridge  # noqa: E402

OUTPUTS = ("mission_state", "safety_state", "watchdog_counter", "mission_request", "move_permitted", "actuator_command")


class BridgeMatchesCoreSimulation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bridge = controller_bridge.Bridge()
        cls.hello = cls.bridge.handle({"type": "hello"})
        from simulation import runtime, scenarios

        cls.runtime = runtime
        cls.scenarios = scenarios

    def test_hello_reports_current_generated_controllers(self):
        self.assertEqual(self.hello["revision"]["sha256"], self.runtime.controller_sha256())
        self.assertEqual(self.hello["parameters"]["BATTERY_MAX"], self.runtime.BATTERY_MAX)
        self.assertEqual(self.hello["parameters"]["HEARTBEAT_PERIOD"], self.runtime.HEARTBEAT_PERIOD)

    def test_scenarios(self):
        for spec in self.scenarios.SCENARIOS:
            with self.subTest(scenario=spec.scenario_id):
                result = self.runtime.run_simulation(
                    initial_battery=spec.initial_battery,
                    missing_heartbeats=spec.missing_heartbeats,
                    driver_inputs=spec.driver_inputs,
                    scenario_id=spec.scenario_id,
                )
                self.assertTrue(self.scenarios.evaluate_scenario(result, spec).passed)

                start = self.bridge.handle({"type": "start", "battery": spec.initial_battery, "label": "test"})
                initial = result.initial_snapshot
                self.assertEqual(start["initial"]["mission_state"], initial.mission_state)
                self.assertEqual(start["initial"]["safety_state"], initial.safety_state)
                self.assertEqual(start["initial"]["watchdog_counter"], initial.watchdog_counter)
                self.assertEqual(start["initial"]["move_permitted"], initial.move_permitted)
                self.assertEqual(start["initial"]["actuator_command"], self.runtime.COMMAND_NAMES[initial.actuator_command])

                for expected in result.records:
                    record = self.bridge.handle({
                        "type": "cycle", "session": start["session"], "second": expected.second,
                        "battery": expected.battery, "distance": expected.distance, "heartbeat": expected.heartbeat,
                    })
                    wanted = expected.to_dict()
                    for key in OUTPUTS:
                        self.assertEqual(record[key], wanted[key], f"{spec.scenario_id} second {expected.second}: {key}")

    def test_rejects_out_of_order_and_stale_cycles(self):
        start = self.bridge.handle({"type": "start", "battery": 100})
        cycle = {"type": "cycle", "session": start["session"], "second": 1, "battery": 100, "distance": 0, "heartbeat": True}
        with self.assertRaises(controller_bridge.BridgeError):
            self.bridge.handle(cycle)  # second 0 comes first
        self.bridge.handle({**cycle, "second": 0, "heartbeat": False})
        self.bridge.handle({"type": "start", "battery": 100})
        with self.assertRaises(controller_bridge.BridgeError):
            self.bridge.handle(cycle)  # the old session is gone

    def test_rejects_invalid_measurements(self):
        start = self.bridge.handle({"type": "start", "battery": 100})
        for bad in ({"battery": 101}, {"battery": 1.5}, {"distance": -1}, {"heartbeat": 1}):
            with self.subTest(bad=bad), self.assertRaises(controller_bridge.BridgeError):
                self.bridge.handle({"type": "cycle", "session": start["session"], "second": 0, "battery": 100,
                                    "distance": 0, "heartbeat": False, **bad})

    def test_new_mission_has_fresh_controllers(self):
        start = self.bridge.handle({"type": "start", "battery": 100})
        for second in range(3):  # no heartbeat: emergency stop in second 3
            self.bridge.handle({"type": "cycle", "session": start["session"], "second": second, "battery": 100,
                                "distance": 0, "heartbeat": False})
        record = self.bridge.handle({"type": "cycle", "session": start["session"], "second": 3, "battery": 100,
                                     "distance": 0, "heartbeat": True})
        self.assertEqual(record["safety_state"], "EMERGENCY_STOP")

        again = self.bridge.handle({"type": "start", "battery": 100})
        self.assertEqual(again["initial"]["safety_state"], "INIT")
        self.assertEqual(again["initial"]["mission_state"], "IDLE")


if __name__ == "__main__":
    unittest.main(verbosity=1)
