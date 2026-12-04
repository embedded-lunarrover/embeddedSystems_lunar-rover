# Validierung (V2)

Hier steht, wie wir geprüft haben, ob der Rover die zwölf Anforderungen aus [requirements.md](requirements.md)
erfüllt, und was dabei herauskam. Geprüft wurden das UPPAAL-Modell und der aus den Statecharts erzeugte Code
in der Kernsimulation. Die 3D-Welt ist nicht Teil dieser Validierung. Keine Anforderung gilt deshalb schon in der 3D-Welt
als validiert.

## Vorgehen

Erwartetes und tatsächliches Verhalten kommen aus getrennten Quellen:

- Erwartet: Was in jeder Sekunde gelten muss, steht in den Akzeptanzkriterien ([requirements.md](requirements.md)).
  Welche Ereignisse in welcher Sekunde kommen und wie ein Szenario endet, steht in [scenarios.md](scenarios.md).
  [`simulation/scenarios.py`](../simulation/scenarios.py) schreibt beides als Prüfungen auf. Die Zahlen, mit denen
  sie rechnet (Gebietsrand 4, Reserve 1, Timeout 3 s), stammen aus [assumptions.md](assumptions.md) und nicht aus dem
  generierten Code. Ein Test vergleicht sie mit der Tabelle dort.
- Tatsächlich: Der generierte Code läuft in der Kernsimulation ([simulation.md](simulation.md)). Für jede Sekunde
  wird protokolliert, was gemessen, entschieden und an den Antrieb gegeben wurde.
- Zweiter Vergleich: Ein Test übersetzt die Steuerungen direkt aus dem UPPAAL-Modell nach Python, ohne itemis
  CREATE, und lässt sie im selben Takt laufen. Das Protokoll muss in allen elf Spalten mit dem der Kernsimulation
  übereinstimmen (`test_core_simulation_equals_the_stage_02_cycle`).
- Gegenprobe: Absichtlich fehlerhafte Steuerungen (Gebietsrand 5, Reserve 0, Timeout 4) und verfälschte Protokolle
  müssen auffallen (`test_faulty_controllers_fail_the_scenario` und die Tests davor).

Alles läuft ohne Zufall und ohne Systemuhr. Jeder Lauf ergibt auf jedem Rechner dasselbe.

### Nachbesserungen aus der Prüfung von Stufe 05

- Watchdog-Zähler im Vergleich: Der Vergleichstakt aus Stufe 02 hat den Zähler nach dem Schritt der
  Sicherheitssteuerung protokolliert, die Kernsimulation davor, wie in [interfaces.md](interfaces.md) verlangt.
  Deshalb wurde die Spalte bisher nicht verglichen. Jetzt protokollieren beide den Wert vor dem Schritt, und alle
  Spalten werden verglichen, auch der Heartbeat.
- Timeout unabhängig vom Code: Die Prüfung erwartet 3 s aus [assumptions.md](assumptions.md), bei der Modelländerung
  4 s. Vorher las sie den Wert aus dem generierten Code; eine Steuerung mit falschem Timeout fiel dann in der
  Prüfung von R8 nicht auf, sondern nur über die Ereignisse des Szenarios. Jetzt meldet auch R8 den Fehler (S9 mit
  Timeout 4). Für S6 bis S9 sind außerdem die erwarteten Zählerstände festgelegt.
- Modelländerung: Erwartungen vor dem Lauf, strengere Prüfung des Code-Diffs, Vergleich der nicht betroffenen
  Szenarien. Siehe [unten](#modelländerung-watchdog_timeout-von-3-auf-4).

## Ergebnisse der 13 Szenarien

Lauf vom 2026-12-04 mit `make simulate`, Python 3.14.6. Alle 13 Szenarien bestehen. Bestanden heißt: Init-Prüfung,
jedes Ereignis in der erwarteten Sekunde, Messwerte bei den Ereignissen, Endzustand und die Akzeptanzkriterien von
R1 bis R12 in jeder Sekunde. Die Sekunden der Zustandswechsel stehen in [simulation.md](simulation.md), jede Sekunde
in [`results/simulation.log`](../results/simulation.log).

| ID | Szenario | Schwerpunkt | Endzustand in Sekunde 20 | Ergebnis |
|---|---|---|---|---|
| S1 | Normalbetrieb | R1, R2, R3, R10, R11 | `COMPLETED` / `OPERATIONAL`, Abstand 0, Akku 2 | bestanden |
| S2 | Fahrer will zu weit | R2, R12 | `COMPLETED` / `OPERATIONAL`, 0, 2 | bestanden |
| S3 | Energiegrenze genau am Gebietsrand | R2, R7, R12 | `COMPLETED` / `OPERATIONAL`, 0, 1 | bestanden |
| S4 | Heartbeat-Ausfall auf der Rückfahrt | R6, R8 | `RETURNING` / `EMERGENCY_STOP`, 1, 3 | bestanden |
| S5 | Rückfahrt und Timeout gleichzeitig | R2, R6, R8 | `RETURNING` / `EMERGENCY_STOP`, 3, 5 | bestanden |
| S6 | Timeout-Grenze: 1 s davor | R9 | `COMPLETED` / `OPERATIONAL`, 0, 2 | bestanden |
| S7 | Timeout-Grenze: genau daran | R8, R9 | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 | bestanden |
| S8 | Timeout-Grenze: 1 s danach | R8 | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 | bestanden |
| S9 | Kein Heartbeat nach dem Einschalten | R5, R8 | `EXPLORING` / `EMERGENCY_STOP`, 0, 10 | bestanden |
| S10 | Akku beim Start zu niedrig | R1 | `IDLE` / `OPERATIONAL`, 0, 2 | bestanden |
| S11 | Ankunft und Timeout gleichzeitig | R3, R6, R8 | `COMPLETED` / `EMERGENCY_STOP`, 0, 2 | bestanden |
| S12 | Fahrer will das Gebiet verlassen | R2, R7 | `COMPLETED` / `OPERATIONAL`, 0, 12 | bestanden |
| S13 | Kleinster Startakku | R1, R12 | `COMPLETED` / `OPERATIONAL`, 0, 1 | bestanden |

R4, R5 und R11 werden in jedem Szenario in jeder Sekunde geprüft, ebenso R7 und R12.

## Zuordnungstabelle

Nachweisarten:

- V: formale Verifikation mit UPPAAL am Modell, für alle Abläufe des Modells ([verification.md](verification.md)).
  Gilt unter den Annahmen A1 bis A7, R10 zusätzlich unter den Normalbedingungen mit A8.
- B: Begründung oder Inspektion des Modellaufbaus.
- S: Simulation des generierten Codes in den genannten Szenarien, jede Sekunde geprüft.
- T: weitere automatische Tests in [`tests/`](../tests).

Die Modellstelle nennt Automat und Wechsel im UPPAAL-Modell. Die Statecharts in itemis CREATE haben dieselben
Wechsel ([models.md](models.md)). Der Codebezug nennt die Methode in [`generated/`](../generated), die den Wechsel
ausführt. Abkürzungen: MC = `MissionController`, SC = `SafetyController`.

| Anf. | Modellstelle | Eigenschaft | Codebezug | Szenarien und Tests | Ergebnis |
|---|---|---|---|---|---|
| R1 | MC: `IDLE → EXPLORING` bei `battery > distance + BATTERY_RESERVE + 1` und `distance < AREA_LIMIT` | V: E3, P1. B: Der Akku steigt nie. | MC `__main_region_idle_react` | S: S1, S10, S13. T: `test_mission_boundary_values` | V erfüllt, S bestanden |
| R2 | MC: `EXPLORING → RETURNING` bei `battery <= distance + BATTERY_RESERVE + 1` oder `distance >= AREA_LIMIT` | V: E3, P2, P3. B: Bedingung gleich R2, kein Weg zurück (`test_mission_controller_matches_interfaces`) | MC `__main_region_exploring_react` | S: S1, S2, S3, S5, S12, S13. T: `test_mission_step_equals_uppaal_for_every_input` | V erfüllt, S bestanden |
| R3 | MC: `RETURNING → COMPLETED` bei `distance == 0`; `COMPLETED` ohne Ausgang | V: E3, P10. B: `COMPLETED` wird nie verlassen. | MC `__main_region_returning_react` | S: S1, S2, S3, S11, S12, S13. T: `test_mission_completion_is_permanent` | V erfüllt, S bestanden |
| R4 | `ClockAndHeartbeat`: Funktion `arbitrate()` | V: E2; Gegenbeispiel mit `lunar_rover_faulty.xml` | `arbitrate()` in [`simulation/controllers.py`](../simulation/controllers.py), von Hand | S: alle. T: `test_arbitrate_truth_table`, `test_arbitrate_equals_uppaal` | V erfüllt, S bestanden |
| R5 | SC: Start in `INIT` ohne Freigabe; `INIT → OPERATIONAL` beim ersten Heartbeat | V: E2, P4 | SC `__main_region_init_react` | S: alle, besonders S9. T: `test_initial_state_before_second_0` | V erfüllt, S bestanden |
| R6 | SC: `EMERGENCY_STOP` ohne Ausgang | V: E2, P5. B: kein Ausgang | SC `__micro_step` (in `EMERGENCY_STOP` keine Reaktion) | S: S4, S5, S7, S8, S9, S11 | V erfüllt, S bestanden |
| R7 | MC: Wechsel bei `distance >= AREA_LIMIT`; `RoverPhysics`: Nachlauf höchstens 1 | V: E4, P3, P8; Gegenbeispiel mit `lunar_rover_faulty_return.xml` | MC `__main_region_exploring_react` | S: alle, besonders S3, S12. T: `test_faulty_controllers_fail_the_scenario` | V erfüllt, S bestanden |
| R8 | SC: `INIT` / `OPERATIONAL → EMERGENCY_STOP` bei `watchdog_counter >= WATCHDOG_TIMEOUT`; `tick` zählt hoch | V: E6, P5, P6; Gegenbeispiel mit `lunar_rover_faulty.xml` | SC `__main_region_init_react`, `__main_region_operational_react`, `raise_tick` | S: S4, S5, S7, S8, S9, S11. T: `test_watchdog_boundary`, `test_timing_boundary_variants_s6_s7_s8` | V erfüllt, S bestanden |
| R9 | SC: Heartbeat bei `watchdog_counter < WATCHDOG_TIMEOUT` angenommen, Zähler auf 0 | V: E6, E7, P6, P7 | SC `__main_region_init_react`, `__main_region_operational_react` | S: S6, S7, S8 und alle mit rechtzeitigen Heartbeats. T: `test_watchdog_boundary` | V erfüllt, S bestanden |
| R10 | ganzer Ablauf; `ClockAndHeartbeat`: rechtzeitige Heartbeats, A8 | V: E7, E8, N1, P7. B: längere Wartezeiten ([verification.md](verification.md)) | MC und SC `raise_step` | S: S1, S2, S3, S6, S12, S13 | V erfüllt mit A8, S bestanden (Ankunft innerhalb von 20 s) |
| R11 | MC: Fahrwunsch `MANUAL` genau in `EXPLORING`; `arbitrate()` | V: E2 | MC `__main_region_idle_react` (setzt `MANUAL`), `__main_region_exploring_react`; `arbitrate()` | S: alle. T: `test_arbitrate_truth_table` | V erfüllt, S bestanden |
| R12 | MC: Wechsel bei `battery <= distance + BATTERY_RESERVE + 1`; `RoverPhysics`: drei Bewegungsregeln | V: E5, P8, P9, P10; Gegenbeispiel mit `lunar_rover_faulty_return.xml` | MC `__main_region_exploring_react` | S: alle, besonders S3, S13. T: `test_faulty_controllers_fail_the_scenario` | V erfüllt, S bestanden |

E1 (keine Verklemmung) gilt für alle Anforderungen. Für jede Anforderung gibt es also eine Eigenschaft am Modell und
mindestens ein bestandenes Szenario mit dem generierten Code.

Was die Tabelle nicht zeigt:

- Die Verifikation gilt für das UPPAAL-Modell, nicht direkt für den generierten Code. Dass beide dasselbe tun, zeigen
  Tests ([codegen.md](codegen.md)): gleiche Zustände und Wechsel, jeder Schritt der Missionssteuerung für alle
  Messwerte, 1024 Heartbeat-Muster und 500 zufällige Eingabefolgen. Das ist kein Beweis.
- Die Simulation zeigt nur die 13 Läufe bis Sekunde 20, ohne Nachlauf und ohne Versatz beim Runden.
- R7, R10 und R12 hängen an Annahmen über die Umgebung: A1 bis A7, für R10 zusätzlich A8. Ob die 3D-Welt sie
  einhält, ist nicht geprüft. Auch die Wegeinheit von 40 m ist nur geschätzt ([assumptions.md](assumptions.md)).

## Modelländerung: `WATCHDOG_TIMEOUT` von 3 auf 4

`make model-change-demo` geht die ganze Kette in einem temporären Verzeichnis durch: Modell ändern, mit UPPAAL
prüfen, Code neu erzeugen, Szenarien laufen lassen, vergleichen. Die Schritte im Einzelnen stehen in
[simulation.md](simulation.md), das vollständige Protokoll in [`results/model-change.log`](../results/model-change.log).

### Erwartung vor dem Lauf

In Stufe 05 wurden die Auswirkungen erst nach dem Lauf aufgeschrieben, als Beobachtung. Geprüft wurden damals nur
R1 bis R12. Für Stufe 06 haben wir die Erwartungen für alle sieben betroffenen Szenarien vor dem neuen Lauf
festgelegt (`MODEL_CHANGE_SCENARIOS` in [`simulation/scenarios.py`](../simulation/scenarios.py)): Zustandswechsel,
Messwerte, Zählerstände und Endzustand. Hergeleitet sind sie von Hand aus dem Takt in
[interfaces.md](interfaces.md): Die Notabschaltung kommt 4 s nach dem letzten angenommenen Heartbeat, und ein
Heartbeat 3 s nach dem letzten wird jetzt angenommen. Die Beobachtungen aus Stufe 05 kannten wir dabei. Völlig
unabhängig von ihnen sind die Erwartungen deshalb nicht.

Zwei Tests stellen sicher, dass die Erwartungen etwas prüfen: Mit dem unveränderten Code (3 s) erfüllt keines der
sieben Szenarien sie (`test_model_change_expectations_reject_the_baseline_controllers`), mit einem Timeout von 4 s
alle (`test_model_change_expectations_fit_a_4_s_watchdog`).

### Erwartet und beobachtet

Neuer Lauf vom 2026-12-04 (UPPAAL 5.0.0, itemis CREATE 5.6.3), mit dem neu erzeugten Code. Die Spalte „3 s“ ist der
unveränderte Code im selben Lauf.

| Szenario | 3 s | Erwartet mit 4 s | Beobachtet mit 4 s |
|---|---|---|---|
| S4 | Notabschaltung in Sekunde 9 bei Abstand 1 | Notabschaltung und Ankunft in Sekunde 10; `COMPLETED` / `EMERGENCY_STOP`, 0, 2 | wie erwartet |
| S5 | Rückfahrt und Notabschaltung in Sekunde 7; Abstand 3, Akku 5 | Notabschaltung in Sekunde 8 nach einer Sekunde Rückfahrt; `RETURNING` / `EMERGENCY_STOP`, 2, 4 | wie erwartet |
| S6 | Heartbeat nach 2 s angenommen | unverändert; Zähler 2 in Sekunde 4, 1 in Sekunde 5 | wie erwartet |
| S7 | Heartbeat nach 3 s zu spät, Notabschaltung in Sekunde 5 | Heartbeat nach 3 s angenommen, Ablauf wie S1; `COMPLETED` / `OPERATIONAL`, 0, 2 | wie erwartet |
| S8 | Notabschaltung in Sekunde 5 bei Abstand 1 | Notabschaltung in Sekunde 6 bei Abstand 2, Akku 6; Zähler 4 | wie erwartet |
| S9 | Notabschaltung in Sekunde 3 | Notabschaltung in Sekunde 4, der Rover bewegt sich nie | wie erwartet |
| S11 | Ankunft und Notabschaltung in Sekunde 10 | Ankunft in Sekunde 10, Notabschaltung in Sekunde 11 | wie erwartet |

Mit 4 s rücken die Grenzfälle um eine Sekunde: S7 liegt jetzt vor der Grenze, S8 genau daran.

### Was sich sonst nicht ändert

- Modelle: Im UPPAAL-Modell und im Statechart der Sicherheitssteuerung ändert sich je genau eine Zeile, und darin
  nur der Wert des Timeouts.
- Verifikation: E1 bis E8 und P1 bis P10 sind auch mit 4 s erfüllt, N1 ist wie vorher nicht erfüllt.
- Code: `mission_controller.py` bleibt Byte für Byte gleich. In `safety_controller.py` ändert sich nur
  `self.WATCHDOG_TIMEOUT = 3` zu `self.WATCHDOG_TIMEOUT = 4`. Jeder andere Unterschied ließe die Vorführung
  scheitern.
- Nicht betroffene Szenarien: S1, S2, S3, S10, S12 und S13 ergeben mit dem neuen Code Sekunde für Sekunde dasselbe
  Protokoll wie vorher und bestehen alle Prüfungen.
- Rückkehr zum Ausgangsstand: Die sieben Ausgangsdateien (beide Modelle, Generatormodell, Abfragen, beide
  generierten Dateien) haben nach dem Lauf dieselben SHA-256-Werte wie vorher, und das temporäre Verzeichnis ist
  gelöscht. `git status` zeigt danach keine Änderung in `models/`, `generated/` und `verification/`.

## Regressionslauf

Am 2026-12-04 nacheinander ausgeführt:

| Befehl | Ergebnis |
|---|---|
| `make check-model` | Modell fehlerfrei eingelesen |
| `make verify` | 19 von 19 Ergebnissen wie erwartet; beide Fehlervarianten verletzen genau die erwarteten Eigenschaften |
| `make generate` | `generated/` Byte für Byte gleich wie vorher |
| `make simulate` | 13 von 13 Szenarien bestanden |
| `make model-change-demo` | bestanden |
| `make test` | 217 Tests bestanden, keiner übersprungen |

## Grenzen

- Die Validierung zeigt das Verhalten des Modells und des generierten Codes, nicht das des Rovers in der 3D-Welt.
  Die Integrationstests dort ([assumptions.md](assumptions.md)) sind noch offen.
- Die Prüfung in `simulation/scenarios.py` schreibt die Akzeptanzkriterien ein zweites Mal auf. Ein Fehler, der in
  Anforderung und Prüfung gleich steckt, fiele nicht auf.
- Die Szenarien decken nur die einfachste Umgebung ab. Nachlauf und Versatz beim Runden prüft allein die
  Verifikation am Modell.
- Die Erwartungen für die Modelländerung sind von Hand hergeleitet und nicht völlig unabhängig von den Beobachtungen
  aus Stufe 05 (siehe oben).

## Reproduzieren

Voraussetzungen wie in der README: Python-Umgebung (`make setup`), `verifyta` mit Lizenz für die Verifikation,
itemis CREATE für Generierung und Modelländerung.

```sh
make check-model         # Modell einlesen
make verify              # 19 Abfragen am Modell und an zwei Fehlervarianten (etwa 1 Minute)
make generate            # Code neu erzeugen; danach zeigt git status keine Änderung in generated/
make simulate            # S1 bis S13 -> results/simulation.log, results/simulation.json
make model-change-demo   # Timeout 3 -> 4 über die ganze Kette -> results/model-change.log
make test                # alle Tests, auch die Zuordnungstabelle auf dieser Seite
```
