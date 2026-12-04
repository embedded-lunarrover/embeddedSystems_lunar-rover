"""Stage 02 structural checks of the formal model (models/uppaal/lunar_rover.xml).

These tests need no verifyta. They check the structure of the model, that its
parameters, states, commands and Mission Controller conditions equal docs/assumptions.md
and docs/interfaces.md, that the value ranges do not already enforce R7 and R12, and
that the plain-language state diagrams in docs/models.md have the same states,
initial state and transitions as the model. Guards and actions are also checked by
behavior in tests/test_codegen_feasibility.py (all scenarios). Formal verification
of the requirements is Stage 03.
"""

import re
from collections import Counter
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
MODELS_DOC = ROOT / "docs" / "models.md"
ASSUMPTIONS_DOC = ROOT / "docs" / "assumptions.md"
INTERFACES_DOC = ROOT / "docs" / "interfaces.md"

TEMPLATES = {
    "MissionController": "mission_controller",
    "SafetyController": "safety_controller",
    "ClockAndHeartbeat": "clock_and_heartbeat",
    "RoverPhysics": "rover_physics",
}
ENVIRONMENT = ("ClockAndHeartbeat", "RoverPhysics")
CONTROLLERS = ("MissionController", "SafetyController")


def _text(element) -> str:
    return " ".join((element.text or "").split())


@pytest.fixture(scope="module")
def nta():
    return ET.parse(MODEL).getroot()


@pytest.fixture(scope="module")
def templates(nta):
    return {t.findtext("name"): t for t in nta.findall("template")}


def _names(template) -> dict[str, str]:
    return {loc.get("id"): loc.findtext("name") for loc in template.findall("location")}


def _row(template, transition) -> tuple:
    """A transition as a row of the tables in docs/models.md: from, to, event, guard, action."""
    names = _names(template)
    labels = {lab.get("kind"): _text(lab) for lab in transition.findall("label")}
    event = labels.get("synchronisation") or (
        "select " + labels["select"] if "select" in labels else ""
    )
    return (
        names[transition.find("source").get("ref")],
        names[transition.find("target").get("ref")],
        event,
        labels.get("guard", ""),
        labels.get("assignment", ""),
    )


def _model_automaton(template):
    names = _names(template)
    rows = Counter(_row(template, t) for t in template.findall("transition"))
    return names[template.find("init").get("ref")], set(names.values()), rows


def _doc_diagrams() -> dict:
    """Parse the mermaid state diagrams tagged '%% template: <name>' in docs/models.md."""
    blocks = re.findall(r"```mermaid\n(stateDiagram-v2\n.*?)```", MODELS_DOC.read_text(), re.S)
    edge_re = re.compile(r"^\s*(\S+)\s*-->\s*([^\s:]+)")
    automata = {}
    for block in blocks:
        tag = re.search(r"%% template: (\w+)", block)
        assert tag, "every state diagram in docs/models.md names its template"
        init, states, edges = None, set(), Counter()
        for line in block.splitlines():
            m = edge_re.match(line)
            if not m:
                continue
            src, dst = m.groups()
            if src == "[*]":
                init = dst
                states.add(dst)
            else:
                states.update((src, dst))
                edges[(src, dst)] += 1
        automata[tag.group(1)] = (init, states, edges)
    return automata


def test_model_has_exactly_the_four_automata(nta, templates):
    assert set(templates) == set(TEMPLATES)
    system = _text(nta.find("system"))
    for template, instance in TEMPLATES.items():
        assert re.search(rf"\b{instance}\s*=\s*{template}\(\);", system)
    assert "system clock_and_heartbeat, rover_physics, mission_controller, safety_controller;" in system


def test_exactly_seven_controller_states(templates):
    assert sum(len(templates[name].findall("location")) for name in CONTROLLERS) == 7


@pytest.mark.parametrize("name", list(TEMPLATES))
def test_diagram_matches_model(templates, name):
    doc = _doc_diagrams()
    assert name in doc, f"docs/models.md has no diagram for {name}"
    model_init, model_states, model_rows = _model_automaton(templates[name])
    doc_init, doc_states, doc_edges = doc[name]
    assert doc_init == model_init
    assert doc_states == model_states
    assert doc_edges == Counter((r[0], r[1]) for r in model_rows.elements())


def test_channels_are_the_two_broadcast_clock_signals(nta):
    declarations = _text(nta.find("declaration"))
    assert re.findall(r"\bchan\s+(\w+)", declarations) == ["step", "tick"]
    assert "broadcast chan step;" in declarations
    assert "broadcast chan tick;" in declarations


@pytest.mark.parametrize("name", CONTROLLERS)
def test_controllers_only_react_to_the_clock_signals(templates, name):
    allowed = {"step?"} if name == "MissionController" else {"step?", "tick?"}
    for transition in templates[name].findall("transition"):
        syncs = [_text(lab) for lab in transition.findall("label") if lab.get("kind") == "synchronisation"]
        assert len(syncs) == 1 and syncs[0] in allowed


@pytest.mark.parametrize("name", CONTROLLERS)
def test_controllers_have_no_clocks_and_never_block_time(templates, name):
    # No clocks: UPPAAL can check deadlock freedom only without clock guards on
    # broadcast receivers, and the generated code counts seconds instead.
    template = templates[name]
    declaration = template.find("declaration")
    assert declaration is None or not re.search(r"\bclock\b", _text(declaration))
    for loc in template.findall("location"):
        assert loc.find("committed") is None and loc.find("urgent") is None
        assert not [lab for lab in loc.findall("label") if lab.get("kind") == "invariant"]


def test_rover_only_reacts_to_tick_and_never_blocks_time(templates):
    # The rover physics changes battery and distance only at the end of a second (step 4, docs/interfaces.md).
    rover = templates["RoverPhysics"]
    assert not re.search(r"\bclock\b", _text(rover.find("declaration")))
    for loc in rover.findall("location"):
        assert loc.find("committed") is None and loc.find("urgent") is None
        assert not [lab for lab in loc.findall("label") if lab.get("kind") == "invariant"]
    for transition in rover.findall("transition"):
        syncs = [_text(lab) for lab in transition.findall("label") if lab.get("kind") == "synchronisation"]
        assert syncs == ["tick?"]


def test_time_passes_only_in_execute(templates):
    for loc in templates["ClockAndHeartbeat"].findall("location"):
        name = loc.findtext("name")
        invariants = [_text(lab) for lab in loc.findall("label") if lab.get("kind") == "invariant"]
        if name == "EXECUTE":
            assert loc.find("committed") is None and invariants == ["step_clock <= 1"]
        else:
            assert loc.find("committed") is not None, name


def _parameters(nta) -> dict[str, int]:
    declarations = _text(nta.find("declaration"))
    return {k: int(v) for k, v in re.findall(r"const int (\w+)\s*=\s*(\d+);", declarations)}


def test_parameters_match_assumptions(nta):
    model = _parameters(nta)
    documented = dict(re.findall(r"^\| `(\w+)` \| (\d+) ", ASSUMPTIONS_DOC.read_text(), re.M))
    assert set(model) == {"AREA_LIMIT", "BATTERY_MAX", "BATTERY_RESERVE", "WATCHDOG_TIMEOUT"}
    for name, value in model.items():
        assert int(documented[name]) == value, name
    # Conditions on the values (docs/assumptions.md, Parameter)
    assert model["AREA_LIMIT"] >= 1
    assert model["BATTERY_RESERVE"] >= 0
    assert model["BATTERY_RESERVE"] + 2 <= model["BATTERY_MAX"]
    assert int(documented["HEARTBEAT_PERIOD"]) < model["WATCHDOG_TIMEOUT"] - 1


def test_value_ranges_do_not_enforce_r7_and_r12(nta, templates):
    """docs/assumptions.md: the distance must be able to exceed AREA_LIMIT and the battery to fall below the
    distance, otherwise R7 and R12 would hold trivially. Initial battery: every value 0..BATTERY_MAX."""
    declarations = _text(nta.find("declaration"))
    assert "const int DISTANCE_MAX = AREA_LIMIT + 1;" in declarations
    assert "int[0, DISTANCE_MAX] distance = 0;" in declarations
    assert "int[0, BATTERY_MAX] battery = BATTERY_MAX;" in declarations
    selects = [_text(lab) for lab in templates["ClockAndHeartbeat"].iter("label") if lab.get("kind") == "select"]
    assert any("initial_battery : int[0, BATTERY_MAX]" in s for s in selects)


def test_states_and_commands_match_interfaces(nta, templates):
    text = INTERFACES_DOC.read_text()
    for name, doc_type in (("MissionController", "MissionState"), ("SafetyController", "SafetyState")):
        documented = re.search(rf"`{doc_type}` = (.+)", text).group(1)
        assert set(re.findall(r"`(\w+)`", documented)) == set(_names(templates[name]).values())
    declarations = _text(nta.find("declaration"))
    model = dict(re.findall(r"const Command (\w+)\s*=\s*(\d+);", declarations))
    documented = re.search(r"`Command` = (.+?)\n(?!\s)", text, re.S).group(1)
    assert set(model) == set(re.findall(r"`(\w+)` \(", documented)) == {"STOP", "MANUAL", "RETURN"}
    assert sorted(model.values()) == ["0", "1", "2"]


def _doc_condition(cell: str) -> str:
    """A condition from the table in docs/interfaces.md in UPPAAL syntax."""
    cell = cell.replace("`", "").replace("≤", "<=").replace("≥", ">=")
    cell = re.sub(r"(?<![<>=!])=(?!=)", "==", cell)
    return " ".join(cell.replace(" und ", " and ").replace(" oder ", " or ").split())


def test_mission_controller_matches_interfaces(templates):
    """Transitions, conditions and mission_request of the MC equal docs/interfaces.md (Schritt der MC)."""
    text = INTERFACES_DOC.read_text()
    section = text.split("## Schritt der Missionssteuerung")[1].split("\n## ")[0]
    documented = {(src, dst): _doc_condition(cond) for src, dst, cond in
                  re.findall(r"^\| `(\w+)` \| `(\w+)` \| (.+?) \|$", section, re.M)}
    requests = {}
    for states, request in re.findall(r"^\| ((?:`\w+`(?:, )?)+) \| `(\w+)` \|$", section, re.M):
        requests.update({state: request for state in re.findall(r"`(\w+)`", states)})
    template = templates["MissionController"]
    names = _names(template)
    model = {}
    for transition in template.findall("transition"):
        labels = {lab.get("kind"): _text(lab) for lab in transition.findall("label")}
        target = names[transition.find("target").get("ref")]
        model[(names[transition.find("source").get("ref")], target)] = labels["guard"]
        assert labels["assignment"] == f"mission_request = {requests[target]}"
    assert model == documented
    assert requests[names[template.find("init").get("ref")]] == "STOP"
