"""Stage 04 checks of the itemis CREATE statecharts and the Python code generated from them (V2).

Traceability chain: models/uppaal/lunar_rover.xml (UPPAAL, verified in Stage 03)
  -> models/itemis/mission_controller.ysc, models/itemis/safety_controller.ysc (itemis CREATE statecharts)
  -> models/itemis/lunar_rover.sgen (official generator create::python)
  -> generated/mission_controller.py, generated/safety_controller.py (never edited by hand)
  -> simulation/controllers.py (hand-written integration: inputs, outputs, Command values, arbitrate()).

1. Structure: each statechart has exactly the states, initial state and transitions of its UPPAAL template;
   triggers, guards and actions are the UPPAAL labels in itemis syntax (step? -> step, and -> &&, or -> ||,
   ',' -> ';'). Constants and initial values equal the UPPAAL declarations. The generated classes have exactly the
   interface of the statecharts, with the itemis naming rule for Python keywords (RETURN -> RETURN_VARIABLE).
2. Configuration: .sgen, Eclipse project and output folder fit together.
3. Integration: the Command values and arbitrate() of simulation/controllers.py equal the UPPAAL model.
4. Behavior (tests, no proof): the generated controllers
   - give the same next state and output as the UPPAAL controllers for every state and every battery/distance
     value of the model, and the documented results at the boundary values (docs/interfaces.md);
   - meet the watchdog boundary one second before, at and after the timeout;
   - reproduce S1-S13 with the minimal core-simulation cycle of tests/test_codegen_feasibility.py;
   - produce the same per-second log as the UPPAAL controllers for all heartbeat patterns of seconds 1-10, and
     for random sequences of independent battery, distance and heartbeat values.
5. Reproducibility: generated/ equals a fresh run of the official generator (skipped without itemis CREATE).
"""

from __future__ import annotations

import filecmp
import itertools
import keyword
import random
import re
import subprocess
import sys
import types
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

import pytest

from test_codegen_feasibility import (  # noqa: F401  (gen is a fixture)
    DRIVERS, SCENARIOS, VALUES, always_weg, first, gen, run, s1_driver,
)
from test_model import CONTROLLERS, MODEL, _names, _text

from simulation.controllers import (
    COMMAND_NAMES, MANUAL, RETURN, STOP, MissionControl, MissionController, SafetyControl, SafetyController,
    arbitrate,
)

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "models" / "itemis"
GENERATED = ROOT / "generated"
SGEN = MODELS / "lunar_rover.sgen"
PROJECT = MODELS / ".project"
RUN_SCC = ROOT / "generator" / "run_scc.py"
YSC = {"MissionController": MODELS / "mission_controller.ysc",
       "SafetyController": MODELS / "safety_controller.ysc"}
GENERATED_CLASSES = {"MissionController": MissionController, "SafetyController": SafetyController}
GENERATED_FILES = {"mission_controller.py", "safety_controller.py"}

SGRAPH = "{http://www.yakindu.org/sct/sgraph/2.0.0}"
XSI_TYPE = "{http://www.w3.org/2001/XMLSchema-instance}type"
XMI_ID = "{http://www.omg.org/XMI}id"


# ----------------------------------------------------------------------------- helpers: models

def _norm(text: str) -> str:
    return " ".join(text.split())


def _uppaal_to_itemis(kind: str, text: str) -> str:
    """UPPAAL label -> itemis statechart syntax (only the operators the model uses)."""
    text = _norm(text)
    if kind == "synchronisation":
        return text.rstrip("?")
    if kind == "guard":
        return re.sub(r"\band\b", "&&", re.sub(r"\bor\b", "||", re.sub(r"\bnot\b", "!", text)))
    if kind == "assignment":
        return "; ".join(part.strip() for part in text.split(","))
    raise ValueError(kind)


def uppaal_rows(template) -> list[tuple]:
    names = _names(template)
    rows = []
    for tr in template.findall("transition"):
        labels = {lab.get("kind"): _text(lab) for lab in tr.findall("label")}
        rows.append((names[tr.find("source").get("ref")], names[tr.find("target").get("ref")],
                     *(_uppaal_to_itemis(k, labels[k]) if k in labels else ""
                       for k in ("synchronisation", "guard", "assignment"))))
    return rows


TRANSITION_RE = re.compile(r"^(\w+)\s*(?:\[(.*)\])?\s*(?:/\s*(.*))?$")


def ysc_chart(path: Path):
    return ET.parse(path).getroot().find(f"{SGRAPH}Statechart")


def ysc_vertices(chart) -> dict[str, tuple[str, object]]:
    """xmi:id -> (kind, element) for the one region of the statechart."""
    (region,) = chart.findall("regions")
    return {v.get(XMI_ID): (v.get(XSI_TYPE).split(":")[1], v) for v in region.findall("vertices")}


def ysc_rows(chart) -> tuple[str, list[tuple]]:
    """(initial state, transitions as (source, target, trigger, guard, action))."""
    vertices = ysc_vertices(chart)
    name = {vid: v.get("name") for vid, (_, v) in vertices.items()}
    (entry,) = [v for kind, v in vertices.values() if kind == "Entry"]
    (init,) = entry.findall("outgoingTransitions")
    rows = []
    for kind, v in vertices.values():
        if kind != "State":
            continue
        for tr in v.findall("outgoingTransitions"):
            m = TRANSITION_RE.match(_norm(tr.get("specification", "")))
            assert m, tr.get("specification")
            rows.append((v.get("name"), name[tr.get("target")],
                         *(_norm(g or "") for g in m.groups())))
    return name[init.get("target")], rows


DECLARATION_RE = re.compile(r"^\s*(const|var)\s+(\w+)\s*:\s*\w+(?:\s*=\s*(.+))?$", re.M)


def spec_declarations(chart) -> dict[str, str]:
    """const/var name -> initial value text (or '' if none) from the definition section."""
    return {name: (value or "").strip() for _, name, value in DECLARATION_RE.findall(chart.get("specification"))}


def spec_interface(chart) -> tuple[dict[str, int], set[str]]:
    """(constants with their values, names of variables and in events) of the definition section."""
    spec = chart.get("specification")
    constants = {name: int(value) for kind, name, value in DECLARATION_RE.findall(spec) if kind == "const"}
    others = {name for kind, name, _ in DECLARATION_RE.findall(spec) if kind == "var"}
    return constants, others | set(re.findall(r"^\s*in event (\w+)$", spec, re.M))


def itemis_name(name: str, constant: bool) -> str:
    """Name of a statechart declaration in the generated Python code (itemis CREATE 5.6.3, create::python):
    a Python keyword gets the suffix _variable, constants are written in upper case. RETURN -> RETURN_VARIABLE."""
    if keyword.iskeyword(name.lower()):
        name += "_variable"
    return name.upper() if constant else name


def generated_interface(cls) -> tuple[dict[str, int], set[str]]:
    """(constants with their values, other public attributes) of a freshly created generated class."""
    public = {n: v for n, v in vars(cls()).items() if not n.startswith("_") and n != "in_event_queue"}
    constants = {n: v for n, v in public.items() if n.isupper()}
    return constants, set(public) - set(constants)


def uppaal_values(nta, template) -> dict[str, str]:
    """const and variable declarations with initial values (global and template-local)."""
    text = re.sub(r"//.*", "", nta.findtext("declaration"))
    if template.find("declaration") is not None:
        text += re.sub(r"//.*", "", template.findtext("declaration"))
    return dict(re.findall(r"^\s*(?:const\s+)?(?:\w+|int\[[^\]]*\])\s+(\w+)\s*=\s*([^;]+);", text, re.M))


@pytest.fixture(scope="module")
def nta():
    return ET.parse(MODEL).getroot()


@pytest.fixture(scope="module")
def templates(nta):
    return {t.findtext("name"): t for t in nta.findall("template")}


# ----------------------------------------------------------------------------- 1. structure

@pytest.mark.parametrize("name", CONTROLLERS)
def test_statechart_has_the_states_of_the_uppaal_template(templates, name):
    chart = ysc_chart(YSC[name])
    assert chart.get("name") == name
    kinds = Counter(kind for kind, _ in ysc_vertices(chart).values())
    assert kinds == Counter({"Entry": 1, "State": len(templates[name].findall("location"))})
    states = {v.get("name") for kind, v in ysc_vertices(chart).values() if kind == "State"}
    assert states == set(_names(templates[name]).values())
    initial, _ = ysc_rows(chart)
    assert initial == _names(templates[name])[templates[name].find("init").get("ref")]


def test_two_controllers_with_seven_states():
    states = {name: [v for kind, v in ysc_vertices(ysc_chart(path)).values() if kind == "State"]
              for name, path in YSC.items()}
    assert {name: len(found) for name, found in states.items()} == {"MissionController": 4, "SafetyController": 3}
    assert {p.name for p in MODELS.glob("*.ysc")} == {p.name for p in YSC.values()}


@pytest.mark.parametrize("name", CONTROLLERS)
def test_statechart_transitions_equal_uppaal_edges(templates, name):
    _, rows = ysc_rows(ysc_chart(YSC[name]))
    assert Counter(rows) == Counter(uppaal_rows(templates[name]))


@pytest.mark.parametrize("name", CONTROLLERS)
def test_statechart_declarations_equal_uppaal(nta, templates, name):
    chart = ysc_chart(YSC[name])
    spec = chart.get("specification")
    assert re.search(r"^@EventDriven$", spec, re.M) and re.search(r"^@SuperSteps\(no\)$", spec, re.M)
    channels = {_uppaal_to_itemis("synchronisation", lab) for _, _, lab, _, _ in uppaal_rows(templates[name])}
    assert set(re.findall(r"^\s*in event (\w+)$", spec, re.M)) == channels
    uppaal = uppaal_values(nta, templates[name])
    for decl, value in spec_declarations(chart).items():
        assert decl in uppaal, f"{decl} is not declared in the UPPAAL model"
        if value:  # constants and initial values: same as in the UPPAAL model
            assert _norm(uppaal[decl]) == _norm(value), decl


@pytest.mark.parametrize("name", CONTROLLERS)
def test_generated_interface_equals_statechart(name):
    """Same constants (and values) and the same variables and events; nothing left over from V1."""
    constants, others = spec_interface(ysc_chart(YSC[name]))
    generated_constants, generated_others = generated_interface(GENERATED_CLASSES[name])
    assert generated_constants == {itemis_name(n, constant=True): v for n, v in constants.items()}
    assert generated_others == {itemis_name(n, constant=False) for n in others}


def test_itemis_writes_return_as_return_variable():
    """The one name the generator changes; simulation/controllers.py maps it back to RETURN."""
    constants, _ = generated_interface(MissionController)
    assert "RETURN_VARIABLE" in constants and "RETURN" not in constants
    assert RETURN == constants["RETURN_VARIABLE"]


# ----------------------------------------------------------------------------- 2. configuration

def test_generator_model_targets_the_generated_folder():
    sgen = SGEN.read_text(encoding="utf-8")
    assert re.search(r"GeneratorModel for create::python\b", sgen)
    assert set(re.findall(r"statechart (\w+)\s*\{", sgen)) == set(CONTROLLERS)
    assert set(re.findall(r'targetProject\s*=\s*"([^"]+)"', sgen)) == {"lunar_rover"}
    assert set(re.findall(r'targetFolder\s*=\s*"([^"]+)"', sgen)) == {"generated"}
    project = ET.parse(PROJECT).getroot()
    assert project.findtext("name") == "lunar_rover"
    assert "com.yakindu.sct.builder.SCTNature" in [n.text for n in project.iter("nature")]
    (link,) = project.iter("link")
    assert (link.findtext("name"), link.findtext("type"), link.findtext("locationURI")) == \
        ("generated", "2", "PARENT-2-PROJECT_LOC/generated")


def test_generated_folder_contains_only_generator_output():
    assert {p.name for p in GENERATED.glob("*.py")} == GENERATED_FILES
    for name in GENERATED_FILES:
        assert "Generated by itemis CREATE code generator." in (GENERATED / name).read_text(encoding="utf-8")


# ----------------------------------------------------------------------------- 3. integration

def test_command_values_equal_uppaal(gen):
    assert (STOP, MANUAL, RETURN) == (gen.STOP, gen.MANUAL, gen.RETURN)
    assert COMMAND_NAMES == {gen.STOP: "STOP", gen.MANUAL: "MANUAL", gen.RETURN: "RETURN"}


@pytest.mark.parametrize("request_name", ["STOP", "MANUAL", "RETURN"])
@pytest.mark.parametrize("permitted", [False, True])
def test_arbitrate_equals_uppaal(gen, request_name, permitted):
    request = getattr(gen, request_name)
    assert arbitrate(request, permitted) == gen.arbitrate(request, permitted)
    assert arbitrate(request, permitted) == (request if permitted else STOP)


# ----------------------------------------------------------------------------- 4. behavior

class ItemisMC:
    """simulation.controllers.MissionControl with the step(io)/tick(io)/state interface used by run()."""

    def __init__(self):
        self.control = MissionControl()

    @property
    def state(self):
        return self.control.state

    def step(self, io):
        io.mission_request = self.control.step(io.battery, io.distance)

    def tick(self, io):
        pass  # the UPPAAL template MissionController has no tick? edge


class ItemisSC:
    """simulation.controllers.SafetyControl with the step(io)/tick(io)/state interface used by run()."""

    def __init__(self):
        self.control = SafetyControl()

    @property
    def state(self):
        return self.control.state

    @property
    def watchdog_counter(self):
        return self.control.watchdog_counter

    def step(self, io):
        io.move_permitted = self.control.step(io.heartbeat)

    def tick(self, io):
        self.control.tick()


@pytest.fixture(scope="module")
def itemis(gen):
    """The cycle of docs/interfaces.md with the itemis-generated MC and SC and the hand-written arbitrate();
    only the signal container comes from the module translated from the UPPAAL model."""
    return types.SimpleNamespace(**{**vars(gen), "MissionController": ItemisMC, "SafetyController": ItemisSC,
                                    "arbitrate": arbitrate, "STOP": STOP, "MANUAL": MANUAL, "RETURN": RETURN})


def test_initial_state_before_second_0():
    mission, safety = MissionControl(), SafetyControl()
    assert (mission.state, mission.mission_request) == ("IDLE", STOP)
    assert (safety.state, safety.watchdog_counter, safety.move_permitted) == ("INIT", 0, False)
    assert arbitrate(mission.mission_request, safety.move_permitted) == STOP


# --- Mission Controller: every state, every input value

def mission_after(inputs) -> MissionControl:
    mission = MissionControl()
    for battery, distance in inputs:
        mission.step(battery, distance)
    return mission


FULL = 100  # BATTERY_MAX
REACH = {"IDLE": [], "EXPLORING": [(FULL, 0)], "RETURNING": [(FULL, 0), (0, 0)],
         "COMPLETED": [(FULL, 0), (0, 0), (0, 0)]}


@pytest.mark.parametrize("state", REACH)
def test_mission_step_equals_uppaal_for_every_input(gen, state):
    """Next state and mission request for all battery values 0-100 and distances 0-5 of the model."""
    assert FULL == gen.BATTERY_MAX
    for battery, distance in itertools.product(range(gen.BATTERY_MAX + 1), range(gen.DISTANCE_MAX + 1)):
        generated, uppaal, io = MissionControl(), gen.MissionController(), gen.Signals()
        for step_battery, step_distance in REACH[state] + [(battery, distance)]:
            assert generated.state == uppaal.state
            generated.step(step_battery, step_distance)
            io.battery, io.distance = step_battery, step_distance
            uppaal.step(io)
            assert generated.mission_request == io.mission_request
        assert (generated.state, generated.mission_request) == (uppaal.state, io.mission_request), \
            (state, battery, distance)


# (battery, distance) for each second from power-on -> (state, mission request) after the last step.
# Return condition: battery <= distance + 2 or distance >= 4 (docs/interfaces.md).
MISSION_CASES = {
    "start with battery 2 at the base: no start": ([(2, 0)], ("IDLE", STOP)),
    "start with battery 3 at the base": ([(3, 0)], ("EXPLORING", MANUAL)),
    "no start at the area limit, even with a full battery": ([(FULL, 4)], ("IDLE", STOP)),
    "energy: battery = distance + 3 keeps exploring": ([(10, 0), (6, 3)], ("EXPLORING", MANUAL)),
    "energy: battery = distance + 2 returns": ([(10, 0), (5, 3)], ("RETURNING", RETURN)),
    "area: distance 3 keeps exploring": ([(FULL, 0), (FULL, 3)], ("EXPLORING", MANUAL)),
    "area: distance 4 returns": ([(FULL, 0), (FULL, 4)], ("RETURNING", RETURN)),
    "both conditions in the same second": ([(10, 0), (6, 4)], ("RETURNING", RETURN)),
    "both conditions, one second later: still one return": ([(10, 0), (6, 4), (6, 4)], ("RETURNING", RETURN)),
    "only the distance changes and triggers the energy return": ([(10, 0), (5, 2), (5, 3)], ("RETURNING", RETURN)),
    "only the battery changes and triggers the energy return": ([(10, 0), (6, 3), (5, 3)], ("RETURNING", RETURN)),
    "returning ignores the battery": ([(10, 0), (5, 3), (0, 2)], ("RETURNING", RETURN)),
    "returning ends at distance 0": ([(10, 0), (5, 3), (3, 0)], ("COMPLETED", STOP)),
    "return begins at the base: at most one transition per step": ([(10, 0), (2, 0)], ("RETURNING", RETURN)),
    "return begins at the base: completed one second later": ([(10, 0), (2, 0), (2, 0)], ("COMPLETED", STOP)),
}


@pytest.mark.parametrize("case", MISSION_CASES)
def test_mission_boundary_values(case):
    inputs, expected = MISSION_CASES[case]
    mission = mission_after(inputs)
    assert (mission.state, mission.mission_request) == expected


def test_mission_completion_is_permanent(gen):
    mission = mission_after(REACH["COMPLETED"])
    for battery, distance in itertools.product(range(gen.BATTERY_MAX + 1), range(gen.DISTANCE_MAX + 1)):
        assert mission.step(battery, distance) == STOP
        assert mission.state == "COMPLETED"


# --- Safety Controller: watchdog boundary

def safety_trace(heartbeats) -> list[tuple]:
    """(watchdog_counter before the step, state, permission) for each second, step then tick."""
    safety, trace = SafetyControl(), []
    for heartbeat in heartbeats:
        counter = safety.watchdog_counter
        safety.step(heartbeat)
        trace.append((counter, safety.state, safety.move_permitted))
        safety.tick()
    return trace


OP, ES, IN = "OPERATIONAL", "EMERGENCY_STOP", "INIT"
# Heartbeats from second 0 -> expected trace. Last accepted heartbeat in second t: the rover may drive in
# t, t + 1 and t + 2; from t + 3 the SC is in EMERGENCY_STOP (docs/interfaces.md, Klarstellungen).
SAFETY_CASES = {
    "heartbeat one second before the timeout is accepted":
        ([True, False, True, False, False], [(0, OP, True), (1, OP, True), (2, OP, True), (1, OP, True),
                                             (2, OP, True)]),
    "heartbeat exactly at the timeout is ignored":
        ([True, False, False, True], [(0, OP, True), (1, OP, True), (2, OP, True), (3, ES, False)]),
    "heartbeats after the timeout are ignored, the counter stops":
        ([True, False, False, False, True, True], [(0, OP, True), (1, OP, True), (2, OP, True), (3, ES, False),
                                                   (3, ES, False), (3, ES, False)]),
    "first heartbeat one second before the timeout":
        ([False, False, True], [(0, IN, False), (1, IN, False), (2, OP, True)]),
    "first heartbeat exactly at the timeout":
        ([False, False, False, True], [(0, IN, False), (1, IN, False), (2, IN, False), (3, ES, False)]),
}


@pytest.mark.parametrize("case", SAFETY_CASES)
def test_watchdog_boundary(gen, case):
    heartbeats, expected = SAFETY_CASES[case]
    assert gen.WATCHDOG_TIMEOUT == 3
    assert safety_trace(heartbeats) == expected


# --- both controllers in the same second

@pytest.mark.parametrize("mission_inputs, last_input, mission_state", [
    ([(10, 0), (10, 1), (10, 2)], (5, 3), "RETURNING"),
    ([(10, 0), (5, 3), (4, 2)], (3, 0), "COMPLETED"),
])
def test_simultaneous_mission_and_safety_transitions(mission_inputs, last_input, mission_state):
    mission, safety = MissionControl(), SafetyControl()
    for (battery, distance), heartbeat in zip(mission_inputs, [True, False, False]):
        mission.step(battery, distance)
        safety.step(heartbeat)
        safety.tick()
    assert safety.state == OP
    request = mission.step(*last_input)
    permitted = safety.step(True)  # heartbeat exactly at the timeout
    assert (mission.state, safety.state) == (mission_state, ES)
    assert arbitrate(request, permitted) == STOP


# --- closed loop with the minimal core simulation of Stage 02

@pytest.mark.parametrize("scenario, initial_battery, missing, events, final", SCENARIOS)
def test_generated_controllers_reproduce_scenario(itemis, scenario, initial_battery, missing, events, final):
    log = run(itemis, initial_battery, missing, driver=DRIVERS.get(scenario, s1_driver))
    for (key, state), second in events.items():
        assert first(log, key, state) == second, scenario
    for second, values in VALUES.get(scenario, {}).items():
        assert (log[second]["distance"], log[second]["battery"]) == values, (scenario, second)
    end = log[-1]
    assert (end["mission_state"], end["safety_state"], end["distance"], end["battery"]) == final, scenario
    if scenario == "S10":
        assert {entry["mission_state"] for entry in log} == {"IDLE"}
    for entry in log:  # R11: MANUAL exactly in EXPLORING with permission
        manual = entry["mission_state"] == "EXPLORING" and entry["move_permitted"]
        assert (entry["actuator_command"] == MANUAL) == manual, (scenario, entry["second"])


@pytest.mark.parametrize("driver", [s1_driver, always_weg])
@pytest.mark.parametrize("initial_battery", [0, 2, 3, 4, 5, 6, 7, 10, 20, 100])
def test_generated_controllers_equal_uppaal_controllers(gen, itemis, initial_battery, driver):
    """Same per-second log for all 1024 heartbeat patterns of seconds 1-10 (heartbeats after that)."""
    for pattern in itertools.product((False, True), repeat=10):
        missing = {second for second, missed in enumerate(pattern, start=1) if missed}
        assert run(itemis, initial_battery, missing, 14, driver) == run(gen, initial_battery, missing, 14, driver), (
            initial_battery, sorted(missing)
        )


def controller_trace(module, inputs) -> list[tuple]:
    """Steps 2, 3 and 5 of each second for given (battery, distance, heartbeat); no environment."""
    io, mission, safety = module.Signals(), module.MissionController(), module.SafetyController()
    trace = []
    for battery, distance, heartbeat in inputs:
        io.battery, io.distance, io.heartbeat = battery, distance, heartbeat
        mission.step(io)
        safety.step(io)
        command = module.arbitrate(io.mission_request, io.move_permitted)
        trace.append((mission.state, safety.state, safety.watchdog_counter, io.mission_request,
                      io.move_permitted, command))
        mission.tick(io)
        safety.tick(io)
    return trace


def test_independent_inputs_equal_uppaal_controllers(gen, itemis):
    """Battery, distance and heartbeat chosen independently each second (fixed seed, 500 runs of 30 s)."""
    rng = random.Random(2026)
    for _ in range(500):
        inputs = [(rng.randint(0, 8), rng.randint(0, gen.DISTANCE_MAX), rng.random() < 0.75) for _ in range(30)]
        assert controller_trace(itemis, inputs) == controller_trace(gen, inputs), inputs


# ----------------------------------------------------------------------------- 5. reproducibility

def _itemis_installed() -> bool:
    sys.path.insert(0, str(RUN_SCC.parent))
    try:
        from run_scc import itemis_app
    finally:
        sys.path.pop(0)
    return (itemis_app() / "Contents/MacOS/itemisCREATE").is_file()


@pytest.mark.skipif(not _itemis_installed(), reason="itemis CREATE not installed (set ITEMIS_CREATE_APP)")
def test_generated_equals_fresh_generation(tmp_path):
    """generated/ is exactly what the official generator produces from the statecharts (no hand edits)."""
    result = subprocess.run([sys.executable, "-I", str(RUN_SCC), "--out", str(tmp_path)],
                            capture_output=True, text=True, timeout=300)
    assert result.returncode == 0, result.stdout + result.stderr
    assert {p.name for p in tmp_path.glob("*.py")} == GENERATED_FILES
    _, mismatch, errors = filecmp.cmpfiles(tmp_path, GENERATED, sorted(GENERATED_FILES), shallow=False)
    assert not mismatch and not errors, (mismatch, errors)
