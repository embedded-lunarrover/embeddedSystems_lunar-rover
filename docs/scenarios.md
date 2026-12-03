# Validation Scenarios — V1

> **All scenarios are planned. None has been executed.** The expected outcomes are test oracles derived
> from the requirements and [interfaces.md](interfaces.md). Results and pass/fail verdicts are recorded in Stage 06.

**Common setup.**
- Parameters are nominal ([assumptions.md](assumptions.md)) except `B_INIT`.
- Initial state: `p = 0`, `b = B_INIT`, MC `IDLE`, SC `INIT`, `wd = 0`, `STOP`.
- A heartbeat arrives at every tick 1–20 except the omitted ticks. Omission is the only fault injection (AS-09). There is no randomness, so no seed.
- The run covers ticks 0–20, and every tick's observable state is logged.
- Because the semantics are deterministic, the full per-tick trace follows from these inputs.
- **Pass** iff every key event occurs at the stated tick, the state at tick 20 matches, and the safety invariants REQ-S-01, REQ-S-02, REQ-S-03 (once entered, `EMERGENCY_STOP` and `move_permitted = false` hold in every later tick) and REQ-S-04 hold in every tick.
- Each scenario record in Stage 06 contains the initial state, inputs and fault injection, parameters, expected behaviour (this document), actual result (the log), pass/fail, and the code and tool versions. Evaluation uses assertions.

`p` and `b` are sampled at the start of the tick. The final state is given as `mc_mode` / `sc_mode`, `p`, `b`;
after the last key event `actuator_cmd = STOP` in every tick.

| Scenario | Run | `B_INIT` | Omitted heartbeats | Key events (tick) | State at tick 20 |
|---|---|---|---|---|---|
| **A** Normal mission | SCN-A | 20 | — | 0: `EXPLORING`, `FORWARD` requested, `STOP` applied · 1: first heartbeat, `OPERATIONAL`, the rover moves · 6: `p = 5`, `RETURNING` · 11: `p = 0`, `COMPLETED` | `COMPLETED` / `OPERATIONAL`, 0, 10 |
| **B** Low battery | SCN-B1 | 9 | — | 4: `p = 3`, `b = 6`, `RETURNING` · 7: `COMPLETED` | `COMPLETED` / `OPERATIONAL`, 0, 3 |
| | SCN-B2 | 11 | — | 6: `p = 5` and `b = 6` together, exactly one switch to `RETURNING` (EP-05) · 11: `COMPLETED` with the minimum reserve | `COMPLETED` / `OPERATIONAL`, 0, 1 |
| **C** Sensor failure while returning, latched | SCN-C | 20 | 8–12 | as SCN-A until tick 7 (`t_hb = 7`) · 7–9: last movement steps (SEM-4) · 10: `EMERGENCY_STOP` at `p = 1`; the `BACKWARD` request is masked · 13–20: heartbeats resume and are ignored | `RETURNING` / `EMERGENCY_STOP`, 1, 11 |
| **D** Low battery and timeout in one tick | SCN-D | 9 | 2–20 | 1: `OPERATIONAL` (`t_hb = 1`) · 4: `p = 3`, `b = 6`, MC → `RETURNING` and SC → `EMERGENCY_STOP` in the same tick, ARB outputs `STOP` (EP-06) | `RETURNING` / `EMERGENCY_STOP`, 3, 6 |
| **E** Timeout boundary (last accepted heartbeat at tick 2, timeout instant tick 5) | SCN-E1 (before) | 20 | 3 | 4: heartbeat with gap 2 < 3 accepted (logged `wd = 2`; `wd = 1` at tick 5) · then as SCN-A | as SCN-A |
| | SCN-E2 (at) | 20 | 3, 4 | 5: heartbeat with gap 3 = 3; the timeout wins (EP-03): `EMERGENCY_STOP` at `p = 4`, heartbeat ignored | `EXPLORING` / `EMERGENCY_STOP`, 4, 16 |
| | SCN-E3 (after) | 20 | 3, 4, 5 | 5: `EMERGENCY_STOP` at `p = 4` · 6: heartbeat with gap 4 ignored (latched); outputs identical to SCN-E2 | `EXPLORING` / `EMERGENCY_STOP`, 4, 16 |
| **F** Start-up faults | SCN-F1 | 20 | 1–20 | 0–20: `FORWARD` requested, the rover never moves (SEM-1) · 3: `EMERGENCY_STOP` (watchdog from power-on, `t_hb = 0`) | `EXPLORING` / `EMERGENCY_STOP`, 0, 20 |
| | SCN-F2 | 6 (= `B_LOW`) | — | 0–20: `IDLE`, `STOP` requested · from 1: `OPERATIONAL`, permitted, but `STOP` applied | `IDLE` / `OPERATIONAL`, 0, 6 |
| **G** Completion and timeout in one tick | SCN-G | 20 | 9–20 | as SCN-A until tick 8 (`t_hb = 8`) · 11: `p = 0`, `COMPLETED` and `EMERGENCY_STOP` together (EP-07); both outcomes reported (SEM-2) | `COMPLETED` / `EMERGENCY_STOP`, 0, 10 |

**Why the timeout wins at the boundary (E2).** This is a deliberate fail-safe design decision: a heartbeat at
the deadline already counts as late. Accepting it would be equally deterministic but less safe. In timed
automata the decision is expressed by the heartbeat guard `wd < WD_TIMEOUT` (EP-03).
With a resolution of one tick, gaps 2, 3 and 4 are the nearest values before, at and after the boundary.

**Mandatory scenarios (p. 4).**

| Assignment scenario | Covered by |
|---|---|
| 1. Normal operation | SCN-A |
| 2. Fault 1 | SCN-C: heartbeat loss → latched stop |
| 3. Fault 2 / critical interaction, including restart if provided | SCN-D (also SCN-B1). V1 has no restart (EP-11); SCN-C shows that resumed heartbeats do not restart the rover. |
| 4. Timing boundary before, at and after | SCN-E1, SCN-E2, SCN-E3 |
| Additional boundary cases | SCN-B2, SCN-F1, SCN-F2, SCN-G |
