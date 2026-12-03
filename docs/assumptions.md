# Environmental Assumptions and Parameters — V1

These are assumptions about the **environment**. The requirements on the controllers are in
[requirements.md](requirements.md). All values are integers, and nothing in V1 is probabilistic.

| Parameter | Value | Unit | Rationale and constraints |
|---|---|---|---|
| `BASE_POS` / `TARGET_POS` | 0 / 5 | cell | `BASE_POS < TARGET_POS`. This is the smallest track with distinct fault points (cells 1, 3, 4). |
| step | 1 | cell / tick | Distance travelled equals the number of movement steps. |
| `B_MAX` | 20 | BU | Twice one round trip (10 BU). `B_LOW < B_MAX`. |
| `B_INIT` | 20 (nominal) | BU | `0..B_MAX`, varied per scenario. The mission starts iff `B_INIT > B_LOW`. With `B_INIT ≥ TARGET_POS − BASE_POS + B_LOW + 1 = 12` there is no low-battery return; 7–10 turn early; 11 hits low battery and target in the same tick (EP-05). |
| `B_LOW` | 6 | BU | `B_LOW ≥ TARGET_POS − BASE_POS + 1` (worst-case return plus a 1 BU margin). "Low battery" means `battery ≤ B_LOW`. |
| consumption | 1 | BU / movement step | Nothing is consumed while stopped. |
| `HB_PERIOD` | 1 | tick | `HB_PERIOD < WD_TIMEOUT`; otherwise false alarms occur and FFC-1 is impossible. |
| `WD_TIMEOUT` | 3 | tick | Tolerates one omitted heartbeat (gap 2) and detects two in a row (gap 3). `WD_TIMEOUT − 1 > HB_PERIOD`, so SCN-E1 differs from nominal timing. |
| `SIM_HORIZON` | 20 | tick | Covers every scenario event plus time to observe the latch. |

| ID | Assumption |
|---|---|
| AS-01 | **Discrete simulated time.** Tick `k` is the interval `[k, k+1)`, nominally 1 s of *simulation* time, independent of computer speed. The resolution is one tick. A simulation ends at `SIM_HORIZON`; in verification a run is unbounded. |
| AS-02 | Straight 1-D track of integer cells `BASE_POS..TARGET_POS`. No obstacles; the rover is a point. |
| AS-03 | The rover is at `BASE_POS` at power-on. |
| AS-04 | `FORWARD` moves +1 cell if `position < TARGET_POS ∧ battery > 0`, and `BACKWARD` moves −1 cell if `position > BASE_POS ∧ battery > 0`. In every other case the rover does not move. A tick in which the applied command moves the rover is a *movement step*. No inertia, braking distance or slip. The environment is total; a correct V1 never reaches the end-stop or empty-battery branches. |
| AS-05 | The battery drops by 1 per movement step. No charging, self-discharge or other consumers. |
| AS-06 | `B_INIT ∈ 0..B_MAX` is set per scenario. |
| AS-07 | Position and battery sensors are exact, have no latency and are always available, even while heartbeats are missing. The SC does not use them. |
| AS-08 | The nominal heartbeat arrives at ticks `n · HB_PERIOD`, `n ≥ 1`, with zero latency and at most one per tick. There is none at tick 0. |
| AS-09 | The only fault is heartbeat omission, at a deterministic, scenario-defined set of ticks. No spurious heartbeats, no value, actuator or random faults, so no seed is needed. |
| AS-10 | The actuator executes `actuator_cmd` exactly for the whole tick and never fails. `STOP` halts immediately. |
| AS-11 | MC, SC and ARB compute in zero time and never fail. One cycle runs per tick and none is skipped, including after completion or an emergency stop, so time always progresses. |
| AS-12 | The base is passive: no charging, no communication. |

**Fault-free operating conditions (FFC).** The progress requirement REQ-L-01 holds only under FFC. All other
requirements are unconditional.
- **FFC-1:** every heartbeat gap, including the one from power-on to the first heartbeat, is `< WD_TIMEOUT`.
- **FFC-2:** `B_LOW < B_INIT ≤ B_MAX`.
- **FFC-3:** AS-01 to AS-12 hold.

**Battery reserve.** If `B_INIT > B_LOW`, the battery never reaches 0, with or without faults. Under FFC the
rover arrives at the base with at least 1 BU. The argument:
1. The MC leaves `EXPLORING` in the first cycle with `battery ≤ B_LOW`, and the battery drops by at most 1 per tick. It also never drives past `TARGET_POS` (REQ-S-04).
2. At the turn, therefore, `battery − position ≥ 1`: on a low-battery turn `6 ≥ position + 1`, and on a target turn `battery ≥ 7 = position + 2`.
3. Each return step lowers battery and position together, so the difference stays at least 1.
4. Nothing is consumed in other modes or without permission.

Under FFC the turn position is `p_turn = min(TARGET_POS, B_INIT − B_LOW)`, and the battery at arrival is
`B_INIT − 2 · p_turn`:

| `B_INIT` | 7 | 8 | 9 | 10 | 11 | 12 | 20 |
|---|---|---|---|---|---|---|---|
| turn (reason / `p_turn`) | low / 1 | low / 2 | low / 3 | low / 4 | both / 5 | target / 5 | target / 5 |
| battery at arrival | 5 | 4 | 3 | 2 | **1** (minimum, SCN-B2) | 2 | 10 |

**Limits of validity.**
- There is no braking distance; a real rover would need a margin in REQ-T-01.
- Sensors stay exact while heartbeats are missing, but safety does not rely on them.
- Nothing finer than one tick can be expressed, so the boundary scenarios use ±1 tick.
- After the last accepted heartbeat, up to `WD_TIMEOUT` movement steps can still occur (SEM-4).
- The battery model is linear and covers driving only.

**Model-change demonstration.** The planned change is to `WD_TIMEOUT` (assignment p. 4). It affects REQ-T-01,
REQ-T-02 and SCN-C, D, E1–E3, F1 and G. The new value must still satisfy `HB_PERIOD < WD_TIMEOUT` and
`WD_TIMEOUT − 1 > HB_PERIOD`.
