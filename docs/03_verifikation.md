# 3. Formale Verifikation

## Wozu überhaupt formale Verifikation?

Wenn man ein Programm normal testet, prüft man nur eine Handvoll ausgewählter Szenarien – eine unglückliche Kombination (z. B. ein bestimmter Startakku zusammen mit einem bestimmten Ausfallmuster) kann dabei leicht übersehen werden.

Mit dem Werkzeug **UPPAAL** gehen wir am Modell aus [Kapitel 2](02_architektur_und_modelle.md) einen Schritt weiter: UPPAAL probiert mathematisch **alle möglichen Abläufe** systematisch durch – jeden Startakku von `0` bis `100`, jedes denkbare Ausbleiben von Heartbeats und jede erlaubte Bewegung des Rovers. Meldet UPPAAL *„erfüllt“*, gibt es im Modell keinen einzigen Weg, der die Regel verletzt.

## Was wir am Modell bewiesen haben

Alle Prüfungen schauen immer im selben Moment jeder Sekunde nach: genau dann, wenn beide Steuerungen entschieden haben und der endgültige Antriebsbefehl feststeht (im UPPAAL-Modell heißt dieser Prüfpunkt `EXECUTE`). Eine Zeiteinheit im Modell entspricht genau **1 Sekunde**.

| ID | Art der Eigenschaft | Anforderung | Was bewiesen wurde | Notwendige Annahmen | Ergebnis |
|---|---|---|---|---|---|
| **E1** | Deadlock-Freiheit | alle | Das System hängt sich nie auf (*Deadlock* = ein Zustand, aus dem gar kein Schritt mehr möglich ist). Missionsende und Notabschaltung sind keine Deadlocks, weil der 1-s-Takt der Umgebung einfach weiterläuft. | keine (gilt für alle Läufe) | **erfüllt** |
| **E2** | Sicherheit (Vorrang & Freigabe) | R4, R5, R6, R11 | Ohne Freigabe geht immer `STOP` an den Antrieb, mit Freigabe genau der Wunsch der Missionssteuerung. Frei fahren darf der Fahrer nur in `EXPLORING` mit Freigabe. Vor dem ersten Heartbeat steht der Rover an der Basis. | keine (gilt für alle Läufe) | **erfüllt** |
| **E3** | Missionsablauf | R1, R2, R3 | Die Missionssteuerung ist immer im richtigen Zustand: Start erst ab Akku `3`, rechtzeitige Umkehr, auf der Rückfahrt immer `RETURN`, am Ende `STOP` bei Abstand `0`. | keine (gilt für alle Läufe) | **erfüllt** |
| **E4** | Sicherheit (Gebietsgrenze) | R7 | Der Rover verlässt das erlaubte Gebiet nie – der Abstand zur Basis ist in keiner Sekunde größer als `4` (obwohl das Modell bis `5` zulässt). | Fahr- und Bremsannahmen aus Kapitel 1 | **erfüllt** |
| **E5** | Sicherheit (Akkureserve) | R12 | Nach dem Missionsstart reicht der Akku unterwegs immer mindestens für den aktuellen Abstand, und bei der Ankunft in der Basiszone bleibt mindestens `1` Energieeinheit übrig. | Fahr-, Verbrauchs- und Rundungsannahmen aus Kapitel 1 | **erfüllt** |
| **E6** | Zeitbeschränkt (3-s-Frist) | R8, R9 | Genau **3 Sekunden** nach dem letzten gültigen Heartbeat (bzw. dem Einschalten) greift die Notabschaltung und der Antrieb erhält `STOP` – nicht früher und nicht später. | keine (gilt für alle Läufe) | **erfüllt** |
| **E7** | Kein Fehlalarm im Normalbetrieb | R9, R10 | Kommen alle Heartbeats rechtzeitig (höchstens `2` s Pause), gibt es nie eine Notabschaltung, und auf der Rückfahrt bleibt der Antrieb dauerhaft auf `RETURN`. | rechtzeitige Heartbeats (`heartbeats_timely`) | **erfüllt** |
| **E8** | Fortschritt (Ankunft) | R10 | Nach Beginn der Rückfahrt erreicht der Rover irgendwann garantiert das Missionsende „Mission erfüllt“ (`COMPLETED`). | rechtzeitige Heartbeats + der Rover kommt auf dem Rückweg voran (`progress_assumed`) | **erfüllt** |

*Hinweis zu dauerhaften Endzuständen (R3 und R6):* Dass der Rover nach `COMPLETED` oder `EMERGENCY_STOP` nicht wieder losfährt, sieht man zusätzlich direkt am Aufbau der Automaten – aus beiden Zuständen führt kein einziger Pfeil mehr heraus.

### Zwei knifflige Fragen einfach erklärt

**1. Wie prüft UPPAAL die 3-Sekunden-Frist (`E6`), ohne sich selbst zu belügen?**
Wenn die Sicherheitssteuerung ihre eigene Uhr prüfen würde, könnte ein Bug in genau diesem Zähler unentdeckt bleiben. Deshalb läuft in der Umgebung (`ClockAndHeartbeat`) eine **unabhängige Prüfuhr** (`heartbeat_clock`) mit, die beim Einschalten und bei jedem rechtzeitigen Heartbeat auf `0` springt und die Sicherheitssteuerung gar nicht kennt:
- *Auslöser:* letzter rechtzeitiger Heartbeat (oder Einschalten in Sekunde `0`)
- *Ziel:* `EMERGENCY_STOP` aktiv **und** Antriebsbefehl `STOP`
- *Frist & Zeiteinheit:* genau `3` Sekunden (`1` Zeiteinheit = `1` Sekunde)

`E6` vergleicht dann beide Seiten in jeder Sekunde: Sind `3` Sekunden um, **muss** der Notstopp aktiv sein (nicht zu spät – auch ein verspäteter Heartbeat genau bei `3` s rettet nicht). Und umgekehrt: Ist der Notstopp aktiv, **müssen** wirklich `3` Sekunden vergangen sein (nicht zu früh).

**2. Warum braucht die Ankunft (`E8`) eine eigene Fortschrittsannahme?**
Stell dir vor, die Steuerung sendet zwar brav jede Sekunde `RETURN`, aber der simulierte Rover dürfte auf dem Rückweg unendlich lange auf der Stelle stehen bleiben. Dann würde er die Basis natürlich nie erreichen – obwohl die Steuerung keinen Fehler macht.

Genau das haben wir mit der Gegenprobe **`N1`** überprüft: Schaltet man diese Fortschrittsannahme im Modell ab (`not progress_assumed`), findet UPPAAL sofort so einen Endlos-Stillstand und meldet wie erwartet **„nicht erfüllt“**. Mit aktiver Annahme (`progress_assumed`) ist im Modell festgelegt, dass sich auf dem Rückweg jede Sekunde etwas tut (Abstand oder Akku sinkt). In der Realität dürfte der Rover auch langsamer fahren – solange er nur in endlicher Zeit vorankommt und die Zeit weiterläuft (jede Sekunde = `1` Zeiteinheit), kommt er sicher an, weil `E7` garantiert, dass der Befehl dauerhaft `RETURN` bleibt.

## Plausibilitätscheck: Passieren die kritischen Fälle im Modell überhaupt?

Eine Aussage wie *„Bei einem Heartbeat-Ausfall stoppt der Rover“* wäre wertlos, wenn das Modell gar keinen Ausfall zulassen würde – die Prüfung würde dann nur deshalb „erfüllt“ melden, weil der Fehler nie auftritt.

Deshalb haben wir mit **zehn Erreichbarkeitsprüfungen (`P1`–`P10`)** nachgewiesen, dass alle wichtigen Auslöser und knappen Grenzfälle im Modell wirklich vorkommen:

- **Start & Rückkehrgründe (`P1`–`P3`):** Zu niedriger Startakku trotz Fahrfreigabe (`P1`); Rückfahrt wegen knappem Akku mitten im Gebiet (`P2`); Rückfahrt direkt am Gebietsrand (`Abstand 4`) trotz reichlich Akku (`P3`).
- **Heartbeat & Notabschaltung (`P4`–`P7`):** Missionssteuerung will schon vor dem ersten Heartbeat losfahren (`P4`); Notabschaltung mitten in der Erkundung mit anschließendem Bremsen (`P5`); ein verspäteter Heartbeat genau nach `3` Sekunden (`P6`); ein einzelner erlaubter Aussetzer auf der Rückfahrt vom Gebietsrand (`P7`).
- **Knappe Grenzen (`P8`–`P10`):** Größtmögliches Ausrollen beim Bremsen/Wenden genau bis an den Gebietsrand (`P8`); der Rundungsversatz auf dem Rückweg, wenn der abgerundete Akku kurz eine Sekunde schneller fällt als der aufgerundete Abstand, sodass unterwegs kurz `Akku == Abstand` gilt (`P9`); und eine Ankunft an der Basis mit der kleinstmöglichen Reserve von genau `1` Energieeinheit (`P10`).

**Ergebnis:** Alle zehn Fälle `P1`–`P10` sind erreichbar. Zusammen mit `E8` beweist das insbesondere, dass der Rover tatsächlich bis zum Rand des Gebiets fährt und von dort sicher zur Basis zurückkehrt.

## Gegenprobe mit absichtlichen Bugs (Gegenbeispiele)

Unser Hauptmodell besteht alle Prüfungen fehlerfrei. Um zu zeigen, dass unsere Prüfregeln wirklich scharf sind und echte Fehler erwischen, haben wir zwei fehlerhafte Kopien des Modells gebaut und in jede absichtlich genau einen Bug eingebaut.

### Fehlervariante 1: Not-Aus-Prüfung in der Arbitrierung vergessen

- **Datei & Protokoll:** [`models/uppaal/lunar_rover_faulty.xml`](../models/uppaal/lunar_rover_faulty.xml) → [`results/verification-faulty.log`](../results/verification-faulty.log)
- **Eingebauter Bug:** Die Funktion `arbitrate()` prüft `move_permitted` nicht mehr, sondern leitet den Wunsch der Missionssteuerung blind an den Antrieb weiter.
- **Was UPPAAL findet (`E2` und `E6` verletzt):**
  - *Verstoß gegen `E2` schon in Sekunde `0`:* Bei Startakku `3` wechselt die Missionssteuerung nach `EXPLORING` (`MANUAL`). Obwohl noch kein Heartbeat da ist (`safety = INIT`, `move_permitted = false`), bekommt der Antrieb sofort `MANUAL` statt `STOP`.
  - *Verstoß gegen `E6` in Sekunde `3`:* Bleibt der Heartbeat aus, schaltet `SafetyController` nach `3` Sekunden zwar korrekt in `EMERGENCY_STOP`, der Antrieb erhält aber weiter `MANUAL`:

| Sekunde | Heartbeat | Watchdog | `SafetyController` | `move_permitted` | Antriebsbefehl |
|---|---|---|---|---|---|
| `0` | nein | `0` | `INIT` | `false` | `MANUAL` *(Bug!)* |
| `1` | nein | `1` | `INIT` | `false` | `MANUAL` *(Bug!)* |
| `2` | nein | `2` | `INIT` | `false` | `MANUAL` *(Bug!)* |
| `3` | ja *(zu spät)* | `3` | **`EMERGENCY_STOP`** | `false` | **`MANUAL` statt `STOP` (E6 verletzt!)** |

- **Korrektur:** Baut man die Prüfung `if (permitted)` wieder ein (ohne Freigabe immer `STOP`), bestehen im Hauptmodell wieder alle Prüfungen.

### Fehlervariante 2: Missionssteuerung kehrt zu spät um

- **Datei & Protokoll:** [`models/uppaal/lunar_rover_faulty_return.xml`](../models/uppaal/lunar_rover_faulty_return.xml) → [`results/verification-faulty-return.log`](../results/verification-faulty-return.log)
- **Eingebauter Bug:** In der Rückkehrbedingung wurde der Puffer für den letzten Fahrschritt samt Ausrollen vergessen – die Umkehr startet erst bei `battery <= distance + 1` (statt `+ 2`) oder `distance > 4` (statt `>= 4`).
- **Was UPPAAL findet (`E3`, `E4` und `E5` verletzt):**
  - *Gebietsverstoß (`E4`):* Bei Startakku `6` fährt der Rover Schritt für Schritt weg; weil er bei Abstand `4` noch nicht umkehrt, erreicht er in Sekunde `6` **Abstand `5`** und verlässt das Gebiet.
  - *Reserveverstoß (`E5`):* Bei Startakku `3` fährt der Rover eine Sekunde zu lang frei und kommt in Sekunde `4` mit leerem Akku an der Basis an:

| Sekunde | Abstand | Akku | `MissionController` | Was passiert? |
|---|---|---|---|---|
| `0` | `0` | `3` | `EXPLORING` | Mission startet, wartet auf Heartbeat (`STOP`) |
| `1` | `0` | `3` | `EXPLORING` | Erster Heartbeat → freie Fahrt (`MANUAL`), Akku sinkt auf `2` |
| `2` | `0` | `2` | `EXPLORING` | Mit kaputter Regel (`2 ≤ 0 + 1` falsch) fährt er weiter → `Abstand 1, Akku 1` |
| `3` | `1` | `1` | `RETURNING` | Erst jetzt Rückfahrt (`RETURN`) – eine Sekunde zu spät |
| `4` | `0` | **`0`** | `COMPLETED` | **Ankunft mit Akku `0` statt Reserve `1` (E5 verletzt!)** |

- **Korrektur:** Mit den richtigen Schwellwerten (`battery <= distance + 2` bzw. `distance >= 4`) bestehen im Hauptmodell wieder alle Prüfungen. Das bestätigt gleichzeitig, dass unser Modell echte Gebiets- und Energieverstöße zuverlässig aufdecken kann.

## Was die Verifikation beweist – und was nicht

Die Verifikation beweist mathematisch, dass unsere **Steuerungslogik im UPPAAL-Modell** für alle möglichen Eingabefolgen funktioniert – unter der Voraussetzung, dass die Umgebung die Annahmen aus Kapitel 1 einhält. Ob der automatisch erzeugte Python-Code sich wirklich exakt genauso verhält, prüft UPPAAL dagegen nicht. Diese Lücke schließen wir in den nächsten beiden Kapiteln.

## Nachschlageteil: Werkzeugdaten und ausführbare Formeln

*Wer nur verstehen möchte, was geprüft wurde, hat oben bereits alles Wichtige gelesen. Dieser Abschnitt dokumentiert die exakten Daten und Formeln für die Nachvollziehbarkeit laut Aufgabenstellung.*

- **Werkzeug:** UPPAAL 5.0.0 (`rev. 714BA9DB36F49691`, June 2023), Kommandozeilenprüfer `verifyta`
- **Hauptmodell:** [`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml) (SHA-256: `1b1c991a…41c1aa9`)
- **Abfragedatei:** [`verification/lunar_rover.q`](../verification/lunar_rover.q) (SHA-256: `89ff8af0…85ba0aa`)
- **Ausführen:** `make verify` prüft das Hauptmodell und beide Fehlervarianten und schreibt die vollständigen Protokolle inklusive Gegenbeispiele nach [`results/verification.log`](../results/verification.log), [`results/verification-faulty.log`](../results/verification-faulty.log) und [`results/verification-faulty-return.log`](../results/verification-faulty-return.log). Alle Prüfläufe terminieren vollständig ohne Abbruch.

**Kurz-Legende für die UPPAAL-Formeln:**
- `A[] B` = *„B gilt immer“* (in jedem erreichbaren Zustand)
- `E<> B` = *„B ist erreichbar“* (für die Plausibilitätschecks `P1`–`P10` in `verification/lunar_rover.q`)
- `X --> Y` = *„immer wenn X gilt, folgt danach garantiert irgendwann Y“*
- `imply` = *„wenn …, dann …“*
- `clock_and_heartbeat.POWER_ON` / `.EXECUTE` = Einschaltzustand bzw. der feste Prüfpunkt jeder Sekunde nach der Arbitrierung
- `heartbeat_clock - step_clock` = ganze Sekunden seit dem letzten gültigen Heartbeat zu Beginn der laufenden Sekunde *(in `EXECUTE` laufen beide Uhren parallel um `0..1` weiter; durch die Differenz fällt die laufende Sekunde genau heraus)*
- `heartbeats_timely` / `progress_assumed` = Modell-Schalter für Normalbedingungen (rechtzeitige Heartbeats bzw. Fortschritt auf dem Rückweg)

```text
E1: A[] not deadlock

E2: A[] ((clock_and_heartbeat.POWER_ON or clock_and_heartbeat.EXECUTE) imply
         (safety_controller.OPERATIONAL imply move_permitted) and
         (not safety_controller.OPERATIONAL imply not move_permitted) and
         (move_permitted imply actuator_command == mission_request) and
         (not move_permitted imply actuator_command == STOP) and
         (actuator_command == MANUAL imply mission_controller.EXPLORING and move_permitted) and
         (mission_controller.EXPLORING and move_permitted imply actuator_command == MANUAL) and
         (safety_controller.INIT imply not heartbeat and rover_physics.STANDING and distance == 0))

E3: A[] (clock_and_heartbeat.EXECUTE imply
         (mission_controller.IDLE imply battery <= BATTERY_RESERVE + 1 and distance == 0 and mission_request == STOP) and
         (mission_controller.EXPLORING imply battery >= distance + BATTERY_RESERVE + 2 and distance < AREA_LIMIT and mission_request == MANUAL) and
         (mission_controller.RETURNING imply mission_request == RETURN) and
         (mission_controller.COMPLETED imply distance == 0 and mission_request == STOP))

E4: A[] (clock_and_heartbeat.EXECUTE imply distance <= AREA_LIMIT)

E5: A[] (clock_and_heartbeat.EXECUTE imply
         (not mission_controller.IDLE imply battery >= distance) and
         ((mission_controller.RETURNING or mission_controller.COMPLETED) and distance == 0 imply battery >= BATTERY_RESERVE))

E6: A[] (clock_and_heartbeat.EXECUTE imply
         (clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock >= WATCHDOG_TIMEOUT imply safety_controller.EMERGENCY_STOP and actuator_command == STOP) and
         (safety_controller.EMERGENCY_STOP imply clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock >= WATCHDOG_TIMEOUT))

E7: A[] (clock_and_heartbeat.heartbeats_timely imply
         not safety_controller.EMERGENCY_STOP and
         (clock_and_heartbeat.EXECUTE and mission_controller.RETURNING imply actuator_command == RETURN))

E8: (mission_controller.RETURNING and clock_and_heartbeat.heartbeats_timely and progress_assumed) --> mission_controller.COMPLETED

Gegenprobe ohne Fortschrittsannahme (erwartet nicht erfüllt):
N1: (mission_controller.RETURNING and clock_and_heartbeat.heartbeats_timely and not progress_assumed) --> mission_controller.COMPLETED
```
