# Interfaces and Execution Semantics — V1

This document is the single authoritative definition of the execution semantics and event priorities.
Parameters are defined in [assumptions.md](assumptions.md).

| Signal | Source → destination | Type / range | Unit | Initial | Update |
|---|---|---|---|---|---|
| `position` | Env → MC | int `0..5` | cell | `BASE_POS` | sampled at the start of each tick; changes by ±1 only through a movement step |
| `battery` | Env → MC | int `0..20` | BU | `B_INIT` | sampled at the start of each tick; −1 per movement step, never increases |
| `heartbeat` | Env → SC | event (present / absent) | — | absent at tick 0 | nominal every `HB_PERIOD` ticks from tick `HB_PERIOD` on, minus the scenario's omissions |
| `mission_request` | MC → ARB | `Command` | — | `STOP` | every cycle, from the MC mode after its step |
| `move_permitted` | SC → ARB | Boolean | — | `false` | every cycle: `true` iff the SC mode after its step is `OPERATIONAL` |
| `actuator_cmd` | ARB → Env | `Command` | — | `STOP` | every cycle; held and applied for the whole tick `[k, k+1)` |
| `mc_mode`, `sc_mode`, `wd` | MC / SC → logger | `McMode`, `ScMode`, int | —, —, tick | `IDLE`, `INIT`, 0 | logged only; no component uses them as inputs |

**Types.**
- `Command` = `STOP` | `FORWARD` (+1 cell, towards the target) | `BACKWARD` (−1 cell, towards the base). Requests and commands share this type, so ARB can only pass a request through or replace it with `STOP`.
- `McMode` = `IDLE` | `EXPLORING` | `RETURNING` | `COMPLETED`.
- `ScMode` = `INIT` | `OPERATIONAL` | `EMERGENCY_STOP`.

**Signal kinds.**
- Persistent values are sampled or recomputed once per cycle and held for the rest of the tick.
- An event exists only in the cycle of its own tick. It carries no data, is not stored or queued, and occurs at most once per tick.
- Configuration (`B_INIT`, the heartbeat schedule, `SIM_HORIZON`) is fixed before a run.

**Watchdog.** `wd ∈ 0..WD_TIMEOUT` counts the ticks since the last accepted heartbeat, or since power-on if
none was accepted. It is set to 0 at power-on and on every accepted heartbeat. It is incremented in step 5 of
each cycle, except in `EMERGENCY_STOP`, where it stays frozen.

**Control cycle.** For every tick `k = 0, 1, 2, …` exactly one cycle runs, in logical zero time:
1. **Sample** `position(k)`, `battery(k)` and `heartbeat(k)`.
2. **Step** the MC and the SC.
3. **Arbitrate** `actuator_cmd(k)`.
4. **Apply:** the environment executes the command during `[k, k+1)`, which gives `position(k+1)` and `battery(k+1)`.
5. **Advance** `wd` and move to tick `k+1`.

**Observable state.** The observable state of tick `k` is the tuple logged after step 3: `k`, heartbeat,
`position(k)`, `battery(k)`, `mc_mode`, `sc_mode`, `wd` (its value at the start of the SC step),
`mission_request`, `move_permitted` and `actuator_cmd`. All requirements and acceptance criteria refer to
observable states.

**SEM-3:** A Stage 02 model may need intermediate states inside a cycle. These are modelling artefacts and
must not hide violations:
- the environment applies a command only in step 4;
- tick-level properties are evaluated at an explicit "cycle complete" marker, and every tick must reach it (checked for reachability and absence of time-lock);
- any property restricted to completed cycles must say so and give a reason.

**Event priorities.**

| ID | Situation | Rule |
|---|---|---|
| EP-01 | Order of the MC and SC steps | Irrelevant: the two read disjoint inputs and never each other's output. |
| EP-02 | Request vs. safety | Safety wins: `move_permitted = false ⇒ actuator_cmd = STOP`, otherwise `actuator_cmd = mission_request`. |
| EP-03 | SC guard order | (a) In `EMERGENCY_STOP`: no change. (b) If `wd ≥ WD_TIMEOUT`: enter `EMERGENCY_STOP` and ignore any heartbeat, so **the timeout wins** at the boundary. (c) If a heartbeat is present: accept it, enter or stay in `OPERATIONAL`, `wd := 0`. (d) Otherwise: no change. A heartbeat is therefore accepted only if its gap to the previous accepted heartbeat (or to power-on) is `< WD_TIMEOUT`. |
| EP-04 | Heartbeat after an emergency stop | Ignored. `EMERGENCY_STOP` has no outgoing transition. |
| EP-05 | Low battery and target in the same tick | One switch to `RETURNING`. The low-battery guard is checked first. |
| EP-06, EP-07 | Timeout in the same tick as the low-battery turn or as arrival at the base | Both controllers change mode (MC → `RETURNING` or `COMPLETED`, SC → `EMERGENCY_STOP`). ARB outputs `STOP`, and both outcomes are reported. |
| EP-08 | Logical vs. physical stop | In the tick in which permission is revoked, `actuator_cmd = STOP` and no movement step occurs. Braking is not modelled. |
| EP-09 | Step semantics | At most one mode change per controller per cycle. Guards are evaluated on the tick-`k` samples in the documented order. The output follows the mode after the step. |
| EP-10 | Unhandled inputs | Ignored, not deferred: a heartbeat in `EMERGENCY_STOP`; position or battery in `COMPLETED`; battery in `RETURNING`. |
| EP-11 | Start, fault, restart | Start: the initial values above apply and the first cycle is tick 0. Fault: the only fault handled is a missing heartbeat. Restart: none within a run; only a new run clears `EMERGENCY_STOP`. |

**Clarifications.**
- **SEM-1:** Requesting movement is not moving. The MC may request movement at any time, including before the first accepted heartbeat and during `EMERGENCY_STOP`. Safety requirements constrain only `actuator_cmd` and `position`.
- **SEM-2:** `COMPLETED` (objective achieved) and `EMERGENCY_STOP` (fault latched) are independent observations and can hold together.
- **SEM-4:** Let `t_hb` be the tick of the last accepted heartbeat. That heartbeat is accepted before arbitration, so ticks `t_hb … t_hb + WD_TIMEOUT − 1` may still be movement steps. From tick `t_hb + WD_TIMEOUT` on, none is (SCN-C: `t_hb = 7`, movement in ticks 7–9, stopped from tick 10).
