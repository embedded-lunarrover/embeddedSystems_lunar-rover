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
accuracy and heartbeat timing are environment assumptions (AS-xx). Under fault-free conditions (FFC) the
return to the base is guaranteed (REQ-L-01). Reaching the exploration target additionally needs enough
battery (`B_INIT ≥ TARGET_POS − BASE_POS + B_LOW = 11`); with less, the rover turns back early on low battery.

**Deliberately excluded from V1:**
- charging, and automatic recovery or restart after an emergency stop (the latched stop is simpler and fail-safe);
- further controllers (energy, communication, thermal, science), sampling, Earth link: two components are enough (assignment p. 1);
- realistic physics (inertia, braking, slip, terrain), 3-D, obstacles, path planning: a simple discrete simulation is enough (p. 1);
- value, actuator and controller faults, and randomness: the only fault is deterministic heartbeat omission;
- real hardware (optional, p. 4), ROS, ML, extra frameworks, complex visualisation.

Later versions can add these (for example charging or a manual reset as new modes). Nothing in the V1
interfaces blocks them, and none of them is designed now.
