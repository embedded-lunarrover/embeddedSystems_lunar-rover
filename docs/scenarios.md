# Validation Scenarios — V1

> **All scenarios are planned; none has been executed.** The oracles derive from [requirements.md](requirements.md)
> and [interfaces.md](interfaces.md). Results and verdicts are recorded in Stage 06.

**Common setup.**
- Nominal parameters ([assumptions.md](assumptions.md)) except `B_INIT`. A heartbeat arrives at every tick 1–20 except the omitted ticks, the only fault injection; no seed (AS-09).
- A run executes and logs ticks 0–`SIM_HORIZON` (= 20) inclusive; these inputs fix the full deterministic trace.
- **Initialization assertions** (power-on, before the cycle of tick 0): `p = 0`, `b = B_INIT`, MC `IDLE`, SC `INIT`, `wd = 0`, `move_permitted = false`, `mission_request = actuator_cmd = STOP`.
- **Post-step oracle** (observable state of each tick, interfaces.md): unless its row says otherwise (SCN-F1, F2), every run starts as SCN-A (`EXPLORING` at tick 0, `OPERATIONAL` from the first heartbeat at tick 1); key events list every further mode change, and no other may occur. After the last key event `actuator_cmd = STOP` in every tick. The final state is `mc_mode` / `sc_mode`, `p`, `b` at tick 20.
- **Pass** iff the initialization assertions hold, every key event occurs at exactly the stated tick, the tick-20 state matches, and every acceptance criterion in requirements.md holds in every tick. AOC-1 criteria apply to SCN-A, B1, B2, E1, F2 (AOC-1 holds within ticks 0–20); AOC criteria to SCN-A, B1, B2, E1.
- Stage 06 record per scenario: initial state, inputs and fault injection, parameters, expected behaviour (here), actual result (log), pass/fail, code and tool versions; evaluated by assertions.

| Scenario | Run | `B_INIT` | Omitted heartbeats | Key events (tick) | State at tick 20 |
|---|---|---|---|---|---|
| **A** Normal mission | SCN-A | 20 | — | 0: `EXPLORING`, `FORWARD` requested, `STOP` applied · 1: first heartbeat, `OPERATIONAL`, the rover moves · 6: `p = 5`, `RETURNING` · 11: `p = 0`, `COMPLETED` | `COMPLETED` / `OPERATIONAL`, 0, 10 |
| **B** Low battery | SCN-B1 | 9 | — | 4: `p = 3`, `b = 6`, `RETURNING` · 7: `COMPLETED` | `COMPLETED` / `OPERATIONAL`, 0, 3 |
| | SCN-B2 | 11 | — | 6: `p = 5` and `b = 6` together, exactly one switch to `RETURNING` (EP-05) · 11: `COMPLETED` with the minimum reserve | `COMPLETED` / `OPERATIONAL`, 0, 1 |
| **C** Heartbeat loss while returning, latched | SCN-C | 20 | 8–12 | as SCN-A until tick 7 (`t_hb = 7`) · 7–9: last movement steps (SEM-4) · 10: `EMERGENCY_STOP` at `p = 1`; the `BACKWARD` request is masked · 13–20: heartbeats resume and are ignored | `RETURNING` / `EMERGENCY_STOP`, 1, 11 |
| **D** Low battery and timeout in one tick | SCN-D | 9 | 2–20 | 1: `OPERATIONAL` (`t_hb = 1`) · 4: `p = 3`, `b = 6`, MC → `RETURNING` and SC → `EMERGENCY_STOP` in the same tick, ARB outputs `STOP` (EP-06) | `RETURNING` / `EMERGENCY_STOP`, 3, 6 |
| **E** Timeout boundary (last accepted heartbeat at tick 2, timeout instant tick 5) | SCN-E1 (before) | 20 | 3 | 4: heartbeat with gap 2 < 3 accepted (logged `wd = 2`; `wd = 1` at tick 5) · then as SCN-A | as SCN-A |
| | SCN-E2 (at) | 20 | 3, 4 | 5: heartbeat with gap 3 = 3; the timeout wins (EP-03): `EMERGENCY_STOP` at `p = 4`, heartbeat ignored | `EXPLORING` / `EMERGENCY_STOP`, 4, 16 |
| | SCN-E3 (after) | 20 | 3, 4, 5 | 5: `EMERGENCY_STOP` at `p = 4` · 6: heartbeat with gap 4 ignored (latched); outputs identical to SCN-E2 | `EXPLORING` / `EMERGENCY_STOP`, 4, 16 |
| **F** Start-up faults | SCN-F1 | 20 | 1–20 | 0–20: `FORWARD` requested, the rover never moves (SEM-1) · 3: `EMERGENCY_STOP` (watchdog from power-on, `t_hb = 0`) | `EXPLORING` / `EMERGENCY_STOP`, 0, 20 |
| | SCN-F2 | 6 (= `B_LOW`) | — | 0–20: `IDLE`, `STOP` requested · from 1: `OPERATIONAL`, permitted, but `STOP` applied | `IDLE` / `OPERATIONAL`, 0, 6 |
| **G** Completion and timeout in one tick | SCN-G | 20 | 9–20 | as SCN-A until tick 8 (`t_hb = 8`) · 11: `p = 0`, `COMPLETED` and `EMERGENCY_STOP` together (EP-07); both outcomes reported (SEM-2) | `COMPLETED` / `EMERGENCY_STOP`, 0, 10 |

**Expected boundary behaviour (SCN-E).** At a resolution of one tick, gaps 2, 3 and 4 are the nearest values
before, at and after the deadline `t_hb + WD_TIMEOUT` = 5. At the deadline the timeout wins (EP-03): a deliberate
fail-safe decision; accepting the heartbeat would be equally deterministic but less safe.

**Mandatory scenarios (p. 4).**

| Assignment scenario | Covered by |
|---|---|
| 1. Normal operation | SCN-A |
| 2. Fault 1 | SCN-C: heartbeat loss → latched stop |
| 3. Fault 2 / critical interaction, including restart if provided | SCN-D (also SCN-B1). V1 has no restart (EP-11); SCN-C shows that resumed heartbeats do not restart the rover. |
| 4. Timing boundary before, at and after | SCN-E1, SCN-E2, SCN-E3 |
| Additional boundary cases | SCN-B2, SCN-F1, SCN-F2, SCN-G |
