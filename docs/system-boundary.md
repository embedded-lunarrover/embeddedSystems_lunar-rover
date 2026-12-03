# System Boundary — V1

| Element | Belongs to | Realised as (planned) |
|---|---|---|
| MC, SC, ARB | **system under development** | formal model (Stage 02), verified (03), generated code (04) |
| Rover dynamics, battery, position/battery sensors, actuator, heartbeat source, fault injection | environment ([assumptions.md](assumptions.md)) | environment automata (02); hand-written simulation (05) |
| Cycle scheduler, logger | runtime integration ([interfaces.md](interfaces.md)) | hand-written (05) |
| Scenario configuration | test setup ([scenarios.md](scenarios.md)) | test fixtures (06) |
| Visualisation | outside the loop, reads logs only | Stage 08 (optional) |

**Controlled vs. assumed.** The controllers decide when the mission starts, turns and completes, whether
movement is permitted, and what the effective command is. How commands move the rover, battery use, sensor
accuracy and heartbeat timing are environment assumptions (AS-xx). Mission progress is required only under the
Admissible Operating Conditions (AOC, [assumptions.md](assumptions.md)); all other requirements are unconditional.

**Deliberately excluded from V1:**
- charging, and automatic recovery or restart after an emergency stop (the latched stop is simpler and fail-safe);
- further controllers (energy, communication, thermal, science), sampling, Earth link: two components are enough (assignment p. 1);
- realistic physics (inertia, braking, slip, terrain), 3-D, obstacles, path planning: a simple discrete simulation is enough (p. 1);
- value, actuator and controller faults, sensor-value plausibility checks, and randomness: the only fault is deterministic heartbeat omission;
- real hardware (optional, p. 4), ROS, ML, extra frameworks, complex visualisation.

Later versions can add these (e.g. charging or a manual reset as new modes); the V1 interfaces do not block
them, and none is designed now.
