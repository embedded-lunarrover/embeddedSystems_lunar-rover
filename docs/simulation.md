# Simulation, Nachvollziehbarkeit und Modelländerung (V1)

Hier steht, wie der aus den Statecharts erzeugte Steuerungscode in einer geschlossenen Umgebungssimulation
validiert wird, wie Anforderungen bis zu Code und Tests verfolgt werden und welche Auswirkungen eine
durchgängige Modelländerung (`WATCHDOG_TIMEOUT: 3 s → 4 s`) hat.

Die vollständigen Protokolle stehen in [`results/simulation.log`](../results/simulation.log),
[`results/simulation.json`](../results/simulation.json) und
[`results/model-change.log`](../results/model-change.log). Alles lässt sich mit `make simulate`,
`make model-change-demo` und `make test` erneut ausführen.

## Laufzeitintegration und Abbildung der Modellsemantik

Die handgeschriebene Umgebungssimulation und Laufzeitintegration liegen strikt getrennt vom generierten Code
in [`simulation/`](../simulation):

| Datei | Aufgabe |
|---|---|
| [`simulation/runtime.py`](../simulation/runtime.py) | `arbitrate()`, `RoverEnvironment`, 1-Sekunden-Takt, Einbindung von `generated/mission_controller.py` und `generated/safety_controller.py` |
| [`simulation/scenarios.py`](../simulation/scenarios.py) | Definition von S1–S11 und programmatische Prüfung aller Akzeptanzkriterien (Anforderungen 1–10) in jeder Sekunde |
| [`simulation/run_scenarios.py`](../simulation/run_scenarios.py) | Ausführbarer Lauf aller Szenarien (`make simulate`), schreibt `results/simulation.log` und `results/simulation.json` |
| [`simulation/demo_model_change.py`](../simulation/demo_model_change.py) | Reproduzierbare Demonstration der Modelländerung über UPPAAL, itemis CREATE und Simulation (`make model-change-demo`) |

Der erzeugte Code in [`generated/`](../generated) wird dabei **unverändert** importiert und nie von Hand bearbeitet.

### Abbildung von Modellsemantik auf Laufzeitverhalten

| Aspekt | Modell ([`interfaces.md`](interfaces.md)) | Implementierung ([`simulation/runtime.py`](../simulation/runtime.py)) |
|---|---|---|
| **Modellzeit** | Diskrete Simulationszeit in ganzen Sekunden (`t = 0 .. 20`), unabhängig von realer Rechenzeit | Deterministische Schleife `for second in range(horizon + 1)` ohne `sleep()` oder Systemuhr; reproduzierbar auf jedem Rechner |
| **Timer / Watchdog** | Ganzzahliger Zähler `watchdog_counter` in `SafetyController`, inkrementiert am Ende jeder Sekunde über `tick` | Kein Echtzeit-Timer (`DefaultTimer = false` in `.sgen`); `safety_controller.raise_tick()` zählt nach Schritt 4 hoch |
| **Ereignisreihenfolge** | 1. Messen → 2. `step` → 3. Arbitrierung → Protokoll → 4. Fahren → 5. `tick` | Genau diese Reihenfolge pro Schleifendurchlauf; `watchdog_counter` wird vor `raise_step()` für das Protokoll erfasst |
| **Nebenläufigkeit** | MC und SC laufen logisch parallel, lesen aber nicht die Ausgabe der jeweils anderen Komponente | Sequentieller Aufruf `mission_controller.raise_step()` und `safety_controller.raise_step()` mit identischer Semantik; keine Threads oder Race Conditions |
| **Prioritäten** | Sicherheit vor Mission (`arbitrate`); Timeout vor Heartbeat an der Grenze (`watchdog_counter >= WATCHDOG_TIMEOUT`) | `arbitrate()` liefert `STOP` ohne `move_permitted`; in `SafetyController` schließen sich die Guards gegenseitig aus (`< WATCHDOG_TIMEOUT` vs. `>= WATCHDOG_TIMEOUT`) |
| **Wertebereiche** | `position ∈ [0, 5]`, `battery ∈ [0, 100]` | Eingangsprüfung in `RoverEnvironment` und Schutz gegen Überschreiten der Grenzen in `apply_command()` |

## Simulierte Dynamik und Vereinfachungen

Die Umgebung (`RoverEnvironment`) bildet eine geschlossene Rückkopplung: Die erzeugten Steuerungen lesen
`position`, `battery` und `heartbeat`, berechnen über `arbitrate()` den Aktorbefehl `actuator_command`, und
`apply_command()` verändert daraus Position und Akkustand für die nächste Sekunde.

- **Strecke & Bewegung:** Eindimensionale diskrete Felder `0` (`BASE_POSITION`) bis `5` (`TARGET_POSITION`).
  `FORWARD` erhöht `position` um 1, `BACKWARD` verringert um 1 (jeweils 1 Energieeinheit Verbrauch), `STOP`
  hält sofort an. Keine Trägheit, kein Bremsweg, kein Schlupf, keine Hindernisse.
- **Akku:** Linearer Verbrauch von 1 Energieeinheit pro Fahrschritt, kein Grundverbrauch im Stand, kein Laden.
- **Zeitbasis:** Reine Simulationszeit in 1-Sekunden-Schritten (`SIMULATION_HORIZON = 20 s`), nicht reale
  Laufzeit.
- **Störungsinjektion & Zufall:** Deterministische Liste ausgelassener Heartbeats je Szenario; keine
  Zufallszahlen, daher **kein Seed** erforderlich.

## Validierungsszenarien (S1–S11)

Alle 11 Szenarien aus [`scenarios.md`](scenarios.md) wurden mit den unveränderten generierten Steuerungen
ausgeführt (`make simulate`, Python 3.14.2, `WATCHDOG_TIMEOUT = 3 s`, `SIMULATION_HORIZON = 20 s`). Für jedes
Szenario prüft [`simulation/scenarios.py`](../simulation/scenarios.py) per Assertions:

1. den Einschaltzustand vor Sekunde 0 (`position = 0`, `battery = BATTERY_INITIAL`, `IDLE`, `INIT`,
   `watchdog_counter = 0`, `move_permitted = False`, `STOP`),
2. sämtliche erwarteten Zustandswechsel (ohne unerwartete Zusatzwechsel) und den Endzustand bei Sekunde 20,
3. alle zutreffenden Akzeptanzkriterien der Anforderungen 1–10 in jeder einzelnen Sekunde.

### Ergebnisse

Ausgangszustand in jedem Lauf vor Sekunde 0: `position = 0`, `battery = Startakku`, `IDLE / INIT`,
`watchdog_counter = 0`, `move_permitted = false`, `actuator_command = STOP`.

| ID | Pflichtkategorie | Startakku | Ausgelassene Heartbeats | Erwartetes / beobachtetes Verhalten (Übergänge & Endzustand t=20) | Ergebnis |
|---|---|---|---|---|---|
| **S1** | **Normalbetrieb** | 100 | keine | MC: `t=0 IDLE→EXPLORING`, `t=6 →RETURNING`, `t=11 →COMPLETED`; SC: `t=1 INIT→OPERATIONAL`. Ende: `COMPLETED / OPERATIONAL`, Feld 0, Akku 90 | **PASS** |
| S2 | Störfall 2 (zusätzlich) | 9 | keine | MC: `t=0 →EXPLORING`, `t=4 →RETURNING` (Akku 6), `t=7 →COMPLETED`; SC: `t=1 →OPERATIONAL`. Ende: `COMPLETED / OPERATIONAL`, Feld 0, Akku 3 | **PASS** |
| S3 | Grenzfall | 11 | keine | MC: `t=6 →RETURNING` (Feld 5 und Akku 6 zugleich, genau eine Umkehr), `t=11 →COMPLETED`. Ende: `COMPLETED / OPERATIONAL`, Feld 0, Akku 1 (Mindestreserve) | **PASS** |
| **S4** | **Störfall 1** | 100 | 8–12 | Letzter angenommener HB bei `t=7`; `t=10 OPERATIONAL→EMERGENCY_STOP` auf Feld 1; HBs ab `t=13` ignoriert, kein automatischer Wiederanlauf. Ende: `RETURNING / EMERGENCY_STOP`, Feld 1, Akku 91 | **PASS** |
| **S5** | **Störfall 2 (kritische Interaktion)** | 9 | 2–20 | Bei `t=4` treten Akku-Umkehr (`EXPLORING→RETURNING`) und Timeout (`OPERATIONAL→EMERGENCY_STOP`) in derselben Sekunde ein; `STOP` gewinnt. Ende: `RETURNING / EMERGENCY_STOP`, Feld 3, Akku 6 | **PASS** |
| **S6** | **Zeitlicher Grenzfall (vor Grenze)** | 100 | 3 | HB bei `t=4` (2 s nach `t=2`, `watchdog_counter = 2 < 3`) wird angenommen; bei `t=5` ist `watchdog_counter = 1`. Ende: `COMPLETED / OPERATIONAL`, Feld 0, Akku 90 | **PASS** |
| **S7** | **Zeitlicher Grenzfall (an Grenze)** | 100 | 3, 4 | HB bei `t=5` (exakt 3 s nach `t=2`, `watchdog_counter = 3 >= 3`) kommt zu spät: Timeout gewinnt, `EMERGENCY_STOP` auf Feld 4, HB ignoriert. Ende: `EXPLORING / EMERGENCY_STOP`, Feld 4, Akku 96 | **PASS** |
| **S8** | **Zeitlicher Grenzfall (nach Grenze)** | 100 | 3, 4, 5 | `EMERGENCY_STOP` bei `t=5` auf Feld 4; verspäteter HB bei `t=6` (4 s nach `t=2`) wird ignoriert. Ausgaben identisch zu S7. Ende: `EXPLORING / EMERGENCY_STOP`, Feld 4, Akku 96 | **PASS** |
| S9 | Grenzfall | 100 | 1–20 | Kein HB nach Einschalten: `t=3 INIT→EMERGENCY_STOP` auf Feld 0; Rover bewegt sich nie. Ende: `EXPLORING / EMERGENCY_STOP`, Feld 0, Akku 100 | **PASS** |
| S10 | Grenzfall | 6 | keine | Startakku ≤ 6: Mission startet nie, obwohl `t=1 INIT→OPERATIONAL` Freigabe erteilt. Ende: `IDLE / OPERATIONAL`, Feld 0, Akku 6 | **PASS** |
| S11 | Grenzfall | 100 | 9–20 | Bei `t=11` treten Basisankunft (`COMPLETED`) und Timeout (`EMERGENCY_STOP`) gleichzeitig ein; beide Ergebnisse werden getrennt gemeldet. Ende: `COMPLETED / EMERGENCY_STOP`, Feld 0, Akku 90 | **PASS** |

**Begründung des zeitlichen Grenzfalls (S6–S8):** Die Zeitauflösung beträgt 1 s, die Frist ist
`WATCHDOG_TIMEOUT = 3 s`. Nach dem letzten angenommenen Heartbeat bei `t = 2` sind `t = 4` (Abstand 2 s,
S6), `t = 5` (Abstand 3 s, S7) und `t = 6` (Abstand 4 s, S8) genau die Fälle unmittelbar vor, an und nach der
Grenze. Laut Ausführungssemantik ([`interfaces.md`](interfaces.md)) gewinnt an der Grenze der Timeout
(`watchdog_counter >= WATCHDOG_TIMEOUT` schließt `heartbeat && watchdog_counter < WATCHDOG_TIMEOUT` aus),
weshalb S6 fortfährt und S7/S8 bei `t = 5` in `EMERGENCY_STOP` wechseln.

Die vollständigen Sekunde-für-Sekunde-Protokolle (Zeitstempel, Eingaben, Zustände, Watchdog, Ausgaben) stehen
in [`results/simulation.log`](../results/simulation.log) und maschinenlesbar in
[`results/simulation.json`](../results/simulation.json).

## Nachvollziehbarkeit (Zuordnungstabelle)

| Anforderung | Modellstelle | Eigenschaft | Codebezug | Szenario |
|---|---|---|---|---|
| R1 | `MissionController`: `IDLE → EXPLORING` (`battery > BATTERY_LOW`) | `E4`, `P1` (UPPAAL) | `MissionController.__main_region_idle_react` ([`mission_controller.py`](../generated/mission_controller.py)) | S1, S10 |
| R2 | `MissionController`: `EXPLORING → RETURNING` (`battery <= BATTERY_LOW \|\| position >= TARGET_POSITION`) | `E4`, `P2`, `P3` (UPPAAL) + Inspektion (eine Umkehrkante) | `MissionController.__main_region_exploring_react` ([`mission_controller.py`](../generated/mission_controller.py)) | S1, S2, S3, S5, S6 |
| R3 | `MissionController`: `RETURNING → COMPLETED` (`position <= BASE_POSITION`), kein Ausgang aus `COMPLETED` | `E4` (UPPAAL) + Inspektion (Endzustand ohne Ausgang) | `MissionController.__main_region_returning_react` ([`mission_controller.py`](../generated/mission_controller.py)) | S1, S2, S3, S6, S11 |
| R4 | `Environment`: `ARBITRATE → EXECUTE` (`arbitrate(mission_request, move_permitted)`) | `E2`, `P4`, `P5` (UPPAAL) + Gegenbeispiel (`lunar_rover_faulty.xml`) | `arbitrate()` ([`simulation/runtime.py`](../simulation/runtime.py)) | alle (S1–S11), `test_arbitrate_truth_table` |
| R5 | `SafetyController`: Start `INIT` (`move_permitted = false`), `INIT → OPERATIONAL` | `E2`, `P4` (UPPAAL) | `SafetyController.enter`, `__main_region_init_react` ([`safety_controller.py`](../generated/safety_controller.py)) | alle (S1–S11) |
| R6 | `SafetyController`: `EMERGENCY_STOP` ohne ausgehende Transition | `E2`, `P5` (UPPAAL) + Inspektion (kein Ausgang) | `SafetyController.__main_region_operational_react` / `__enter_sequence_main_region_emergency_stop_default` ([`safety_controller.py`](../generated/safety_controller.py)) | S4, S5, S7, S8, S9, S11 |
| R7 | `MissionController`: Umkehr an `TARGET_POSITION`, Halt an `BASE_POSITION` | `E3`, `P2` (UPPAAL) | `MissionController.__main_region_exploring_react`, `__main_region_returning_react` ([`mission_controller.py`](../generated/mission_controller.py)) | alle (S1–S11) |
| R8 | `SafetyController`: `INIT / OPERATIONAL → EMERGENCY_STOP` (`watchdog_counter >= WATCHDOG_TIMEOUT`) und `tick` (`watchdog_counter + 1`) | `E5`, `P6` (UPPAAL); „nicht zu früh“ über `E6` begründet + simuliert | `SafetyController.__main_region_init_react`, `__main_region_operational_react`, `raise_tick` ([`safety_controller.py`](../generated/safety_controller.py)) | S4, S5, S7, S8, S9, S11 |
| R9 | `SafetyController`: `INIT / OPERATIONAL` bei `heartbeat && watchdog_counter < WATCHDOG_TIMEOUT` (`watchdog_counter = 0`) | `E6`, `P7` (UPPAAL); exakte Grenze (`t = 3 s`) per Inspektion + Simulation | `SafetyController.__main_region_init_react`, `__main_region_operational_react` ([`safety_controller.py`](../generated/safety_controller.py)) | S1, S2, S3, S6, S7, S8, S10 |
| R10 | `MissionController` (gesamter Ablauf) + `Environment` (`heartbeats_timely`) | `E7`, `P7` (UPPAAL, Rückkehr); konkrete Zeitgrenzen (≤ 7 s / +5 s) per Simulation | `MissionController.raise_step`, `SafetyController.raise_step` ([`mission_controller.py`](../generated/mission_controller.py), [`safety_controller.py`](../generated/safety_controller.py)) | S1, S2, S3, S6 |

*Zusätzlich formal verifiziert:* `E1` (Deadlock-Freiheit des Gesamtsystems mit Umgebung, alle Anforderungen).

**Abgrenzung Verifikation vs. Simulation und verbleibende Grenzen:**
- **Formal verifiziert (UPPAAL):** `E1`–`E7` gelten für *alle* erreichbaren Abläufe des UPPAAL-Modells (jeder
  Startakku 0–100, jedes Ausfallmuster, unbegrenzter Zeithorizont), beweisen aber nicht direkt den
  generierten Python-Code.
- **Nur per Simulation (und Inspektion) geprüft:**
  - Exakte Ablehnung eines Heartbeats genau an der Timeout-Grenze (R9 / S7, weil `heartbeat_clock` in UPPAAL
    vor dem Schritt der SC zurückgesetzt wird).
  - „Nicht zu früh“ bei R8 für Läufe mit späteren Ausfällen (in UPPAAL nur indirekt über `E6` begründet;
    direkt in S6–S8 getestet).
  - Konkrete obere Zeitschranken aus R10 (Umkehr ≤ Sekunde 7, Rückkehr ≤ 5 s danach; `E7` beweist nur
    endliche Rückkehr).
  - Korrektheit der generierten Python-Klassen und der handgeschriebenen Laufzeitintegration (`arbitrate()`,
    `RoverEnvironment`). Die Simulation deckt jedoch nur die geprüften Szenarien und den Horizont bis 20 s ab
    (ergänzt durch 1024 Heartbeat-Muster in [`tests/test_itemis_codegen.py`](../tests/test_itemis_codegen.py)).

## Durchgängige Modelländerung (`WATCHDOG_TIMEOUT: 3 s → 4 s`)

Um die gesamte Entwicklungskette erneut zu demonstrieren, ändert [`simulation/demo_model_change.py`](../simulation/demo_model_change.py)
(`make model-change-demo`) `WATCHDOG_TIMEOUT` in isolierten Arbeitskopien von `3` auf `4` (die Bedingung
`HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1` bleibt erfüllt: `1 < 3`), lässt die V1-Basisdateien im Repository
unverändert und führt alle vier Schritte mit den echten Werkzeugen aus:

1. **Modell ändern:**
   - UPPAAL (`lunar_rover.xml`): `const int WATCHDOG_TIMEOUT = 3;` → `const int WATCHDOG_TIMEOUT = 4;`
   - itemis CREATE (`safety_controller.ysc`): `const WATCHDOG_TIMEOUT: integer = 3` → `const WATCHDOG_TIMEOUT: integer = 4`
2. **Verifikation wiederholen (UPPAAL 5.0.0):** Alle 14 Abfragen (`E1`–`E7`, `P1`–`P7`) bleiben **erfüllt**,
   da `verification/lunar_rover.q` symbolisch gegen `WATCHDOG_TIMEOUT` prüft (u. a. `E5`, `E6`, `E7`, `P6`, `P7`).
3. **Code neu generieren (itemis CREATE 5.6.3):**
   - `mission_controller.py`: **Byte für Byte unverändert** (wie erwartet, da MC den Watchdog nicht kennt).
   - `safety_controller.py`: genau **eine Codezeile** ändert sich:
     ```diff
     -		self.WATCHDOG_TIMEOUT = 3
     +		self.WATCHDOG_TIMEOUT = 4
     ```
4. **Betroffene Simulationsszenarien wiederholen (S4, S5, S6, S7, S8, S9, S11):** Alle 7 Läufe erfüllen die
   auf `WATCHDOG_TIMEOUT = 4` bezogenen Anforderungen 1–10 (`PASS`).

### Erwartete vs. beobachtete Auswirkungen

| Szenario | Basis (`WATCHDOG_TIMEOUT = 3 s`) | Erwartet & beobachtet (`WATCHDOG_TIMEOUT = 4 s`) |
|---|---|---|
| **S4** (Ausfall t=8–12) | `EMERGENCY_STOP` bei `t=10` auf Feld 1 (`RETURNING / EMERGENCY_STOP`, Akku 91) | Timeout erst bei `t=11`: Rover fährt bei `t=10` noch 1 Feld bis zur Basis (`t=11`: `COMPLETED` und `EMERGENCY_STOP` gleichzeitig, Feld 0, Akku 90) |
| **S5** (Akku 9, Ausfall ab t=2) | Umkehr und `EMERGENCY_STOP` gleichzeitig bei `t=4` (Feld 3, Akku 6) | Umkehr bei `t=4` (fährt 1 Schritt zurück), `EMERGENCY_STOP` erst bei `t=5` auf Feld 2 (Akku 5) |
| **S6** (Ausfall t=3) | `COMPLETED / OPERATIONAL` (Feld 0, Akku 90) | Unverändert `COMPLETED / OPERATIONAL` (Abstand 2 s liegt noch weiter vor der Grenze 4 s) |
| **S7** (Ausfall t=3, 4; HB bei t=5) | `t=5` ist genau an der Grenze 3 s → `EMERGENCY_STOP` auf Feld 4 | **Kippt zu Normalabschluss:** `t=5` liegt jetzt 1 s *vor* der Grenze (`watchdog_counter = 3 < 4`), HB wird angenommen → `COMPLETED / OPERATIONAL`, Feld 0, Akku 90 |
| **S8** (Ausfall t=3, 4, 5; HB bei t=6) | `EMERGENCY_STOP` bei `t=5` auf Feld 4 (`EXPLORING`) | **Wird neuer exakter Grenzfall:** `t=6` ist genau 4 s nach `t=2` → Rover erreicht bei `t=6` Feld 5 (`RETURNING`) und löst gleichzeitig `EMERGENCY_STOP` aus (Feld 5, Akku 95) |
| **S9** (kein HB) | `EMERGENCY_STOP` bei `t=3` (Feld 0, Akku 100) | `EMERGENCY_STOP` um 1 s später bei `t=4` (Feld 0, Akku 100) |
| **S11** (Ausfall ab t=9) | `COMPLETED` und `EMERGENCY_STOP` gleichzeitig bei `t=11` | `COMPLETED` bei `t=11`, `EMERGENCY_STOP` 1 s später bei `t=12` (gleicher Endzustand Feld 0, Akku 90) |

Alle real erzeugten Werkzeugausgaben, SHA-256-Prüfsummen, der Code-Diff und die vollständigen
Sekundenprotokolle zu S4, S7, S8 und S9 sind in [`results/model-change.log`](../results/model-change.log)
dokumentiert.

## Optionale Hardwareausführung

Eine Ausführung auf realer Roboterhardware ist gemäß Aufgabenstellung freiwillig und im Rahmen von V1
bewusst ausgeschlossen ([`system-boundary.md`](system-boundary.md)). Alle verpflichtenden Nachweise werden
vollständig über die geschlossene Simulation erbracht.
