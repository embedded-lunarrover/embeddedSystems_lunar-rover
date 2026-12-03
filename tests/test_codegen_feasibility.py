"""Stage 02 feasibility check for code generation.

The assignment asks to check early whether the tool chain supports the code
export. This is NOT the Stage 04 generator. It shows that MC, SC and
arbitrate() can be translated mechanically from models/uppaal/lunar_rover.xml into a
runnable Python module, and that this module, driven second by second as in
docs/interfaces.md, reproduces the key events and end states of all scenarios
S1-S11 from docs/scenarios.md. This also checks the guards and actions of the
model against the documented behavior.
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


def run(gen, initial_battery: int, missing: set[int], last_second: int = 20) -> list[dict]:
    """Minimal hand-written cycle from docs/interfaces.md around the generated code."""
    signals, mission, safety = gen.Signals(), gen.MissionController(), gen.SafetyController()
    signals.battery = initial_battery
    log = []
    for second in range(last_second + 1):
        signals.heartbeat = second >= 1 and second not in missing                             # 1. measure
        mission.step(signals)                                                                 # 2. compute
        safety.step(signals)
        signals.actuator_command = gen.arbitrate(signals.mission_request, signals.move_permitted)  # 3. arbitrate
        log.append(dict(
            second=second,
            position=signals.position,
            battery=signals.battery,
            mission_state=mission.state,
            safety_state=safety.state,
            watchdog_counter=safety.watchdog_counter,
            mission_request=signals.mission_request,
            move_permitted=signals.move_permitted,
            actuator_command=signals.actuator_command,
        ))
        if signals.battery > 0:                                                               # 4. execute
            if signals.actuator_command == gen.FORWARD and signals.position < gen.TARGET_POSITION:
                signals.position, signals.battery = signals.position + 1, signals.battery - 1
            elif signals.actuator_command == gen.BACKWARD and signals.position > gen.BASE_POSITION:
                signals.position, signals.battery = signals.position - 1, signals.battery - 1
        mission.tick(signals)                                                                 # 5. count
        safety.tick(signals)
    return log


def first(log, key, value) -> int:
    return next(entry["second"] for entry in log if entry[key] == value)


def test_generated_module_has_the_model_structure(gen):
    assert gen.MissionController().state == "IDLE"
    assert gen.SafetyController().state == "INIT" and gen.SafetyController().watchdog_counter == 0
    assert gen.arbitrate(gen.FORWARD, False) == gen.STOP
    assert gen.arbitrate(gen.BACKWARD, True) == gen.BACKWARD


RET = ("mission_state", "RETURNING")
DONE = ("mission_state", "COMPLETED")
ESTOP = ("safety_state", "EMERGENCY_STOP")
OPER = ("safety_state", "OPERATIONAL")


# docs/scenarios.md: start battery, missing heartbeats, {event: second}, end state (MC, SC, field, battery)
SCENARIOS = [
    ("S1", 100, set(), {OPER: 1, RET: 6, DONE: 11}, ("COMPLETED", "OPERATIONAL", 0, 90)),
    ("S2", 9, set(), {RET: 4, DONE: 7}, ("COMPLETED", "OPERATIONAL", 0, 3)),
    ("S3", 11, set(), {RET: 6, DONE: 11}, ("COMPLETED", "OPERATIONAL", 0, 1)),
    ("S4", 100, set(range(8, 13)), {ESTOP: 10}, ("RETURNING", "EMERGENCY_STOP", 1, 91)),
    ("S5", 9, set(range(2, 21)), {RET: 4, ESTOP: 4}, ("RETURNING", "EMERGENCY_STOP", 3, 6)),
    ("S6", 100, {3}, {RET: 6, DONE: 11}, ("COMPLETED", "OPERATIONAL", 0, 90)),
    ("S7", 100, {3, 4}, {ESTOP: 5}, ("EXPLORING", "EMERGENCY_STOP", 4, 96)),
    ("S8", 100, {3, 4, 5}, {ESTOP: 5}, ("EXPLORING", "EMERGENCY_STOP", 4, 96)),
    ("S9", 100, set(range(1, 21)), {ESTOP: 3}, ("EXPLORING", "EMERGENCY_STOP", 0, 100)),
    ("S10", 6, set(), {OPER: 1}, ("IDLE", "OPERATIONAL", 0, 6)),
    ("S11", 100, set(range(9, 21)), {DONE: 11, ESTOP: 11}, ("COMPLETED", "EMERGENCY_STOP", 0, 90)),
]


@pytest.mark.parametrize("scenario, initial_battery, missing, events, final", SCENARIOS)
def test_generated_code_reproduces_scenario(gen, scenario, initial_battery, missing, events, final):
    log = run(gen, initial_battery, missing)
    for (key, state), second in events.items():
        assert first(log, key, state) == second, scenario
    end = log[-1]
    assert (end["mission_state"], end["safety_state"], end["position"], end["battery"]) == final, scenario
