# Use Case — Autonomous Lunar Rover (V1)

**Problem and benefit.** A lunar rover must explore without a human in the loop and must not move while its
sensor subsystem is not known to be alive. V1 drives autonomously from its base to an exploration target on a
straight track and back, returning early on low battery. It may move only after the first heartbeat of the sensor
subsystem has been accepted, and stops for good once heartbeats fail to arrive within the watchdog timeout. The
heartbeat attests liveness only; sensor values are not validated.

**Actors.** Simulation environment (drive, position and battery sensors, battery, heartbeat source, fault
injection) · scenario operator (sets parameters and the fault schedule before a run; no interaction during a
run) · base (passive location, no charging). System under development: Mission Controller (MC), Safety
Controller (SC), Command Arbitration (ARB).

**Precondition.** Power-on at tick 0 in the initial state of [interfaces.md](interfaces.md): rover at the base, MC `IDLE`, SC `INIT`, command `STOP`.

**Typical flow (SCN-A).**
1. Power-on: the battery is above `B_LOW`, so the MC starts exploring and requests `FORWARD`. The command stays `STOP` because no heartbeat has been accepted yet.
2. First heartbeat accepted: the SC permits movement, and the rover advances one cell per tick.
3. Target reached: the MC starts returning and requests `BACKWARD`.
4. Base reached: the MC completes and requests `STOP` for the rest of the run.

**Alternative flows.** Low battery while exploring → early return (SCN-B1, B2) · heartbeat timeout → latched
emergency stop wherever the rover is (SCN-C, D, E2, E3, F1, G) · one late heartbeat within the timeout → no
effect (SCN-E1) · battery not above `B_LOW` at power-on → mission not started (SCN-F2).

**Outcome.** Every run reports *objective achieved* (MC `COMPLETED`, rover at the base) and *fault latched* (SC
`EMERGENCY_STOP`) independently; both can hold (SEM-2). The final command is always `STOP`; there is no recovery
within a run.
