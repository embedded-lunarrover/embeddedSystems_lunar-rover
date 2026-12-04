"""Stage 02 feasibility check for code generation.

The assignment asks to check early whether the tool chain supports the code
export. This is NOT the Stage 04 generator. It shows that MC, SC and
arbitrate() can be translated mechanically from models/uppaal/lunar_rover.xml into a
runnable Python module, and that this module, driven second by second as in
docs/interfaces.md with the core simulation of docs/assumptions.md as environment,
reproduces the key events, measured values and end states of all scenarios
S1-S13 from docs/scenarios.md. This also checks the guards and actions of the
model against the documented behavior. The abstract environment of the UPPAAL
model (template RoverPhysics) is not translated; it is only used for verification.
The module is written to a temporary directory; generated/ is not touched.
"""

import importlib.util
import re
import xml.etree.ElementTree as ET

import pytest

from test_model import CONTROLLERS, MODEL, _names, _text

CONST_RE = re.compile(r"^const \w+ (\w+)\s*=\s*([^;]+);", re.M)
VAR_RE = re.compile(r"^(?:int\[[^\]]*\]|bool|Command)\s+(\w+)\s*=\s*([^;]+);", re.M)
FUNC_RE = re.compile(r"^Command arbitrate\(([^)]*)\)\s*\{(.*?)^\}", re.M | re.S)


def _code(declaration) -> str:
    """Declaration text without // comments."""
    return re.sub(r"//.*", "", declaration.text or "")


def _py(expr: str, global_vars, local_vars) -> str:
    """UPPAAL expression -> Python: and/or/not are the same, names get their owner."""
    def owner(m):
        name = m.group(0)
        if name in local_vars:
            return "self." + name
        if name in global_vars:
            return "io." + name
        return {"true": "True", "false": "False"}.get(name, name)

    return re.sub(r"\b[A-Za-z_]\w*\b", owner, expr.strip())


def _function(params: str, body: str, name: str) -> list[str]:
    """Translate the small C subset used by arbitrate(): if, return, braces."""
    args = [p.split()[-1] for p in params.split(",")]
    lines, depth = [f"def {name}({', '.join(args)}):"], 1
    for raw in body.splitlines():
        line = raw.strip()
        if not line:
            continue
        if m := re.fullmatch(r"if \((.*)\) \{", line):
            lines.append("    " * depth + f"if {_py(m.group(1), (), ())}:")
            depth += 1
        elif m := re.fullmatch(r"return (.*);", line):
            lines.append("    " * depth + f"return {_py(m.group(1), (), ())}")
        elif line == "}":
            depth -= 1
        else:
            raise ValueError(f"unsupported statement: {line}")
    return lines


def generate(nta) -> str:
    glob = _code(nta.find("declaration"))
    global_vars = dict(VAR_RE.findall(glob))
    out = ["# Generated from models/uppaal/lunar_rover.xml (Stage 02 feasibility check). Do not edit.", ""]
    out += [f"{name} = {value.strip()}" for name, value in CONST_RE.findall(glob)]
    out += ["", "", "class Signals:", "    def __init__(self):"]
    out += [f"        self.{n} = {_py(v, (), ())}" for n, v in global_vars.items()]
    params, body = FUNC_RE.search(glob).groups()
    out += ["", ""] + _function(params, body, "arbitrate")
    for template in nta.findall("template"):
        name = template.findtext("name")
        if name not in CONTROLLERS:
            continue
        decl = template.find("declaration")
        local_vars = dict(VAR_RE.findall(_code(decl))) if decl is not None else {}
        names = _names(template)
        out += ["", "", f"class {name}:", "    def __init__(self):"]
        out += [f'        self.state = "{names[template.find("init").get("ref")]}"']
        out += [f"        self.{n} = {_py(v, (), ())}" for n, v in local_vars.items()]
        for channel in ("step", "tick"):
            out += ["", f"    def {channel}(self, io):"]
            for tr in template.findall("transition"):
                labels = {lab.get("kind"): _text(lab) for lab in tr.findall("label")}
                if labels.get("synchronisation") != channel + "?":
                    continue
                cond = f'self.state == "{names[tr.find("source").get("ref")]}"'
                if "guard" in labels:
                    cond += f" and ({_py(labels['guard'], global_vars, local_vars)})"
                out.append(f"        if {cond}:")
                for update in filter(None, labels.get("assignment", "").split(",")):
                    target, expr = update.split("=", 1)
                    out.append(f"            {_py(target, global_vars, local_vars)} = "
                               f"{_py(expr, global_vars, local_vars)}")
                out += [f'            self.state = "{names[tr.find("target").get("ref")]}"',
                        "            return"]
            out.append("        return")
    return "\n".join(out) + "\n"


@pytest.fixture(scope="module")
def gen(tmp_path_factory):
    path = tmp_path_factory.mktemp("generated") / "rover_controllers.py"
    path.write_text(generate(ET.parse(MODEL).getroot()))
    spec = importlib.util.spec_from_file_location("rover_controllers", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Driver inputs of the core simulation (docs/assumptions.md, Kernsimulation; docs/scenarios.md).
HALT, WEG, HIN = "HALT", "WEG", "HIN"


def s1_driver(second: int) -> str:
    """S1 and every scenario that runs 'wie S1': 0-2 WEG, 3 HALT, 4 HIN, from 5 WEG."""
    return {3: HALT, 4: HIN}.get(second, WEG)


def always_weg(second: int) -> str:
    return WEG


def run(gen, initial_battery: int, missing: set[int], last_second: int = 20, driver=s1_driver) -> list[dict]:
    """Minimal hand-written cycle from docs/interfaces.md around the generated code, with the core simulation
    of docs/assumptions.md as environment (no overrun, battery and distance change in the same second).
    Each entry has the columns of docs/interfaces.md; watchdog_counter is the value before the SC step."""
    signals, mission, safety = gen.Signals(), gen.MissionController(), gen.SafetyController()
    signals.battery = initial_battery
    log = []
    for second in range(last_second + 1):
        signals.heartbeat = second >= 1 and second not in missing                             # 1. measure
        watchdog_before_step = safety.watchdog_counter
        mission.step(signals)                                                                 # 2. compute
        safety.step(signals)
        signals.actuator_command = gen.arbitrate(signals.mission_request, signals.move_permitted)  # 3. arbitrate
        log.append(dict(
            second=second,
            heartbeat=signals.heartbeat,
            driver_input=driver(second),
            distance=signals.distance,
            battery=signals.battery,
            mission_state=mission.state,
            safety_state=safety.state,
            watchdog_counter=watchdog_before_step,
            mission_request=signals.mission_request,
            move_permitted=signals.move_permitted,
            actuator_command=signals.actuator_command,
        ))
        step = 0                                                                              # 4. execute
        if signals.actuator_command == gen.MANUAL:
            step = {HALT: 0, WEG: +1, HIN: -1}[driver(second)]
        elif signals.actuator_command == gen.RETURN:
            step = -1
        if signals.battery > 0 and step != 0 and signals.distance + step >= 0:                # at the base, HIN = HALT
            signals.distance, signals.battery = signals.distance + step, signals.battery - 1
        mission.tick(signals)                                                                 # 5. count
        safety.tick(signals)
    return log


def first(log, key, value) -> int:
    return next(entry["second"] for entry in log if entry[key] == value)


def test_generated_module_has_the_model_structure(gen):
    assert gen.MissionController().state == "IDLE"
    assert gen.SafetyController().state == "INIT" and gen.SafetyController().watchdog_counter == 0
    assert gen.arbitrate(gen.MANUAL, False) == gen.STOP
    assert gen.arbitrate(gen.RETURN, False) == gen.STOP
    assert gen.arbitrate(gen.MANUAL, True) == gen.MANUAL
    assert gen.arbitrate(gen.RETURN, True) == gen.RETURN


EXPL = ("mission_state", "EXPLORING")
RET = ("mission_state", "RETURNING")
DONE = ("mission_state", "COMPLETED")
ESTOP = ("safety_state", "EMERGENCY_STOP")
OPER = ("safety_state", "OPERATIONAL")


# docs/scenarios.md: start battery, missing heartbeats, {event: second}, end state (MC, SC, distance, battery).
# Driver inputs: DRIVERS below, otherwise as in S1.
SCENARIOS = [
    ("S1", 10, set(), {EXPL: 0, OPER: 1, RET: 7, DONE: 10}, ("COMPLETED", "OPERATIONAL", 0, 2)),
    ("S2", 6, set(), {EXPL: 0, RET: 3, DONE: 5}, ("COMPLETED", "OPERATIONAL", 0, 2)),
    ("S3", 9, set(), {RET: 5, DONE: 9}, ("COMPLETED", "OPERATIONAL", 0, 1)),
    ("S4", 10, set(range(7, 12)), {RET: 7, ESTOP: 9}, ("RETURNING", "EMERGENCY_STOP", 1, 3)),
    ("S5", 10, set(range(5, 21)), {RET: 7, ESTOP: 7}, ("RETURNING", "EMERGENCY_STOP", 3, 5)),
    ("S6", 10, {3}, {OPER: 1, RET: 7, DONE: 10}, ("COMPLETED", "OPERATIONAL", 0, 2)),
    ("S7", 10, {3, 4}, {ESTOP: 5}, ("EXPLORING", "EMERGENCY_STOP", 1, 7)),
    ("S8", 10, {3, 4, 5}, {ESTOP: 5}, ("EXPLORING", "EMERGENCY_STOP", 1, 7)),
    ("S9", 10, set(range(1, 21)), {EXPL: 0, ESTOP: 3}, ("EXPLORING", "EMERGENCY_STOP", 0, 10)),
    ("S10", 2, set(), {OPER: 1}, ("IDLE", "OPERATIONAL", 0, 2)),
    ("S11", 10, set(range(8, 21)), {DONE: 10, ESTOP: 10}, ("COMPLETED", "EMERGENCY_STOP", 0, 2)),
    ("S12", 20, set(), {RET: 5, DONE: 9}, ("COMPLETED", "OPERATIONAL", 0, 12)),
    ("S13", 3, set(), {EXPL: 0, OPER: 1, RET: 2, DONE: 3}, ("COMPLETED", "OPERATIONAL", 0, 1)),
]
DRIVERS = {"S2": always_weg, "S3": always_weg, "S12": always_weg, "S13": always_weg}

# Measured values at the start of the second in which an event happens (docs/scenarios.md): (distance, battery).
VALUES = {
    "S1": {3: (2, 8), 7: (3, 5)}, "S2": {3: (2, 4)}, "S3": {5: (4, 5)}, "S4": {9: (1, 3)}, "S5": {7: (3, 5)},
    "S7": {5: (1, 7)}, "S8": {5: (1, 7)}, "S11": {10: (0, 2)}, "S12": {5: (4, 16)}, "S13": {0: (0, 3), 2: (1, 2)},
}


@pytest.mark.parametrize("scenario, initial_battery, missing, events, final", SCENARIOS)
def test_generated_code_reproduces_scenario(gen, scenario, initial_battery, missing, events, final):
    log = run(gen, initial_battery, missing, driver=DRIVERS.get(scenario, s1_driver))
    for (key, state), second in events.items():
        assert first(log, key, state) == second, scenario
    for second, values in VALUES.get(scenario, {}).items():
        assert (log[second]["distance"], log[second]["battery"]) == values, (scenario, second)
    end = log[-1]
    assert (end["mission_state"], end["safety_state"], end["distance"], end["battery"]) == final, scenario
    # S10: the mission never starts; otherwise exactly one mission run (no state after the listed ones)
    if scenario == "S10":
        assert {entry["mission_state"] for entry in log} == {"IDLE"}
    # R11: MANUAL exactly in EXPLORING with permission, in every second
    for entry in log:
        manual = entry["mission_state"] == "EXPLORING" and entry["move_permitted"]
        assert (entry["actuator_command"] == gen.MANUAL) == manual, (scenario, entry["second"])
