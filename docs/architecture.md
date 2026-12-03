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
- **Exactly two controllers.** The MC reads only `position` and `battery`, the SC only `heartbeat`; their steps commute (EP-01).
- **Safety by masking.** A request reaches the actuator only while the SC permits movement (REQ-S-01, REQ-S-02), so safety does not depend on the MC being correct. The MC does not enforce safety, and the SC never recovers (REQ-S-03).
- **ARB is a pure function** without memory, timer or mode, not a third controller. It applies REQ-S-01 and is the only path from the MC to the actuator.
- **Passive environment.** It applies commands, produces sensor values and makes no decisions.
- **One synchronous cycle per tick** ([interfaces.md](interfaces.md)); at most one mode change per controller per cycle (EP-09).

**Modes and transitions.** Guards and outputs are defined only in the cited requirements.
- MC: `IDLE` (initial) → `EXPLORING` (REQ-F-01) → `RETURNING` (REQ-F-02) → `COMPLETED` (terminal, REQ-F-04).
- SC: `INIT` (initial) → `OPERATIONAL` on an accepted heartbeat, which `OPERATIONAL` repeats (REQ-T-02); `INIT` or
  `OPERATIONAL` → `EMERGENCY_STOP` on watchdog expiry (REQ-T-01; terminal and latched, REQ-S-03). Guard order: EP-03.
  Permission: REQ-S-02.

**Interaction.** On the command, ARB settles every conflict in favour of safety (SCN-D). Through physical
feedback, a stopped rover shows the MC an unchanging position, while the MC keeps its mode and request (SEM-1).
