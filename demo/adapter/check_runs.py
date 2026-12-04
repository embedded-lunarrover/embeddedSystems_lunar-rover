"""Checks logged missions of the 3D world against the project's environment assumptions (docs/assumptions.md).

The formal verification of the project holds only if the environment keeps assumptions A1-A8 and the three rules
derived from them. The 3D world's physics is not part of the verified model, so each run is checked here from its
log (logs/missions/<session>.jsonl, written by controller_bridge.py): the measured integers the controllers saw,
and the exact physical values the browser sent along (distance travelled, metres outside the base zone, the
drive's phase and the moments it reached the base heading or stood still).

This is a test oracle, not part of the controllers or the drive: it decides nothing during a run. A passed run
shows the assumptions held in that run, nothing more.

    python3 -I adapter/check_runs.py                 all logs in logs/missions
    python3 -I adapter/check_runs.py FILE ...        selected logs
    python3 -I adapter/check_runs.py --json OUT      also write the measured values

Checked per run (t = second of a cycle, b/d = measured battery/distance, B/D = exact values):
  A1      battery only drops while moving: b(t+1) = b(t) when the rover stood still the whole second
          (travelled less than 0.05 m); the battery reading is floor(start - travelled / unit)
  A2      d = 0 only standing in the zone; never 0 while moving
  A3      per second at most one distance unit travelled; from the start of the last MANUAL second to the end of
          the overrun (STOP: standstill; RETURN: heading for the base) at most one unit
  A4      after STOP the rover comes to a standstill and stays there
  A5      from the start of the way back to standstill at most the distance at its start, in units
  A7      one cycle per 120 physics steps (1 s simulated); real time per cycle reported
  A8      every return that is not interrupted by an emergency stop reaches distance 0
  rule 1  |b(t+1) - b(t)| <= 1, |d(t+1) - d(t)| <= 1
  rule 2  from the last MANUAL cycle to the end of the overrun: b drops by at most 1, d rises by at most 1
  rule 3  on the way back: d never rises, b and d drop by turns (neither more than 1 ahead); at arrival, b dropped
          by at most d at its start
  R7      d <= AREA_LIMIT in every cycle
  R12     once the mission started: b >= d in every cycle; standing in the zone on the return: b >= 1
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

LEGACY_UNIT = 40.0   # m, DISTANCE_UNIT of logs written before the unit was logged with every cycle
STILL = 0.05         # m per second: below this the rover stood still
EPS = 1e-6


def load(path: Path):
    lines = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    header = next(line for line in lines if line["type"] == "start")
    cycles = [line for line in lines if line["type"] == "cycle" and line.get("physics")]
    return header, cycles


def reading(header: dict, travelled: float, unit: float) -> int:
    """Battery reading after `travelled` metres (A1, A2), as src/Mission/Sensors.js computes it."""
    return max(0, math.floor(header["initial"]["battery"] - travelled / unit))


def check(path: Path) -> dict:
    header, cycles = load(path)
    params = header["parameters"]
    failures: list[str] = []
    measures: dict = {"session": header["session"], "label": header["label"], "cycles": len(cycles),
                      "start_battery": header["initial"]["battery"]}

    def fail(text: str) -> None:
        failures.append(text)

    if not cycles:
        return {**measures, "failures": ["no cycles"], "passed": False}

    # The distance unit (m) the browser measured with (src/Mission/Sensors.js, DISTANCE_UNIT), logged per cycle
    UNIT = float(cycles[0]["physics"].get("unit", LEGACY_UNIT))
    measures["unit"] = UNIT
    if any(float(c["physics"].get("unit", LEGACY_UNIT)) != UNIT for c in cycles):
        fail("the distance unit changed within the run")

    started = False
    max_step = 0.0
    real = []
    overruns = []
    returns = []

    for i, c in enumerate(cycles):
        p = c["physics"]
        b, d = c["battery"], c["distance"]

        # A1 / A2: the readings follow the definitions
        if b != reading(header, p["travelled"], UNIT):
            fail(f"t={c['second']}: battery reading {b} does not match the distance travelled")
        if d == 0 and not (p["outside"] <= 0 and p["standing"]):
            fail(f"t={c['second']}: distance 0 while not standing in the base zone")
        if d > 0 and p["outside"] <= 0 and p["standing"]:
            fail(f"t={c['second']}: standing in the zone but distance {d}")

        # R7, R12
        if d > params["AREA_LIMIT"]:
            fail(f"R7 t={c['second']}: distance {d} > {params['AREA_LIMIT']}")
        if c["mission_state"] != "IDLE":
            started = True
        if started and b < d:
            fail(f"R12 t={c['second']}: battery {b} < distance {d}")
        if c["mission_state"] in ("RETURNING", "COMPLETED") and d == 0 and b < 1:
            fail(f"R12 t={c['second']}: arrived with battery {b}")

        if i + 1 < len(cycles):
            n = cycles[i + 1]
            moved = n["physics"]["travelled"] - p["travelled"]
            max_step = max(max_step, moved)
            real.append(n["physics"]["real"] - p["real"])
            if abs(n["physics"]["time"] - p["time"] - 1) > 1e-6:
                fail(f"A7 t={c['second']}: cycle after {n['physics']['time'] - p['time']} s of simulated time")
            # A3 (one second), rule 1, A1 (standing costs nothing)
            if moved > UNIT:
                fail(f"A3 t={c['second']}: {moved:.1f} m in one second")
            if abs(n["battery"] - b) > 1 or n["battery"] > b:
                fail(f"rule 1 t={c['second']}: battery {b} -> {n['battery']}")
            if abs(n["distance"] - d) > 1:
                fail(f"rule 1 t={c['second']}: distance {d} -> {n['distance']}")
            if moved < STILL and n["battery"] != b:
                fail(f"A1 t={c['second']}: battery changed while standing")

    # A3 / A4 / rule 2: overrun from the start of the last MANUAL second
    for i, c in enumerate(cycles[:-1]):
        if c["actuator_command"] != "MANUAL" or cycles[i + 1]["actuator_command"] == "MANUAL":
            continue
        command = cycles[i + 1]["actuator_command"]
        target = "aligned" if command == "RETURN" else "standstill"
        end = None
        for later in cycles[i + 1:]:
            if later["actuator_command"] != command and not (command == "RETURN" and later["actuator_command"] == "STOP"):
                break
            note = next((n for n in later["physics"]["notes"] if n["type"] in (target, "standstill", "zone")), None)
            if note:
                end = (later, note)
                break
            if later is not cycles[i + 1] and later["physics"]["standing"] and command == "STOP":
                end = (later, {"type": "standstill", "travelled": later["physics"]["travelled"], "distance": later["distance"]})
                break
        if not end:
            fail(f"A3/A8 t={c['second']}: the overrun after MANUAL -> {command} did not end within the log")
            continue
        later, note = end
        length = note["travelled"] - c["physics"]["travelled"]
        overruns.append({"second": c["second"], "command": command, "metres": round(length, 2),
                         "speed": round(c["physics"]["speed"], 2), "end": note["type"]})
        if length > UNIT:
            fail(f"A3 t={c['second']}: overrun of {length:.1f} m after MANUAL -> {command}")
        # rule 2 on the readings at the end of the overrun (as the sensors would read them at that step)
        end_battery = reading(header, note["travelled"], UNIT)
        if c["battery"] - end_battery > 1:
            fail(f"rule 2 t={c['second']}: battery {c['battery']} -> {end_battery} over the overrun")
        if note["distance"] - c["distance"] > 1:
            fail(f"rule 2 t={c['second']}: distance {c['distance']} -> {note['distance']} over the overrun")

    # A5 / A8 / rule 3: the way back, from 'aligned' to standstill in the zone
    for i, c in enumerate(cycles):
        aligned = next((n for n in c["physics"]["notes"] if n["type"] == "aligned"), None)
        if not aligned:
            continue
        arrival = None
        interrupted = None
        start_b, start_d = reading(header, aligned["travelled"], UNIT), aligned["distance"]
        previous_d = start_d
        for later in cycles[i + 1:]:
            if later["actuator_command"] == "MANUAL":
                interrupted = "MANUAL"
                break
            if later["distance"] > previous_d:
                fail(f"rule 3 t={later['second']}: distance rose on the way back ({previous_d} -> {later['distance']})")
            previous_d = later["distance"]
            lead = (start_b - later["battery"]) - (start_d - later["distance"])
            if abs(lead) > 1:
                fail(f"rule 3 t={later['second']}: battery and distance {abs(lead)} apart on the way back")
            if later["distance"] == 0:
                arrival = later  # the same cycle already gives STOP (COMPLETED)
                break
            if later["actuator_command"] != "RETURN":
                interrupted = later["actuator_command"]
                break
        entry = {"second": c["second"], "distance_at_start": aligned["distance"], "metres_outside": round(aligned["outside"], 2)}
        if arrival:
            stand = next((n for n in arrival["physics"]["notes"] if n["type"] == "standstill"), None)
            travelled_end = stand["travelled"] if stand else arrival["physics"]["travelled"]
            length = travelled_end - aligned["travelled"]
            entry.update({"metres": round(length, 2), "allowed": aligned["distance"] * UNIT, "arrived": arrival["second"],
                          "battery_used": start_b - arrival["battery"]})
            if length > aligned["distance"] * UNIT + EPS:
                fail(f"A5 t={c['second']}: way back {length:.1f} m > distance {aligned['distance']} at its start")
            if start_b - arrival["battery"] > start_d:
                fail(f"rule 3 t={c['second']}: battery dropped by {start_b - arrival['battery']} > distance {start_d}")
        elif interrupted:
            entry["interrupted_by"] = interrupted
        else:
            entry["arrived"] = None
            fail(f"A8 t={c['second']}: the way back did not reach the base within the log")
        returns.append(entry)

    # A4: after STOP the rover stands, and stays standing
    stopped = False
    for c in cycles:
        if c["actuator_command"] == "STOP" and c["safety_state"] == "EMERGENCY_STOP":
            if c["physics"]["standing"]:
                stopped = True
            elif stopped and c["physics"]["speed"] > 0.3:
                fail(f"A4 t={c['second']}: drives again after the emergency stop")

    last = cycles[-1]
    measures.update({
        "end": f"{last['mission_state']} / {last['safety_state']}, battery {last['battery']}, distance {last['distance']}",
        "travelled": round(last["physics"]["travelled"], 1),
        "max_per_second": round(max_step, 2),
        "max_speed": round(max((c["physics"]["maxSpeed"] for c in cycles), default=0), 2),
        "overruns": overruns,
        "returns": returns,
        "real_per_cycle": [round(min(real), 3), round(max(real), 3)] if real else None,
    })
    return {**measures, "failures": failures, "passed": not failures}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("files", nargs="*", type=Path)
    parser.add_argument("--json", type=Path, help="write the results to this file")
    args = parser.parse_args()

    files = args.files or sorted((Path(__file__).resolve().parent.parent / "logs" / "missions").glob("*.jsonl"))
    results = [check(path) for path in files]

    for r in results:
        status = "passed" if r["passed"] else "FAILED"
        print(f"{r['session']}  {r['label'] or '-':16} {status:6}  {r['cycles']:3} s  {r.get('end', '')}")
        for o in r.get("overruns", []):
            print(f"    overrun   t={o['second']:3}  MANUAL -> {o['command']:6} at {o['speed']:.1f} m/s: {o['metres']:5.1f} m (<= {r['unit']:.0f})")
        for w in r.get("returns", []):
            if "metres" in w:
                print(f"    way back  t={w['second']:3}  {w['metres']:6.1f} m of {w['allowed']:.0f} allowed (distance {w['distance_at_start']}), "
                      f"battery used {w['battery_used']}, arrived t={w['arrived']}")
            else:
                print(f"    way back  t={w['second']:3}  interrupted by {w.get('interrupted_by')}")
        for text in r["failures"]:
            print(f"    ! {text}")

    if args.json:
        args.json.write_text(json.dumps(results, indent=1) + "\n")
    passed = sum(r["passed"] for r in results)
    print(f"{passed} of {len(results)} runs passed")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
