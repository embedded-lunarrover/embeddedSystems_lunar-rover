"""Vercel Python Serverless Function for POST /api/controller.

Runs the unmodified generated itemis CREATE controllers (generated/mission_controller.py,
generated/safety_controller.py) and simulation/controllers.py + simulation/runtime.py.
Keeps an in-memory LRU session cache for O(1) warm invocations and falls back to
deterministic public-API replay from the compact cycle input history (`state`) on
serverless cold starts or cross-instance routing.
"""

from __future__ import annotations

from collections import OrderedDict
from http.server import BaseHTTPRequestHandler
import json
import os
from pathlib import Path
import sys
import time
import uuid

API_DIR = Path(__file__).resolve().parent
DEMO_DIR = API_DIR.parent
REPO_DIR = DEMO_DIR.parent

MAX_SESSIONS = 64
_CONTROLLERS = None
_RUNTIME = None
_SESSIONS: OrderedDict[str, "_Session"] = OrderedDict()


class BridgeError(Exception):
    pass


def _find_project_root() -> Path:
    candidates = (REPO_DIR, DEMO_DIR / "_controllers", DEMO_DIR)
    for root in candidates:
        if (root / "simulation" / "controllers.py").is_file() and (
            root / "generated" / "mission_controller.py"
        ).is_file():
            return root
    raise BridgeError(
        f"simulation/controllers.py and generated/ not found (checked {[str(c) for c in candidates]})"
    )


def _load_project():
    global _CONTROLLERS, _RUNTIME
    if _CONTROLLERS is None or _RUNTIME is None:
        root = _find_project_root()
        sys.dont_write_bytecode = True
        if str(root) not in sys.path:
            sys.path.insert(0, str(root))
        from simulation import controllers, runtime  # noqa: E402

        _CONTROLLERS = controllers
        _RUNTIME = runtime
    return _CONTROLLERS, _RUNTIME


def _revision(runtime) -> dict:
    commit = os.environ.get("VERCEL_GIT_COMMIT_SHA") or None
    return {
        "commit": commit,
        "modified": False if commit else None,
        "sha256": runtime.controller_sha256(),
    }


def _parameters(controllers, runtime, mission=None, safety=None) -> dict:
    mc = mission.machine if mission is not None else controllers.MissionController()
    sc = safety if safety is not None else controllers.SafetyControl()
    return {
        "BATTERY_MAX": runtime.BATTERY_MAX,
        "HEARTBEAT_PERIOD": runtime.HEARTBEAT_PERIOD,
        "AREA_LIMIT": mc.AREA_LIMIT,
        "BATTERY_RESERVE": mc.BATTERY_RESERVE,
        "WATCHDOG_TIMEOUT": sc.watchdog_timeout,
    }


def _int(message: dict, key: str, low: int, high: int | None = None) -> int:
    value = message.get(key)
    if (
        not isinstance(value, int)
        or isinstance(value, bool)
        or value < low
        or (high is not None and value > high)
    ):
        raise BridgeError(f"{key} must be an integer in [{low}, {high if high is not None else '...'}]")
    return value


class _Session:
    def __init__(self, controllers):
        self.mission = controllers.MissionControl()
        self.safety = controllers.SafetyControl()
        self.second = 0
        self.history: list[list[int]] = []


def _store_session(session_id: str, entry: _Session) -> None:
    _SESSIONS[session_id] = entry
    _SESSIONS.move_to_end(session_id)
    while len(_SESSIONS) > MAX_SESSIONS:
        _SESSIONS.popitem(last=False)


def _replay_session(controllers, runtime, raw_state, expected_second: int) -> _Session:
    if not isinstance(raw_state, list) or len(raw_state) != expected_second:
        raise BridgeError("unknown or outdated mission session")

    entry = _Session(controllers)
    for item in raw_state:
        if not isinstance(item, list) or len(item) != 3:
            raise BridgeError("invalid mission state entry")
        b, d, hb = item
        if (
            not isinstance(b, int)
            or isinstance(b, bool)
            or not (0 <= b <= runtime.BATTERY_MAX)
            or not isinstance(d, int)
            or isinstance(d, bool)
            or d < 0
            or hb not in (0, 1, False, True)
        ):
            raise BridgeError("invalid mission state values")
        hb_bool = bool(hb)
        entry.mission.step(b, d)
        entry.safety.step(hb_bool)
        entry.safety.tick()
        entry.second += 1
        entry.history.append([b, d, 1 if hb_bool else 0])
    return entry


def handle_message(message: dict) -> dict:
    if not isinstance(message, dict):
        raise BridgeError("request body must be a JSON object")

    controllers, runtime = _load_project()
    kind = message.get("type")

    if kind == "hello":
        return {
            "runtime": "serverless",
            "revision": _revision(runtime),
            "parameters": _parameters(controllers, runtime),
        }

    if kind == "start":
        battery = _int(message, "battery", 0, runtime.BATTERY_MAX)
        label = str(message.get("label") or "")
        entry = _Session(controllers)

        session_id = time.strftime("%Y%m%d-%H%M%S") + f"-{uuid.uuid4().hex[:8]}"
        if label:
            clean = "".join(ch for ch in label if ch.isalnum() or ch in "-_")[:40]
            if clean:
                session_id += f"-{clean}"

        initial = {
            "battery": battery,
            "distance": 0,
            "mission_state": entry.mission.state,
            "safety_state": entry.safety.state,
            "watchdog_counter": entry.safety.watchdog_counter,
            "mission_request": controllers.COMMAND_NAMES[entry.mission.mission_request],
            "move_permitted": entry.safety.move_permitted,
            "actuator_command": controllers.COMMAND_NAMES[
                controllers.arbitrate(entry.mission.mission_request, entry.safety.move_permitted)
            ],
        }
        _store_session(session_id, entry)
        return {
            "session": session_id,
            "state": [],
            "initial": initial,
            "parameters": _parameters(controllers, runtime, entry.mission, entry.safety),
            "revision": _revision(runtime),
        }

    if kind == "cycle":
        session_id = message.get("session")
        if not isinstance(session_id, str) or not session_id:
            raise BridgeError("unknown or outdated mission session")

        second = _int(message, "second", 0)
        battery = _int(message, "battery", 0, runtime.BATTERY_MAX)
        distance = _int(message, "distance", 0)
        heartbeat = message.get("heartbeat")
        if not isinstance(heartbeat, bool):
            raise BridgeError("heartbeat must be true or false")

        entry = _SESSIONS.get(session_id)
        if entry is None or entry.second != second:
            entry = _replay_session(controllers, runtime, message.get("state"), second)
            _store_session(session_id, entry)
        else:
            _SESSIONS.move_to_end(session_id)

        watchdog_before_step = entry.safety.watchdog_counter
        mission_request = entry.mission.step(battery, distance)
        move_permitted = entry.safety.step(heartbeat)
        actuator_command = controllers.arbitrate(mission_request, move_permitted)

        entry.safety.tick()
        entry.second += 1
        entry.history.append([battery, distance, 1 if heartbeat else 0])

        return {
            "second": second,
            "heartbeat": heartbeat,
            "battery": battery,
            "distance": distance,
            "mission_state": entry.mission.state,
            "safety_state": entry.safety.state,
            "watchdog_counter": watchdog_before_step,
            "mission_request": controllers.COMMAND_NAMES[mission_request],
            "move_permitted": move_permitted,
            "actuator_command": controllers.COMMAND_NAMES[actuator_command],
            "state": entry.history,
        }

    raise BridgeError(f"unknown message type {kind!r}")


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
            message = json.loads(raw)
            result = handle_message(message)
            self._send_json(200, {"ok": True, **result})
        except (BridgeError, ValueError, ImportError) as error:
            self._send_json(400, {"ok": False, "error": str(error)})
        except Exception as error:  # pragma: no cover - defensive fallback
            self._send_json(500, {"ok": False, "error": f"controller error: {error}"})
