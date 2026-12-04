# 5. Simulation und Validierung

Im letzten Schritt stecken wir unseren unveränderten, automatisch generierten Python-Code in eine selbst geschriebene Simulationsumgebung ([`simulation/runtime.py`](../simulation/runtime.py), [`simulation/scenarios.py`](../simulation/scenarios.py)). In jeder Sekunde füttert die Umgebung die Steuerung mit Sensordaten, erhält deren Antriebsbefehl zurück und bewegt den Rover danach tatsächlich weiter – ein geschlossener Regelkreis.

Alle Szenarien lassen sich jederzeit mit `make simulate` reproduzierbar ausführen; die vollständigen Sekunde-für-Sekunde-Protokolle stehen in [`results/simulation.log`](../results/simulation.log) und [`results/simulation.json`](../results/simulation.json).

## Wie der Simulator funktioniert

**Simulationszeit statt echter Wartezeit:**
Die Simulation rechnet in **diskreten ganzen Sekunden** (Sekunde `0` bis `20`). Es gibt keine echte Systemuhr, keine Wartezeiten und keinen Zufall (ein *Seed* ist daher nicht nötig). Alle 13 Szenarien laufen in wenigen Millisekunden durch und liefern auf jedem Rechner exakt dasselbe Ergebnis.

**Wie Befehle den simulierten Rover bewegen:**
Jede Sekunde ruft die Simulation die generierten Controller auf, bestimmt über `arbitrate(...)` den Antriebsbefehl und führt ihn für diese eine Sekunde aus – in der nächsten Sekunde misst die Steuerung dann die geänderten Werte:

| Antriebsbefehl | Wirkung in dieser Sekunde |
|---|---|
| `STOP` | Rover steht; Akku und Abstand bleiben unverändert. |
| `MANUAL` + Fahrer `HALT` | Rover steht; Akku und Abstand bleiben unverändert. |
| `MANUAL` + Fahrer `WEG` | Akku `−1`, Abstand `+1`. |
| `MANUAL` + Fahrer `HIN` | Akku `−1`, Abstand `−1` *(an der Basis bleibt der Rover stehen)*. |
| `RETURN` | Rover fährt unabhängig vom Fahrer zurück: Akku `−1`, Abstand `−1` bis Abstand `0`. |

Mit leerem Akku (`0`) bewegt sich der Rover nicht. Heartbeats kommen ab Sekunde `1` jede Sekunde an – außer dort, wo ein Szenario gezielt einen Ausfall einbaut.

**Bewusste Vereinfachungen:**
Der Simulator nutzt bewusst die einfachste Schritt-Physik: keine 2D-Koordinaten, keine Bremskurven, kein Ausrollen und keinen Rundungsversatz (Akku und Abstand ändern sich immer in derselben Sekunde). Wichtig für ehrliche Tests: Die Umgebung begrenzt weder Abstand noch Akku künstlich – würde der generierte Code zu spät umkehren, stiege der Abstand tatsächlich über `4` hinaus und die automatischen Prüfungen würden sofort fehlschlagen.

## Ergebnisse der Testszenarien

Jedes Szenario startet vor Sekunde `0` im sicheren Einschaltzustand (Abstand `0`, `IDLE` / `INIT`, Watchdog `0`, Antrieb `STOP`) und läuft über `20` Sekunden mit den festen Parametern aus Kapitel 1 (Gebietsrand `4`, Reserve `1`, Timeout `3` s). Automatische Prüfregeln (*Assertions*) in [`simulation/scenarios.py`](../simulation/scenarios.py) kontrollieren für jede einzelne Sekunde alle Zustandswechsel, Messwerte und Anforderungen.

### Die vier Pflichtszenarien im Überblick

#### 1. Normalbetrieb (`S1`)
*Ausgangslage:* Startakku `10`, keine Heartbeat-Ausfälle; der Fahrer fährt erst weg (`s 0–2 WEG`), hält kurz (`s 3 HALT`), fährt ein Stück zurück (`s 4 HIN`) und danach wieder weg (`ab s 5 WEG`).

Im Auszug aus [`results/simulation.log`](../results/simulation.log) (Sekunden `0` bis `10`; danach bleibt der Rover bis Sekunde `20` stehen) sieht man den kompletten Ablauf direkt an den Messwerten:

| Sek. | Heartbeat | Fahrer | Akku | Abstand | Mission | Safety | Befehl | Was passiert? |
|---|---|---|---|---|---|---|---|---|
| `0` | nein | `WEG` | `10` | `0` | `EXPLORING` | `INIT` | **`STOP`** | Mission startet, aber noch kein Heartbeat → steht |
| `1` | ja | `WEG` | `10` | `0` | `EXPLORING` | `OPERATIONAL` | **`MANUAL`** | Erster Heartbeat → Freigabe, Rover fährt los |
| `2` | ja | `WEG` | `9` | `1` | `EXPLORING` | `OPERATIONAL` | `MANUAL` | Fährt weiter weg |
| `3` | ja | `HALT` | `8` | `2` | `EXPLORING` | `OPERATIONAL` | `MANUAL` | Fahrer hält an |
| `4` | ja | `HIN` | `8` | `2` | `EXPLORING` | `OPERATIONAL` | `MANUAL` | Fahrer lenkt kurz Richtung Basis |
| `5` | ja | `WEG` | `7` | `1` | `EXPLORING` | `OPERATIONAL` | `MANUAL` | Fährt wieder weg |
| `6` | ja | `WEG` | `6` | `2` | `EXPLORING` | `OPERATIONAL` | `MANUAL` | Fährt noch weiter weg |
| `7` | ja | `WEG` | `5` | `3` | **`RETURNING`** | `OPERATIONAL` | **`RETURN`** | `5 ≤ 3 + 2` → **Steuerung übernimmt!** (`WEG` ignoriert) |
| `8` | ja | `WEG` | `4` | `2` | `RETURNING` | `OPERATIONAL` | `RETURN` | Fährt automatisch zurück |
| `9` | ja | `WEG` | `3` | `1` | `RETURNING` | `OPERATIONAL` | `RETURN` | Weiter zurück |
| `10` | ja | `WEG` | **`2`** | **`0`** | **`COMPLETED`** | `OPERATIONAL` | **`STOP`** | Ankunft mit Reserve `2 ≥ 1` → „Mission erfüllt“ |

**Ergebnis:** Bestanden.

#### 2. Störfall 1 – Heartbeat-Ausfall auf der Rückfahrt (`S4`)
*Aufbau:* Wie `S1`, aber die Heartbeats in den Sekunden `7` bis `11` fallen aus (letzter gültiger Heartbeat in Sekunde `6`).
*Erwartet & beobachtet:* Genau `3` Sekunden später – in Sekunde `9` bei Abstand `1` und Akku `3` – löst die Sicherheitssteuerung `EMERGENCY_STOP` aus und setzt den Antrieb auf `STOP`. Die ab Sekunde `12` wieder eintreffenden Heartbeats werden wie gefordert ignoriert; der Rover fährt nicht wieder an. **Bestanden.**

#### 3. Störfall 2 – Fahrer steuert gegen Energie- und Gebietsgrenze (`S2`, `S12`) & gleichzeitiges Timeout (`S5`)
*Aufbau:* Der Fahrer hält dauerhaft `WEG` gedrückt – einmal mit knappem Startakku `6` (`S2`), einmal mit reichlich Startakku `20` (`S12`). Ergänzend fällt in `S5` der Heartbeat ab Sekunde `5` so aus, dass das Timeout exakt in Sekunde `7` mit dem Beginn der Rückfahrt zusammenfällt.
*Erwartet & beobachtet:* Genau beim Erreichen der Energiegrenze (`S2`: Sekunde `3`, Abstand `2`, Akku `4`) bzw. des Gebietsrands (`S12`: Sekunde `5`, Abstand `4`, Akku `16`) übernimmt die Missionssteuerung selbstständig, ignoriert den Fahrer und bringt den Rover sicher zurück. In `S5` gewinnt in Sekunde `7` der Vorrang der Sicherheitssteuerung und erzwingt `STOP`. **Alle bestanden.**

#### 4. Zeitlicher Grenzfall – Heartbeat vor, genau an und nach der 3-Sekunden-Grenze (`S6`, `S7`, `S8`)
*Aufbau & Begründung:* In allen drei Varianten (sonst wie `S1`) kommt der letzte reguläre Heartbeat in Sekunde `2`; die 3-Sekunden-Frist läuft also in Sekunde `5` ab. Weil unsere Zeitauflösung ganze Sekunden beträgt, testen die drei Varianten exakt `1 s` davor (`s 4`), genau an der Grenze (`s 5`) und `1 s` danach (`s 6`):

| Variante | s 2 | s 3 | s 4 | s 5 *(Grenze: 3 s)* | s 6 | Erwartetes & beobachtetes Ergebnis |
|---|---|---|---|---|---|---|
| **`S6` (1 s davor)** | HB | fehlt | **HB** *(nach 2 s)* | HB | HB | Einzelner Aussetzer erlaubt → Watchdog auf `0`, **Mission erfüllt** |
| **`S7` (genau an Grenze)** | HB | fehlt | fehlt | **HB** *(nach 3 s)* | HB | Timeout gewinnt aus Sicherheitsgründen → **`EMERGENCY_STOP` in s 5**, Signal verworfen |
| **`S8` (1 s danach)** | HB | fehlt | fehlt | fehlt | **HB** *(nach 4 s)* | Bereits in s 5 **`EMERGENCY_STOP`**, Signal in s 6 wirkungslos |

**Alle drei Varianten bestanden.**

### Alle 13 Szenarien auf einen Blick

Zusätzlich zu den vier Pflichtszenarien decken weitere Läufe die übrigen Grenzfälle ab (beide Rückkehrgründe zugleich, gar kein Heartbeat ab Start, minimaler Startakku sowie gleichzeitige Ankunft und Notabschaltung). Alle 13 Szenarien bestehen *(Stand 2026-12-04, Python 3.14.2)*:

| ID | Szenario | Pflicht? | Startakku | Eingabe / Störung | Endzustand in Sekunde 20 (Mission / Safety, Abstand, Akku) | Status |
|---|---|---|---|---|---|---|
| **S1** | Normalbetrieb | Pflicht 1 | `10` | gemischte Fahrt, keine Ausfälle | `COMPLETED` / `OPERATIONAL`, `0`, `2` (Rückfahrt s 7, Ankunft s 10) | **bestanden** |
| **S2** | Fahrer will zu weit (Energie) | Pflicht 3 | `6` | dauerhaft `WEG`, keine Ausfälle | `COMPLETED` / `OPERATIONAL`, `0`, `2` (Rückfahrt s 3, Ankunft s 5) | **bestanden** |
| **S3** | Energie- & Gebietsgrenze zugleich | – | `9` | dauerhaft `WEG`, keine Ausfälle | `COMPLETED` / `OPERATIONAL`, `0`, `1` (genau eine Umkehr s 5, Ankunft s 9) | **bestanden** |
| **S4** | Heartbeat-Ausfall auf Rückfahrt | Pflicht 2 | `10` | wie S1, Ausfall s 7–11 | `RETURNING` / `EMERGENCY_STOP`, `1`, `3` (Notstopp s 9) | **bestanden** |
| **S5** | Rückfahrt & Timeout gleichzeitig | Pflicht 3 | `10` | wie S1, Ausfall ab s 5 | `RETURNING` / `EMERGENCY_STOP`, `3`, `5` (beides s 7 → `STOP`) | **bestanden** |
| **S6** | Timeout-Grenze: 1 s davor | Pflicht 4 | `10` | wie S1, Ausfall nur s 3 | `COMPLETED` / `OPERATIONAL`, `0`, `2` (HB in s 4 angenommen) | **bestanden** |
| **S7** | Timeout-Grenze: genau daran | Pflicht 4 | `10` | wie S1, Ausfall s 3–4 | `EXPLORING` / `EMERGENCY_STOP`, `1`, `7` (HB in s 5 zu spät) | **bestanden** |
| **S8** | Timeout-Grenze: 1 s danach | Pflicht 4 | `10` | wie S1, Ausfall s 3–5 | `EXPLORING` / `EMERGENCY_STOP`, `1`, `7` (Notstopp s 5, HB s 6 ignoriert) | **bestanden** |
| **S9** | Kein Heartbeat ab Start | – | `10` | wie S1, Ausfall s 1–20 | `EXPLORING` / `EMERGENCY_STOP`, `0`, `10` (bewegt sich nie, Notstopp s 3) | **bestanden** |
| **S10** | Startakku zu niedrig | – | `2` | wie S1, keine Ausfälle | `IDLE` / `OPERATIONAL`, `0`, `2` (startet nicht trotz Freigabe) | **bestanden** |
| **S11** | Ankunft & Timeout gleichzeitig | – | `10` | wie S1, Ausfall ab s 8 | `COMPLETED` / `EMERGENCY_STOP`, `0`, `2` (beides s 10, dauerhaft Halt) | **bestanden** |
| **S12** | Fahrer will Gebiet verlassen | Pflicht 3 | `20` | dauerhaft `WEG`, keine Ausfälle | `COMPLETED` / `OPERATIONAL`, `0`, `12` (Rückfahrt bei Abstand 4 in s 5) | **bestanden** |
| **S13** | Kleinster erlaubter Startakku | – | `3` | dauerhaft `WEG`, keine Ausfälle | `COMPLETED` / `OPERATIONAL`, `0`, `1` (Start s 0, Rückfahrt s 2, Ankunft s 3) | **bestanden** |

## Praxistest der Entwicklungskette: Timeout von 3 auf 4 Sekunden ändern

Stell dir vor, im Betrieb stellt sich heraus, dass `3` Sekunden Heartbeat-Frist zu knapp sind und stattdessen `4` Sekunden erlaubt sein sollen. Genau an so einer kleinen Änderung testen wir, ob unsere gesamte Kette wirklich durchgängig funktioniert – ohne eine einzige Zeile Python-Code von Hand anzufassen.

Der Befehl `make model-change-demo` führt alle vier Schritte automatisch in einem temporären Ordner aus, sodass der Basisstand im Repository unangetastet bleibt (vollständiges Protokoll in [`results/model-change.log`](../results/model-change.log)):

1. **Modell ändern:** Im UPPAAL-Modell und im Statechart `safety_controller.ysc` ändert sich jeweils exakt eine Zeile (`WATCHDOG_TIMEOUT` von `3` auf `4`).
2. **Neu verifizieren:** UPPAAL prüft alle Eigenschaften (`E1`–`E8`, `P1`–`P10`) erneut – alle bestehen, und die Gegenprobe `N1` schlägt weiterhin wie erwartet fehl.
3. **Code neu generieren:** itemis CREATE erzeugt beide Python-Dateien neu. `mission_controller.py` bleibt Byte für Byte identisch; in `safety_controller.py` ändert sich exakt eine Zeile (`self.WATCHDOG_TIMEOUT = 3` → `4`).
4. **Szenarien wiederholen:** Die `6` nicht betroffenen Szenarien (`S1–S3`, `S10`, `S12`, `S13`) liefern Sekunde für Sekunde identische Protokolle. Bei den `7` betroffenen Szenarien treffen alle vorab berechneten Erwartungen exakt ein:

| Szenario | Basisstand (Timeout 3 s) | Erwartet & beobachtet mit Timeout 4 s |
|---|---|---|
| **S4** | Notabschaltung in s 9 bei Abstand `1` | Notabschaltung erst in s 10 – der Rover erreicht in dieser Sekunde noch die Basis (`COMPLETED` / `EMERGENCY_STOP`, Abstand `0`, Akku `2`) |
| **S5** | Rückfahrt & Notabschaltung in s 7 (Abstand `3`) | Notabschaltung erst in s 8 nach einer Sekunde Rückfahrt (Abstand `2`, Akku `4`) |
| **S6** | Heartbeat nach `2` s angenommen | unverändert (Mission erfolgreich abgeschlossen) |
| **S7** | Heartbeat nach `3` s zu spät → Notstopp s 5 | Heartbeat nach `3` s wird nun angenommen → kein Notstopp, Mission erfolgreich abgeschlossen |
| **S8** | Notabschaltung in s 5 bei Abstand `1` | Notabschaltung erst in s 6 bei Abstand `2`, Akku `6` (`S8` liegt nun genau an der neuen 4-s-Grenze) |
| **S9** | Notabschaltung in s 3 | Notabschaltung erst in s 4; Rover bewegt sich weiterhin nie |
| **S11** | Ankunft & Notabschaltung in s 10 | Ankunft in s 10, Notabschaltung erst eine Sekunde später in s 11 |

## Nachvollziehbarkeit: Wo steckt welche Anforderung?

Die folgende Zuordnungstabelle verknüpft jede Anforderung aus [Kapitel 1](01_use_case_und_anforderungen.md) mit dem Modell, der formalen Prüfung, dem erzeugten Code und den Testszenarien (`E1` Deadlock-Freiheit gilt dabei übergreifend für alle).

*Hinweis zu den Funktionsnamen in der Spalte „Codebezug“:* Die etwas sperrigen Namen wie `__main_region_exploring_react` vergibt der Codegenerator von itemis CREATE automatisch – sie stehen schlicht für die Reaktionsfunktion des jeweiligen Zustands (`IDLE`, `EXPLORING`, `RETURNING`, `INIT`, `OPERATIONAL`).

| Anforderung | Modellstelle | Eigenschaft (UPPAAL) | Codebezug (`generated/` bzw. Integration) | Szenario |
|---|---|---|---|---|
| **R1** | `MissionController`: `IDLE → EXPLORING` (Startakku `≥ 3`) | `E3` (inkl. `P1`); Akku steigt nie | `MissionController.__main_region_idle_react` | S1, S10, S13 |
| **R2** | `MissionController`: `EXPLORING → RETURNING` (Energie/Rand) | `E3` (`P2`, `P3`); kein Weg zurück | `MissionController.__main_region_exploring_react` | S1, S2, S3, S5, S12, S13 |
| **R3** | `MissionController`: `RETURNING → COMPLETED` (Abstand `0`) | `E3`; `COMPLETED` ohne Ausgang | `MissionController.__main_region_returning_react` | S1, S2, S3, S11, S12, S13 |
| **R4** | `ClockAndHeartbeat`: `arbitrate()` | `E2` (+ Gegenbeispiel Fehlervariante 1) | `arbitrate()` in `simulation/controllers.py` | alle (S1–S13) |
| **R5** | `SafetyController`: Start in `INIT`; `INIT → OPERATIONAL` | `E2` (`P4`) | `SafetyController.__main_region_init_react` | alle, bes. S9 |
| **R6** | `SafetyController`: Endzustand `EMERGENCY_STOP` ohne Ausgang | `E2` (`P5`); kein Ausgang | `SafetyController` (keine Reaktion in `EMERGENCY_STOP`) | S4, S5, S7, S8, S9, S11 |
| **R7** | `MissionController`: Umkehr ab Abstand `4`; `RoverPhysics`: Ausrollen `≤ 1` | `E4` (`P8` + Gegenbeispiel Fehlervariante 2) | `MissionController.__main_region_exploring_react` | alle, bes. S3, S12 |
| **R8** | `SafetyController`: Übergang nach `EMERGENCY_STOP` ab Zähler `3`; `tick` | `E6` (`P6` + Gegenbeispiel Fehlervariante 1) | `SafetyController.__main_region_init_react`, `__main_region_operational_react`, `raise_tick` | S4, S5, S7, S8, S9, S11 |
| **R9** | `SafetyController`: Heartbeat-Annahme bei Zähler `< 3`, Reset auf `0` | `E6`, `E7` (`P6`, `P7`) | `SafetyController.__main_region_init_react`, `__main_region_operational_react` | S6, S7, S8 und alle Normalabläufe |
| **R10** | Gesamtsystem unter Normalbedingungen (rechtzeitige HB, Fortschritt) | `E7`, `E8` (Gegenprobe `N1`) | `MissionController.raise_step`, `SafetyController.raise_step` | S1, S2, S3, S6, S12, S13 |
| **R11** | `MissionController`: `MANUAL` nur in `EXPLORING`; `arbitrate()` | `E2` | `MissionController.__main_region_idle_react`, `__main_region_exploring_react`; `arbitrate()` | alle (S1–S13) |
| **R12** | `MissionController`: Umkehr ab `Akku ≤ Abstand + 2`; `RoverPhysics` | `E5` (`P8–P10` + Gegenbeispiel Fehlervariante 2) | `MissionController.__main_region_exploring_react` | alle, bes. S3, S13 |

**Abgrenzung von Verifikation und Simulation:**
Alle zwölf Anforderungen sind sowohl am UPPAAL-Modell formal geprüft (inklusive Ausrollen, Rundung und aller möglichen Eingabefolgen) als auch am generierten Python-Code in der Simulation getestet. Beide Verfahren ergänzen sich, behalten aber klare Grenzen: Die Verifikation gilt für das *Modell* unter den Umgebungsannahmen aus Kapitel 1; die Simulation prüft den *generierten Code*, aber nur in `13` festen, vereinfachten Abläufen ohne Ausrollen. Die Brücke dazwischen bilden die `82` automatischen Vergleichstests aus [Kapitel 4](04_codegenerierung.md).

## Grenzen und alles selbst ausführen

- **Keine reale Hardware:** Eine Ausführung auf einem physischen Roboter wurde nicht durchgeführt (laut Aufgabenstellung freiwillig).
- **Alles lokal reproduzieren:** Die gesamte Entwicklungskette lässt sich über Make-Befehle direkt im Repository nachvollziehen *(Gesamtlauf vom 2026-12-04: alle Prüfungen und **217 automatische Tests** bestanden)*:

```sh
make check-model        # UPPAAL-Modell einlesen und auf Syntax-/Typfehler prüfen
make verify             # Formale Verifikation (Hauptmodell + beide Fehlervarianten)
make generate           # Code aus den itemis-Statecharts neu erzeugen
make simulate           # Alle 13 Simulationsszenarien ausführen -> results/simulation.{log,json}
make model-change-demo  # Modelländerung (Timeout 3 -> 4 s) durch die gesamte Kette -> results/model-change.log
make test               # Komplette automatische Testsuite (217 Tests)
```
