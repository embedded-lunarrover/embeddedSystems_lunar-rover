// In-browser Python runtime (Pyodide) for static/serverless hosting (e.g. Vercel).
//
// Runs the exact unmodified itemis CREATE controllers (generated/mission_controller.py,
// generated/safety_controller.py) and simulation/controllers.py + simulation/runtime.py
// inside WebAssembly CPython so every 1-second control cycle completes in < 1 ms locally
// with zero per-second network round-trips or physics hitches.
//
// Local development (Vite dev/preview) keeps using adapter/controller_bridge.py directly.

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/'

const CONTROLLER_FILES = [
    'generated/mission_controller.py',
    'generated/safety_controller.py',
    'simulation/__init__.py',
    'simulation/controllers.py',
    'simulation/runtime.py',
]

const BRIDGE_PYTHON = `
from __future__ import annotations

import json
import sys
import time

sys.dont_write_bytecode = True
if "/rover" not in sys.path:
    sys.path.insert(0, "/rover")

from simulation import controllers, runtime


class BridgeError(Exception):
    pass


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


def _parameters(mission=None, safety=None) -> dict:
    mc = mission.machine if mission is not None else controllers.MissionController()
    sc = safety if safety is not None else controllers.SafetyControl()
    return {
        "BATTERY_MAX": runtime.BATTERY_MAX,
        "HEARTBEAT_PERIOD": runtime.HEARTBEAT_PERIOD,
        "AREA_LIMIT": mc.AREA_LIMIT,
        "BATTERY_RESERVE": mc.BATTERY_RESERVE,
        "WATCHDOG_TIMEOUT": sc.watchdog_timeout,
    }


class _BrowserBridge:
    def __init__(self, commit, modified):
        self.commit = commit
        self.modified = modified
        self.session = None
        self.mission = None
        self.safety = None
        self.second = 0

    def _revision(self) -> dict:
        return {
            "commit": self.commit,
            "modified": self.modified,
            "sha256": runtime.controller_sha256(),
        }

    def handle(self, message: dict) -> dict:
        kind = message.get("type")
        if kind == "hello":
            return {"revision": self._revision(), "parameters": _parameters()}

        if kind == "start":
            battery = _int(message, "battery", 0, runtime.BATTERY_MAX)
            label = str(message.get("label") or "")
            self.mission = controllers.MissionControl()
            self.safety = controllers.SafetyControl()
            self.second = 0
            now = time.time()
            self.session = time.strftime("%Y%m%d-%H%M%S", time.localtime(now)) + f"-{int(now * 1000) % 1000:03d}"
            if label:
                clean = "".join(ch for ch in label if ch.isalnum() or ch in "-_")[:40]
                if clean:
                    self.session += f"-{clean}"

            initial = {
                "battery": battery,
                "distance": 0,
                "mission_state": self.mission.state,
                "safety_state": self.safety.state,
                "watchdog_counter": self.safety.watchdog_counter,
                "mission_request": controllers.COMMAND_NAMES[self.mission.mission_request],
                "move_permitted": self.safety.move_permitted,
                "actuator_command": controllers.COMMAND_NAMES[
                    controllers.arbitrate(self.mission.mission_request, self.safety.move_permitted)
                ],
            }
            return {
                "session": self.session,
                "initial": initial,
                "parameters": _parameters(self.mission, self.safety),
                "revision": self._revision(),
            }

        if kind == "cycle":
            if self.mission is None or message.get("session") != self.session:
                raise BridgeError("unknown or outdated mission session")
            second = _int(message, "second", 0)
            if second != self.second:
                raise BridgeError(f"expected the cycle of second {self.second}, got {second}")
            battery = _int(message, "battery", 0, runtime.BATTERY_MAX)
            distance = _int(message, "distance", 0)
            heartbeat = message.get("heartbeat")
            if not isinstance(heartbeat, bool):
                raise BridgeError("heartbeat must be true or false")

            watchdog_before_step = self.safety.watchdog_counter
            mission_request = self.mission.step(battery, distance)
            move_permitted = self.safety.step(heartbeat)
            actuator_command = controllers.arbitrate(mission_request, move_permitted)

            record = {
                "second": second,
                "heartbeat": heartbeat,
                "battery": battery,
                "distance": distance,
                "mission_state": self.mission.state,
                "safety_state": self.safety.state,
                "watchdog_counter": watchdog_before_step,
                "mission_request": controllers.COMMAND_NAMES[mission_request],
                "move_permitted": move_permitted,
                "actuator_command": controllers.COMMAND_NAMES[actuator_command],
            }
            self.safety.tick()
            self.second += 1
            return record

        raise BridgeError(f"unknown message type {kind!r}")


_bridge = None


def _init_bridge(meta_json: str) -> str:
    global _bridge
    meta = json.loads(meta_json)
    _bridge = _BrowserBridge(meta.get("commit"), meta.get("modified"))
    return json.dumps({"ok": True, **_bridge.handle({"type": "hello"})})


def _handle_json(raw: str) -> str:
    try:
        message = json.loads(raw)
        return json.dumps({"ok": True, **_bridge.handle(message)})
    except (BridgeError, ValueError, ImportError) as error:
        return json.dumps({"ok": False, "error": str(error)})
`

export class BrowserBridge
{
    constructor(handleJson)
    {
        this.handleJson = handleJson
    }

    static async create(serverRevision = null)
    {
        const [ pyodide, files ] = await Promise.all([
            import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`).then(({ loadPyodide }) =>
                loadPyodide({ indexURL: PYODIDE_BASE })
            ),
            Promise.all(CONTROLLER_FILES.map(async (rel) =>
            {
                const response = await fetch(`/_controllers/${rel}`, { cache: 'no-cache' })
                if(!response.ok)
                    throw new Error(`Failed to fetch /_controllers/${rel} (HTTP ${response.status})`)
                return [ rel, new Uint8Array(await response.arrayBuffer()) ]
            }))
        ])

        pyodide.FS.mkdirTree('/rover/generated')
        pyodide.FS.mkdirTree('/rover/simulation')
        for(const [ rel, bytes ] of files)
            pyodide.FS.writeFile(`/rover/${rel}`, bytes)

        pyodide.runPython(BRIDGE_PYTHON)

        const initBridge = pyodide.globals.get('_init_bridge')
        const handleJson = pyodide.globals.get('_handle_json')
        const hello = JSON.parse(initBridge(JSON.stringify({
            commit: serverRevision?.commit ?? null,
            modified: serverRevision?.modified ?? null
        })))
        initBridge.destroy()

        if(!hello.ok)
            throw new Error(hello.error ?? 'BrowserBridge initialization failed')

        if(serverRevision?.sha256)
        {
            for(const [ key, digest ] of Object.entries(serverRevision.sha256))
            {
                if(hello.revision?.sha256?.[key] !== digest)
                    throw new Error(`SHA-256 mismatch for ${key}`)
            }
        }

        return new BrowserBridge(handleJson)
    }

    send(message)
    {
        const answer = JSON.parse(this.handleJson(JSON.stringify(message)))
        if(!answer || !answer.ok)
            throw new Error(answer?.error ?? 'BrowserBridge error')
        return answer
    }
}
