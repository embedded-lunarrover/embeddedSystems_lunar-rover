# Requirements — V1

Normative source: `reference/assignment.pdf` (cited as "p. N"). Parameters and AOC: [assumptions.md](assumptions.md).
Semantics, EP and SEM rules: [interfaces.md](interfaces.md). Numerical oracles: [scenarios.md](scenarios.md).

**Conventions.**
- "Shall" is normative; time is in ticks. `t_hb` is the tick of the last accepted heartbeat, or 0 if none.
- All requirements hold for every heartbeat schedule and every `B_INIT ∈ 0..B_MAX`, except REQ-L-01 (AOC only).
- Transitions refer to the mode a cycle *starts in* and the values sampled in that tick; outputs follow the mode after the step (EP-09).
- Acceptance criteria are predicates on observable tick states, or initialization assertions ("Init"), and fail if violated in any tick. Safety criteria constrain only `actuator_cmd` and `position` (SEM-1).
- Scenarios column: scenarios whose oracle exercises the requirement; every scenario is checked against all applicable criteria.
- Methods (planned; nothing executed): **F** = UPPAAL check of an invariant (`A[]`), leads-to or observer property; it covers every run of the verification model under its assumptions, not the generated code. **S** = closed-loop simulation of the generated code against the scenario oracles; it covers only those 11 runs. **I** = inspection of documents or model structure. Reachability (`E<>`) queries are plausibility checks, never evidence of required behaviour.
- IDs REQ-F-03 and REQ-L-02 were merged into REQ-F-02 and REQ-L-01 and are not reused.

| ID | Requirement | Acceptance criteria | Method (planned property) | Scenarios |
|---|---|---|---|---|
| **REQ-F-01** Mission start (functional) | The MC shall be `IDLE` at power-on. In a cycle starting in `IDLE` it shall enter `EXPLORING` if `battery > B_LOW` is sampled, and otherwise stay `IDLE`. It shall request `STOP` in `IDLE` and `FORWARD` in `EXPLORING`. | Init: `IDLE`. Every tick starting in `IDLE` logs `EXPLORING` / `FORWARD` iff the sampled `battery > B_LOW`, else `IDLE` / `STOP`. | F (`¬IDLE ⇒ B_INIT > B_LOW`), S | A, F2 |
| **REQ-F-02** Exploration and turn (functional) | In a cycle starting in `EXPLORING` the MC shall enter `RETURNING` if `battery ≤ B_LOW ∨ position ≥ TARGET_POS` is sampled, and otherwise stay `EXPLORING`. It shall request `BACKWARD` in `RETURNING`. | Every tick starting in `EXPLORING` logs `RETURNING` / `BACKWARD` iff the guard holds on the samples, else `EXPLORING` / `FORWARD`; both disjuncts give one switch (EP-05). Every `RETURNING` tick: `battery ≥ position + 1`. | F (`EXPLORING ⇒ position < TARGET_POS ∧ battery > B_LOW`; `RETURNING ⇒ battery ≥ position + 1`), I (sole successor), S | A, B1, B2, D, E1 |
| **REQ-F-04** Completion at base (functional) | In a cycle starting in `RETURNING` the MC shall enter `COMPLETED` if `position ≤ BASE_POS` is sampled, and otherwise stay `RETURNING`. It shall never leave `COMPLETED` and shall request `STOP` in it. | Every tick starting in `RETURNING` logs `COMPLETED` / `STOP` iff the sampled `position ≤ BASE_POS`, else `RETURNING` / `BACKWARD`. Every later tick: `COMPLETED`, `STOP`, `position = BASE_POS`. | F (`RETURNING ⇒ position > BASE_POS`; `COMPLETED ⇒ position = BASE_POS`), I (no outgoing transition), S | A, B1, B2, E1, G |
| **REQ-S-01** Safety priority in arbitration (safety, interaction) | In every cycle `actuator_cmd` shall be `STOP` if `move_permitted = false`, whatever `mission_request` is, and shall equal `mission_request` otherwise. | Init: `actuator_cmd = STOP`. The rule holds on the logged values of every tick. | F (**safety property 1**: invariant), I (complete over 2 × 3 inputs), S | all |
| **REQ-S-02** Heartbeat-gated movement permission (safety) | The SC shall output `move_permitted = true` iff its mode after the step is `OPERATIONAL`. It shall be `INIT` at power-on and enter `OPERATIONAL` only by accepting a heartbeat (REQ-T-02). Movement is thus prohibited before the first accepted heartbeat and from watchdog expiry on (REQ-T-01, REQ-S-03); sensor values are not validated (AS-07). | Init: `INIT`, `move_permitted = false`. Every tick: `move_permitted ⇔ sc_mode = OPERATIONAL`. No movement step before the first accepted heartbeat or in an `EMERGENCY_STOP` tick. | F (`move_permitted ⇔ OPERATIONAL`; `INIT ⇒ position = BASE_POS`), S | all |
| **REQ-S-03** Latched emergency stop (safety) | Once in `EMERGENCY_STOP`, the SC shall stay there for the rest of the run, whatever heartbeats arrive (EP-04). | From the first `EMERGENCY_STOP` tick, every tick, with or without heartbeat: `EMERGENCY_STOP`, `STOP`, `position` unchanged. | I (no outgoing transition), S | C, D, E2, E3, F1, G |
| **REQ-S-04** Operating range (safety) | The system shall never output `actuator_cmd = FORWARD` in a cycle with `position ≥ TARGET_POS`, nor `BACKWARD` with `position ≤ BASE_POS`. Stated on the command, it cannot be met trivially by the end stops (AS-04). | Every tick: the rule holds on the logged values, and `BASE_POS ≤ position ≤ TARGET_POS`. | F (**safety property 2**: invariant), S | all |
| **REQ-T-01** Watchdog timeout reaction (timing) | If no heartbeat is accepted after `t_hb`, the SC shall enter `EMERGENCY_STOP` in the cycle of tick `t_hb + WD_TIMEOUT`, with `actuator_cmd = STOP` from then on. Trigger: last accepted heartbeat or power-on. Target: `move_permitted = false`, `actuator_cmd = STOP`. Deadline: exactly `WD_TIMEOUT` = 3 ticks; reaction 0 ticks after expiry. Earlier ticks may be movement steps (SEM-4). | `EMERGENCY_STOP` is first logged exactly in tick `t_hb + WD_TIMEOUT`, not one tick earlier or later; no movement step from that tick on. | F (**time-bounded property**: observer automaton flags `EMERGENCY_STOP` before tick `t_hb + WD_TIMEOUT` or its absence at it), S | C, D, E2, E3, F1, G |
| **REQ-T-02** Heartbeat acceptance window, no false stop (timing) | In a cycle not starting in `EMERGENCY_STOP`, the SC shall accept a heartbeat at tick `t` (enter or stay in `OPERATIONAL`, `wd := 0`) iff `t − t_hb < WD_TIMEOUT`; otherwise the timeout wins (EP-03). Under AOC-1 it shall never enter `EMERGENCY_STOP`. | Every heartbeat tick not starting in `EMERGENCY_STOP`: accepted (`OPERATIONAL`, logged `wd = 1` next tick) iff logged `wd < WD_TIMEOUT`, else `EMERGENCY_STOP`. Under AOC-1: no `EMERGENCY_STOP` tick. | F (`A[] ¬EMERGENCY_STOP` with AOC-1-restricted environment), I (EP-03 boundary), S | A, B1, B2, E1, E2, F2 |
| **REQ-L-01** Mission progress (progress, AOC) | Under AOC: (a) after power-on the MC shall eventually enter `RETURNING`; (b) whenever in `RETURNING`, it shall eventually enter `COMPLETED` with `position = BASE_POS`. Neither is vacuous: (a) needs a start and a `FORWARD` movement step, (b) real `BACKWARD` steps. | Every AOC run: (a) `RETURNING` by tick `(WD_TIMEOUT − 1) + (TARGET_POS − BASE_POS)` = 7; (b) `COMPLETED` with `position = BASE_POS` at most `TARGET_POS − BASE_POS` = 5 ticks after entering `RETURNING`. | F (**progress property**: (b) leads-to, (a) liveness, AOC-restricted environment), S | A, B1, B2, E1 |

**Planned verification set (Stage 03; no query written yet).** Mandatory (p. 3): the properties in bold, plus
- **deadlock freedom** of the composed system including the environment; the end modes `IDLE`, `COMPLETED`, `EMERGENCY_STOP` are not deadlocks because ticks keep advancing (AS-11);
- **plausibility checks** (reachability): both turn conditions, `EMERGENCY_STOP`, `COMPLETED`, heartbeat omission, the not-started run, and the premise of every F property;
- **a counterexample from a faulty variant**, e.g. ARB without the safety guard, or heartbeat guard `≤` instead of `<`.

The other F entries are additional invariants. Model, query and code traceability columns follow in Stages 02–04
and are completed in Stage 07.

**Assignment compliance** (stages: 02 modelling, 03 verification, 04 code generation, 05 simulation, 06 validation, 07 integration and documentation).

| Assignment | Mandatory content | Where | Stage |
|---|---|---|---|
| p. 1 | Use case → simulation chain, models determine the code; ≥ 2 interacting components; ≥ 1 timing constraint; normal flow + ≥ 2 fault or boundary cases; simulated sensors and actuators with feedback | CLAUDE.md rules 3, 5, 6; MC + SC via ARB (REQ-S-01); REQ-T-01, REQ-T-02; SCN-A, C, D, E; interfaces.md, AS-04, AS-05 | 01 done → 07 |
| p. 1 (learning goals) | What verification shows about the model, and simulation about the code | Methods F and S above | 07 |
| p. 2 §1 | Problem, benefit, boundary, typical flow; ≥ 6 testable requirements with IDs (function, safety, progress, timing), each with an observable acceptance criterion; ≥ 2 fault or boundary cases; separate environment assumptions | use-case.md, system-boundary.md; table above (10 requirements); scenarios.md; assumptions.md | 01 done |
| p. 2 §2 | Overview and interfaces (events, data, units, ranges); execution semantics (simultaneity, timeouts, priorities, unhandled events, start, fault, restart) | architecture.md, interfaces.md | 01 done, 02 |
| p. 2 §2 | Statecharts or equivalent; verification model with environment and faults; model mapping; early code-export check | architecture.md modes; AS-xx; SEM-3 | 02 |
| p. 3 §3 | ≥ 5 properties (2 safety, progress, time-bounded, deadlock freedom) with requirement ID, query, assumptions, result, tool and model versions; aborted run is no proof; plausibility checks; counterexample with cause, fix, re-check | Planned set above; CLAUDE.md rule 8 | 03 |
| p. 3 §4 | Generated control logic; hand-written code separate, generated files unedited; settings; model time, timers, event order, concurrency in code | `generator/` → `generated/`; CLAUDE.md rule 6; interfaces.md | 04 |
| p. 4 §5 | Closed-loop simulation of generated code (no replay); dynamics, simplifications, simulation vs. real time; ≥ 4 reproducible scenarios incl. 3 boundary variants; per-scenario record with logs and assertions; traceability table incl. simulation-checked requirements and limits; model change | AS-01, AS-04, AS-05; scenarios.md; Method column; `WD_TIMEOUT` change (assumptions.md) | 01 defined; 05–07 |

Hardware execution is optional (p. 4). Stages 08 (visualisation) and 09 are not mandatory.

**Notes for Stage 02 (not started).** First confirm that the modelling subset can be generated into Python;
prefer one model for execution and verification, otherwise document the mapping. Implement the cycle and EP-03
exactly; deviations go back into these documents first. Open points: ARB generated or hand-written (Stage 02/04);
scope of Stages 08 and 09 against the separately announced organisation.
