# Interfaces and Execution Semantics — V1

Authoritative definition of the execution semantics and event priorities. Parameters: [assumptions.md](assumptions.md);
mode guards and outputs: [requirements.md](requirements.md).

| Signal | Source → destination | Type / range | Unit | Power-on value | Update |
|---|---|---|---|---|---|
| `position` | Env → MC | int `0..5` | cell | `BASE_POS` | sampled in step 1; changes only by a movement step (AS-04) |
| `battery` | Env → MC | int `0..20` | BU | `B_INIT` | sampled in step 1; changes only by a movement step (AS-05) |
| `heartbeat` | Env → SC | event (present / absent) | — | absent at tick 0 | nominal schedule (AS-08) minus the scenario's omissions (AS-09) |
| `mission_request` | MC → ARB | `Command` | — | `STOP` | every cycle, from the MC mode after its step (REQ-F-01, F-02, F-04) |
| `move_permitted` | SC → ARB | Boolean | — | `false` | every cycle, from the SC mode after its step (REQ-S-02) |
| `actuator_cmd` | ARB → Env | `Command` | — | `STOP` | every cycle (REQ-S-01); held and applied for the whole tick `[k, k+1)` |
| `mc_mode`, `sc_mode`, `wd` | MC / SC → logger | `McMode`, `ScMode`, int | —, —, tick | `IDLE`, `INIT`, 0 | logged only; no component uses them as inputs |

**Types.**
- `Command` = `STOP` | `FORWARD` (+1 cell, towards the target) | `BACKWARD` (−1 cell, towards the base); shared by requests and commands.
- `McMode` = `IDLE` | `EXPLORING` | `RETURNING` | `COMPLETED`.
- `ScMode` = `INIT` | `OPERATIONAL` | `EMERGENCY_STOP`.

**Signal kinds.**
- Persistent values are sampled or recomputed once per cycle and held for the rest of the tick.
- An event exists only in the cycle of its tick; it carries no data, is not stored or queued, and occurs at most once per tick.
- Configuration (`B_INIT`, the heartbeat schedule, `SIM_HORIZON`) is fixed before a run.

**Watchdog.** `wd ∈ 0..WD_TIMEOUT` counts the ticks since the last accepted heartbeat, or since power-on. It is
set to 0 at power-on and on every accepted heartbeat and incremented in step 5, except in `EMERGENCY_STOP` (frozen).

**Control cycle.** For every tick `k = 0, 1, 2, …` exactly one cycle runs, in logical zero time:
1. **Sample** `position(k)`, `battery(k)` and `heartbeat(k)`.
2. **Step** the MC and the SC.
3. **Arbitrate** `actuator_cmd(k)`.
4. **Apply:** the environment executes the command during `[k, k+1)`, which gives `position(k+1)` and `battery(k+1)`.
5. **Advance** `wd` and move to tick `k+1`.

**Power-on vs. observable state.** The *power-on state* (column above) holds before the cycle of tick 0 and is
checked by initialization assertions. The *observable state* of tick `k` is logged after step 3: `k`, heartbeat,
`position(k)`, `battery(k)`, `mc_mode`, `sc_mode`, `wd` (value at the start of the SC step), `mission_request`,
`move_permitted`, `actuator_cmd`; all other acceptance criteria refer to it. The two differ already at tick 0
(e.g. MC `EXPLORING`). A cycle *starts in* the mode logged in the previous tick, or the power-on mode for tick 0.

**SEM-3:** Intermediate states inside a cycle in a Stage 02 model are modelling artefacts and must not hide violations:
- the environment applies a command only in step 4;
- tick-level properties are evaluated at an explicit marker for the observable state (after step 3), which every tick must reach (checked for reachability and absence of time-lock);
- any property restricted to completed cycles must say so and give a reason.

**Event priorities.**

| ID | Situation | Rule |
|---|---|---|
| EP-01 | Order of the MC and SC steps | Irrelevant: the two read disjoint inputs and never each other's output. |
| EP-02 | Request vs. safety | Safety wins (REQ-S-01). |
| EP-03 | SC guard order (REQ-T-01, REQ-T-02) | (a) In `EMERGENCY_STOP`: no change. (b) If `wd ≥ WD_TIMEOUT`: enter `EMERGENCY_STOP` and ignore any heartbeat, so **the timeout wins** at the boundary. (c) If a heartbeat is present: accept it, enter or stay in `OPERATIONAL`, `wd := 0`. (d) Otherwise: no change. |
| EP-04 | Heartbeat after an emergency stop | Ignored; `EMERGENCY_STOP` has no outgoing transition (REQ-S-03). |
| EP-05 | Low battery and target in the same tick | No priority is needed: the turn guard is one disjunction (REQ-F-02), so exactly one switch to `RETURNING` occurs. |
| EP-06, EP-07 | Timeout in the same tick as the low-battery turn or arrival at the base | Both controllers change mode (MC → `RETURNING` or `COMPLETED`, SC → `EMERGENCY_STOP`); ARB outputs `STOP`; both outcomes are reported (REQ-S-01, SEM-2). |
| EP-08 | Logical vs. physical stop | In the tick in which permission is revoked, `actuator_cmd = STOP` and no movement step occurs (REQ-T-01; no braking, AS-04). |
| EP-09 | Step semantics | At most one mode change per controller per cycle. Guards are evaluated on the tick-`k` samples. The output follows the mode after the step. |
| EP-10 | Unhandled inputs | Ignored, not deferred: a heartbeat in `EMERGENCY_STOP`; position or battery in `COMPLETED`; battery in `RETURNING`. |
| EP-11 | Start, fault, restart | Start: the power-on state, first cycle at tick 0 (REQ-F-01, REQ-S-02). Fault: the only fault handled is a missing heartbeat (REQ-T-01). Restart: none within a run; only a new run clears `EMERGENCY_STOP` (REQ-S-03). |

**Clarifications.**
- **SEM-1:** Requesting movement is not moving. The MC may request movement at any time, including before the first accepted heartbeat and in `EMERGENCY_STOP`; safety requirements constrain only `actuator_cmd` and `position`.
- **SEM-2:** `COMPLETED` (objective achieved) and `EMERGENCY_STOP` (fault latched) are independent observations and can hold together.
- **SEM-4:** The last accepted heartbeat (tick `t_hb`) is accepted before arbitration, so ticks `t_hb … t_hb + WD_TIMEOUT − 1` may still be movement steps; from tick `t_hb + WD_TIMEOUT` on, none is (SCN-C).
