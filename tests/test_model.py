"""Stage 02 structural checks of the formal model (models/uppaal/lunar_rover.xml).

These tests need no verifyta. They check the structure of the model, that its
parameters, states, commands and Mission Controller conditions match
docs/01_use_case_und_anforderungen.md and docs/02_architektur_und_modelle.md,
that the value ranges do not already enforce R7 and R12, and that all UPPAAL
templates and controller states are documented. Guards and actions are also
checked by behavior in tests/test_codegen_feasibility.py and
tests/test_itemis_codegen.py. Formal verification of the requirements is Stage 03.
"""

import re
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / "models" / "uppaal" / "lunar_rover.xml"
MODELS_DOC = ROOT / "docs" / "02_architektur_und_modelle.md"
ASSUMPTIONS_DOC = ROOT / "docs" / "01_use_case_und_anforderungen.md"
INTERFACES_DOC = ROOT / "docs" / "02_architektur_und_modelle.md"

PARAM_ROWS = {
    "Gebietsgrenze": "AREA_LIMIT",
    "Maximale Akkukapazität": "BATTERY_MAX",
    "Energiereserve bei Ankunft": "BATTERY_RESERVE",
    "Heartbeat-Takt": "HEARTBEAT_PERIOD",
    "Heartbeat-Timeout": "WATCHDOG_TIMEOUT",
}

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


def _documented_parameters() -> dict[str, int]:
    text = ASSUMPTIONS_DOC.read_text(encoding="utf-8")
    raw = dict(re.findall(r"^\| ([^|]+?) \| `(\d+)` ", text, re.M))
    return {param: int(raw[label]) for label, param in PARAM_ROWS.items()}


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
    """docs/02_architektur_und_modelle.md documents every UPPAAL template and its key states/images."""
    doc = MODELS_DOC.read_text(encoding="utf-8")
    assert name in doc, f"{MODELS_DOC.name} does not mention template {name}"
    if name in CONTROLLERS:
        assert f"images/{name}_itemis.png" in doc
        assert (MODELS_DOC.parent / "images" / f"{name}_itemis.png").is_file()
        for state in _names(templates[name]).values():
            assert f"`{state}`" in doc, f"{MODELS_DOC.name} misses state {state} of {name}"
    elif name == "RoverPhysics":
        for state in _names(templates[name]).values():
            assert f"`{state}`" in doc, f"{MODELS_DOC.name} misses phase {state} of RoverPhysics"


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
    documented = _documented_parameters()
    assert set(model) == {"AREA_LIMIT", "BATTERY_MAX", "BATTERY_RESERVE", "WATCHDOG_TIMEOUT"}
    for name, value in model.items():
        assert documented[name] == value, name
    # Conditions on the values (docs/01_use_case_und_anforderungen.md)
    assert model["AREA_LIMIT"] >= 1
    assert model["BATTERY_RESERVE"] >= 0
    assert model["BATTERY_RESERVE"] + 2 <= model["BATTERY_MAX"]
    assert documented["HEARTBEAT_PERIOD"] < model["WATCHDOG_TIMEOUT"] - 1


def test_value_ranges_do_not_enforce_r7_and_r12(nta, templates):
    """The distance must be able to exceed AREA_LIMIT and the battery to fall below the
    distance, otherwise R7 and R12 would hold trivially. Initial battery: every value 0..BATTERY_MAX."""
    declarations = _text(nta.find("declaration"))
    assert "const int DISTANCE_MAX = AREA_LIMIT + 1;" in declarations
    assert "int[0, DISTANCE_MAX] distance = 0;" in declarations
    assert "int[0, BATTERY_MAX] battery = BATTERY_MAX;" in declarations
    selects = [_text(lab) for lab in templates["ClockAndHeartbeat"].iter("label") if lab.get("kind") == "select"]
    assert any("initial_battery : int[0, BATTERY_MAX]" in s for s in selects)


def test_states_and_commands_match_interfaces(nta, templates):
    text = INTERFACES_DOC.read_text(encoding="utf-8")
    for name in CONTROLLERS:
        for state in _names(templates[name]).values():
            assert f"`{state}`" in text, state
    declarations = _text(nta.find("declaration"))
    model = dict(re.findall(r"const Command (\w+)\s*=\s*(\d+);", declarations))
    assert set(model) == {"STOP", "MANUAL", "RETURN"}
    assert sorted(model.values()) == ["0", "1", "2"]
    for signal in ("mission_request", "actuator_command"):
        row = re.search(rf"^\| `{signal}` \|.+\|$", text, re.M)
        assert row, signal
        assert set(re.findall(r"`(STOP|MANUAL|RETURN)`", row.group(0))) == set(model)


def test_mission_controller_matches_interfaces(templates):
    """Transitions, conditions and mission_request of the MC match docs/02_architektur_und_modelle.md."""
    text = INTERFACES_DOC.read_text(encoding="utf-8")
    section = text.split("### Missionssteuerung")[1].split("\n### ")[0]
    expected_guards = {
        ("IDLE", "EXPLORING"): "battery > distance + BATTERY_RESERVE + 1 and distance < AREA_LIMIT",
        ("EXPLORING", "RETURNING"): "battery <= distance + BATTERY_RESERVE + 1 or distance >= AREA_LIMIT",
        ("RETURNING", "COMPLETED"): "distance == 0",
    }
    expected_requests = {
        "IDLE": "STOP",
        "EXPLORING": "MANUAL",
        "RETURNING": "RETURN",
        "COMPLETED": "STOP",
    }
    template = templates["MissionController"]
    names = _names(template)
    model = {}
    for transition in template.findall("transition"):
        labels = {lab.get("kind"): _text(lab) for lab in transition.findall("label")}
        target = names[transition.find("target").get("ref")]
        model[(names[transition.find("source").get("ref")], target)] = labels["guard"]
        assert labels["assignment"] == f"mission_request = {expected_requests[target]}"
    assert model == expected_guards
    assert expected_requests[names[template.find("init").get("ref")]] == "STOP"
    for snippet in (
        "`IDLE`", "`EXPLORING`", "`RETURNING`", "`COMPLETED`",
        "`battery > distance + 2`", "`distance < 4`",
        "`battery <= distance + 2`", "`distance >= 4`",
        "`0`", "`STOP`", "`MANUAL`", "`RETURN`",
    ):
        assert snippet in section, snippet
