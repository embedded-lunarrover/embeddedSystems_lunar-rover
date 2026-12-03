# Logical Architecture — V1

```mermaid
flowchart LR
  subgraph ENV["Simulation Environment"]
    PS["Position sensor"]
    BS["Battery sensor"]
    HBS["Heartbeat source + fault injection"]
    DRV["Drive + dynamics + battery"]
  end
  MC["Mission Controller<br/>IDLE · EXPLORING · RETURNING · COMPLETED"]
  SC["Safety Controller<br/>INIT · OPERATIONAL · EMERGENCY_STOP<br/>(watchdog wd)"]
  ARB{"Command Arbitration<br/>(stateless)"}
  PS -- "position 0..5" --> MC
  BS -- "battery 0..20" --> MC
  HBS -- "heartbeat (event)" --> SC
  MC -- mission_request --> ARB
  SC -- move_permitted --> ARB
  ARB -- actuator_cmd --> DRV
  DRV -. "next position / battery" .-> PS
  DRV -.-> BS
```

**Principles.**
- **Exactly two controllers.** The MC reads only `position` and `battery`, and the SC only `heartbeat`. Neither reads the other's state or output, so their steps commute (EP-01).
- **Safety by masking.** A request reaches the actuator only while the SC permits movement, so safety does not depend on the MC being correct. The MC does not enforce safety, and the SC never recovers.
- **ARB is a pure function** with no memory, timer or mode. It can only pass a request through or replace it with `STOP`, and it is not a third controller.
- **Passive environment.** It applies commands, produces sensor values and makes no decisions.
- **One synchronous cycle per tick** ([interfaces.md](interfaces.md)).

**Modes.** Each controller makes at most one mode change per cycle. Its output depends on the mode
*after* the step (EP-09).

| MC mode | `mission_request` | Entered |
|---|---|---|
| `IDLE` (initial) | `STOP` | at power-on; it stays while `battery ≤ B_LOW` |
| `EXPLORING` | `FORWARD` | from `IDLE` when `battery > B_LOW` |
| `RETURNING` | `BACKWARD` | from `EXPLORING` when `battery ≤ B_LOW` (checked first) or `position ≥ TARGET_POS` |
| `COMPLETED` (terminal) | `STOP` | from `RETURNING` when `position ≤ BASE_POS` |

| SC mode | `move_permitted` | Entered |
|---|---|---|
| `INIT` (initial) | `false` | at power-on, with `wd = 0` |
| `OPERATIONAL` | `true` | from `INIT` or `OPERATIONAL` on an accepted heartbeat (`wd < WD_TIMEOUT`, then `wd := 0`) |
| `EMERGENCY_STOP` (terminal, latched) | `false` | from `INIT` or `OPERATIONAL` when `wd ≥ WD_TIMEOUT` |

**Arbitration:** `actuator_cmd = mission_request if move_permitted else STOP`. This rule is complete over all
2 × 3 inputs and is the only path from the MC to the actuator.

**Interaction.** The controllers interact in two ways. On the command, ARB settles every conflict in favour
of safety (SCN-D). Through physical feedback, a revoked permission stops the rover, and the MC sees a
position that no longer changes. During an emergency stop the MC keeps its mode and keeps requesting
movement, and ARB masks the request.
