# Environmental Assumptions and Parameters — V1

Assumptions about the **environment**; controller requirements are in [requirements.md](requirements.md). All values
are integers, and nothing in V1 is probabilistic.

| Parameter | Value | Unit | Rationale and constraints |
|---|---|---|---|
| `BASE_POS` / `TARGET_POS` | 0 / 5 | cell | `BASE_POS < TARGET_POS`; smallest track with distinct fault points (cells 1, 3, 4). |
| step | 1 | cell / tick | One cell per movement step (AS-04). |
| `B_MAX` | 20 | BU | Twice one round trip (10 BU). `B_LOW < B_MAX`. |
| `B_INIT` | 20 (nominal) | BU | Set per scenario (AS-06); effect on the turn: *Battery reserve*. |
| `B_LOW` | 6 | BU | `B_LOW ≥ TARGET_POS − BASE_POS + 1` (worst-case return plus a 1 BU margin). "Low battery" means `battery ≤ B_LOW`. |
| consumption | 1 | BU / movement step | AS-05. |
| `HB_PERIOD` | 1 | tick | Nominal heartbeat period (AS-08). |
| `WD_TIMEOUT` | 3 | tick | Tolerates one omitted heartbeat (gap 2), detects two in a row (gap 3). `HB_PERIOD < WD_TIMEOUT − 1`, so nominal timing never times out and SCN-E1 differs from it. |
| `SIM_HORIZON` | 20 | tick | Last simulated tick: a simulation runs ticks `0 … SIM_HORIZON` inclusive (21 cycles), covering every scenario event and the latch. |

| ID | Assumption |
|---|---|
| AS-01 | **Discrete simulated time.** Tick `k` is the interval `[k, k+1)`, nominally 1 s of *simulation* time, independent of computer speed; resolution one tick. A simulation ends after tick `SIM_HORIZON`; in verification a run is unbounded. |
| AS-02 | Straight 1-D track of integer cells `BASE_POS..TARGET_POS`. No obstacles; the rover is a point. |
| AS-03 | The rover is at `BASE_POS` at power-on. |
| AS-04 | `FORWARD` moves +1 cell if `position < TARGET_POS ∧ battery > 0`, and `BACKWARD` moves −1 cell if `position > BASE_POS ∧ battery > 0`. Otherwise the rover does not move. A tick in which the applied command moves the rover is a *movement step*. No inertia, braking distance or slip. The environment is total; a correct V1 never reaches the end-stop or empty-battery branches. |
| AS-05 | The battery drops by 1 per movement step. No charging, self-discharge or other consumers. |
| AS-06 | `B_INIT ∈ 0..B_MAX` is set per scenario. |
| AS-07 | Position and battery sensors are exact, without latency and always available, even while heartbeats are missing. The SC does not use them, so safety does not rely on them. |
| AS-08 | The nominal heartbeat arrives at ticks `n · HB_PERIOD`, `n ≥ 1`, with zero latency and at most one per tick. There is none at tick 0. |
| AS-09 | The only fault is heartbeat omission, at a deterministic, scenario-defined set of ticks. No spurious heartbeats, value, actuator or random faults; no seed is needed. |
| AS-10 | The actuator executes `actuator_cmd` exactly for the whole tick and never fails. `STOP` halts immediately. |
| AS-11 | MC, SC and ARB compute in zero time and never fail. One cycle runs per tick, none is skipped (also after completion or an emergency stop), so time always progresses. |
| AS-12 | The base is passive: no charging, no communication. |

**Admissible Operating Conditions (AOC).** AS-01 to AS-12 always hold; AOC is required only by REQ-L-01. AOC
constrains the environment's inputs, independently of the controllers' behaviour:
- **AOC-1 (heartbeat liveness):** for every tick `t ≥ 0`, the environment emits a heartbeat in at least one of the ticks `t+1 … t+WD_TIMEOUT−1`. This bounds the interval from power-on to the first heartbeat and between consecutive heartbeats by `WD_TIMEOUT − 1` ticks and excludes indefinite absence. Every heartbeat is then accepted (EP-03).
- **AOC-2:** `B_LOW < B_INIT ≤ B_MAX`.

**Battery reserve.** If `B_INIT > B_LOW`, the battery never reaches 0, with or without faults, and under AOC the
rover reaches the base with at least 1 BU. The MC turns in the first cycle whose samples satisfy the guard
(REQ-F-02); one tick earlier the battery was above `B_LOW`, it drops by at most 1 per tick, and `position ≤ TARGET_POS`
(REQ-S-04), so at the turn `battery ≥ B_LOW ≥ (position − BASE_POS) + 1`. Each return step lowers both sides by 1,
and nothing else consumes energy (AS-05). Under AOC the turn position is `p_turn = min(TARGET_POS, B_INIT − B_LOW)`
and the arrival battery `B_INIT − 2 · p_turn`; `B_INIT` 7–10 turns on low battery, 11 meets both conditions at once,
≥ 12 turns at the target:

| `B_INIT` | 7 | 8 | 9 | 10 | 11 | 12 | 20 |
|---|---|---|---|---|---|---|---|
| `p_turn` | 1 | 2 | 3 | 4 | 5 | 5 | 5 |
| battery at arrival | 5 | 4 | 3 | 2 | **1** (minimum, SCN-B2) | 2 | 10 |

**Limits of validity.**
- No braking distance; a real rover would need a margin in REQ-T-01, since up to `WD_TIMEOUT` movement steps can follow the last accepted heartbeat (SEM-4).
- Nothing finer than one tick can be expressed, so the boundary scenarios use ±1 tick.
- The battery model is linear and covers driving only.

**Model-change demonstration.** The planned change is to `WD_TIMEOUT` (assignment p. 4). It affects REQ-T-01,
REQ-T-02, the bound of REQ-L-01 and SCN-C, D, E1–E3, F1 and G. The new value must keep `HB_PERIOD < WD_TIMEOUT − 1`.
