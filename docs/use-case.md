# Use Case — Autonomous Lunar Rover (V1)

**Problem and benefit.** A lunar rover must explore without a human in the loop and must never drive on
sensor data that may be stale. V1 drives autonomously from its base to an exploration target on a straight
track and back. It returns early when the battery gets low, and it stops, and stays stopped, when the
sensor subsystem stops sending heartbeats.

**Actors.** Simulation environment (drive, position and battery sensors, battery, heartbeat source, fault
injection) · scenario operator (sets parameters and the fault schedule before a run; no interaction during a
run) · base (passive location, no charging). System under development: Mission Controller (MC), Safety
Controller (SC), Command Arbitration (ARB).

**Precondition.** Power-on at tick 0: rover at `BASE_POS`, `battery = B_INIT`, MC `IDLE`, SC `INIT`, command `STOP`.

**Typical flow (SCN-A).**
1. Power-on: `battery > B_LOW`, so the MC enters `EXPLORING` and requests `FORWARD`. The command stays `STOP` because no heartbeat has been accepted yet.
2. First heartbeat accepted (tick 1): the SC permits movement, and the rover advances one cell per tick.
3. Target reached: the MC enters `RETURNING` and requests `BACKWARD`.
4. Base reached: the MC enters `COMPLETED` and requests `STOP` for the rest of the run.

**Alternative flows.** Low battery while exploring → immediate return (SCN-B1, B2) · heartbeat gap `≥ WD_TIMEOUT`
→ latched emergency stop wherever the rover is (SCN-C, D, E2, E3, F1, G) · one late heartbeat within the
timeout → no effect (SCN-E1) · `B_INIT ≤ B_LOW` → mission not started (SCN-F2).

**Outcome.** Every run reports two independent observations: *objective achieved* (`mc_mode = COMPLETED`, rover
at the base) and *fault latched* (`sc_mode = EMERGENCY_STOP`). Both can hold at once (SCN-G). The final command
is always `STOP`, and there is no recovery within a run.
