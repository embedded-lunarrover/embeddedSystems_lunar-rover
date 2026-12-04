# Kernsimulation (V2)

Die Kernsimulation führt den generierten Steuerungscode in einer einfachen Umgebung aus. Die Umgebung liefert
jede Sekunde Akkustand, Abstand und Heartbeat, führt den Befehl an den Antrieb aus und protokolliert alles. Die
Entscheidungen trifft allein der generierte Code. So laufen die 13 Szenarien aus [scenarios.md](scenarios.md) mit
genau dem Code, der aus den Statecharts erzeugt wurde.

Die Protokolle stehen in [`results/simulation.log`](../results/simulation.log),
[`results/simulation.json`](../results/simulation.json) und
[`results/model-change.log`](../results/model-change.log).

## Aufbau

| Datei | Aufgabe |
|---|---|
| [`simulation/controllers.py`](../simulation/controllers.py) | Anbindung des generierten Codes und `arbitrate()` (aus Stufe 04, siehe [codegen.md](codegen.md)) |
| [`simulation/runtime.py`](../simulation/runtime.py) | Umgebung `RoverEnvironment` und der Takt von einer Sekunde (`run_simulation`) |
| [`simulation/scenarios.py`](../simulation/scenarios.py) | S1 bis S13 mit ihren Erwartungen und die Prüfung der Akzeptanzkriterien |
| [`simulation/run_scenarios.py`](../simulation/run_scenarios.py) | führt die Szenarien aus und schreibt die Protokolle (`make simulate`) |
| [`simulation/demo_model_change.py`](../simulation/demo_model_change.py) | Modelländerung über die ganze Kette (`make model-change-demo`) |

Aufbau, Namen und Protokollformat stammen aus der Simulation von V1. Geändert haben sich die Umgebung (Abstand
statt Position, Eingaben des Fahrers), die Befehle (`MANUAL` und `RETURN` statt `FORWARD` und `BACKWARD`) und die
Szenarien. Die Simulation braucht nur die Standardbibliothek von Python.

## Ablauf einer Sekunde

Die Zeit ist Simulationszeit in ganzen Sekunden von 0 bis 20. Es gibt keine Systemuhr und kein Warten; ein Lauf
dauert wenige Millisekunden und ergibt auf jedem Rechner dasselbe. Jede Sekunde läuft wie in
[interfaces.md](interfaces.md) beschrieben:

1. Messen: Akkustand, Abstand und Heartbeat dieser Sekunde lesen, dazu die Eingabe des Fahrers aus dem Szenario.
2. Rechnen: `mission.step(battery, distance)` und `safety.step(heartbeat)`. Das sind die generierten Klassen
   `MissionController` und `SafetyController`, unverändert aus [`generated/`](../generated) geladen.
3. Arbitrieren: `arbitrate(Fahrwunsch, Freigabe)` aus `controllers.py`. Danach wird die Sekunde protokolliert.
4. Ausführen: Die Umgebung führt den Befehl für die Sekunde aus.
5. Weiterzählen: `safety.tick()`, der Watchdog zählt eine Sekunde weiter.

MC und SC werden nacheinander aufgerufen. Das ändert nichts, weil keine die Ausgabe der anderen liest. Die
Simulation enthält keine Bedingung der Steuerungen: keine Akkugrenze, keinen Gebietsrand und keinen Timeout.
Ändert man das Modell und erzeugt den Code neu, ändert sich das Verhalten der Simulation ohne eine Zeile in
`simulation/`.

## Umgebung

Die Umgebung ist der einfachste Fall der Regeln aus [assumptions.md](assumptions.md): kein Nachlauf und kein
Versatz beim Runden. Akkustand und Abstand ändern sich in derselben Sekunde.

| Befehl | Wirkung in der Sekunde |
|---|---|
| `STOP` | Der Rover steht. Akkustand und Abstand bleiben gleich. |
| `MANUAL` mit `HALT` | Der Rover steht. |
| `MANUAL` mit `WEG` | Akkustand −1, Abstand +1 |
| `MANUAL` mit `HIN` | Akkustand −1, Abstand −1; an der Basis (Abstand 0) wie `HALT` |
| `RETURN` | Akkustand −1, Abstand −1, egal was der Fahrer eingibt; an der Basis steht der Rover |

Weitere Regeln:

- Beim Einschalten steht der Rover an der Basis (Abstand 0) mit dem Startakku des Szenarios.
- Mit leerem Akku fährt der Rover nicht.
- Heartbeats kommen in jeder Sekunde ab Sekunde 1, außer in den Sekunden, die das Szenario auslässt.
- Die Umgebung kennt weder den Gebietsrand noch die Reserve und begrenzt den Abstand nicht. Würde die Steuerung
  zu spät umkehren, stiege der Abstand über 4, und die Prüfung von R7 schlüge fehl.

Es gibt keine Koordinaten, keine Fahrphysik, keinen Bremsweg und keinen Zufall. Ein Seed ist deshalb nicht nötig.
Den Nachlauf und die Rundung deckt das UPPAAL-Modell ab, die echte Physik später die Integrationstests in der
3D-Welt.

## Szenarien

[`simulation/scenarios.py`](../simulation/scenarios.py) enthält S1 bis S13 so, wie sie in
[scenarios.md](scenarios.md) stehen: Startakku, Eingabe des Fahrers für jede Sekunde, ausgelassene Heartbeats,
erwartete Zustandswechsel, die Messwerte bei den genannten Ereignissen und den Endzustand. Jeder Lauf geht von
Sekunde 0 bis 20. Danach wird geprüft:

- der Einschaltzustand vor Sekunde 0;
- jeder Zustandswechsel von MC und SC genau in der erwarteten Sekunde, ohne weitere Wechsel;
- Akkustand und Abstand bei den Ereignissen aus [scenarios.md](scenarios.md);
- nach dem letzten Ereignis in jeder Sekunde `STOP`;
- der Endzustand in Sekunde 20;
- die Akzeptanzkriterien von R1 bis R12 aus [requirements.md](requirements.md) in jeder Sekunde.

Für die Prüfung verwendet `scenarios.py` die Werte aus [assumptions.md](assumptions.md), auch den Timeout von 3 s.
Sie liest nichts aus dem generierten Code. Für die Modelländerung bekommt sie den erwarteten Timeout von 4 s
ausdrücklich übergeben.

### Ergebnisse

Alle 13 Szenarien bestehen (Stand 2026-12-04, Python 3.14.6, `WATCHDOG_TIMEOUT = 3`). Die Zahlen sind die
Sekunden der Wechsel. Der Endzustand nennt MC / SC, Abstand und Akkustand in Sekunde 20.

| ID | Szenario | Wechsel der MC | Wechsel der SC | Endzustand | Ergebnis |
|---|---|---|---|---|---|
| S1 | Normalbetrieb | 0 `EXPLORING`, 7 `RETURNING`, 10 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 2 | bestanden |
| S2 | Fahrer will zu weit | 0 `EXPLORING`, 3 `RETURNING`, 5 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 2 | bestanden |
| S3 | Energiegrenze genau am Gebietsrand | 0 `EXPLORING`, 5 `RETURNING`, 9 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 1 | bestanden |
| S4 | Heartbeat-Ausfall auf der Rückfahrt | 0 `EXPLORING`, 7 `RETURNING` | 1 `OPERATIONAL`, 9 `EMERGENCY_STOP` | `RETURNING` / `EMERGENCY_STOP`, 1, 3 | bestanden |
| S5 | Rückfahrt und Timeout gleichzeitig | 0 `EXPLORING`, 7 `RETURNING` | 1 `OPERATIONAL`, 7 `EMERGENCY_STOP` | `RETURNING` / `EMERGENCY_STOP`, 3, 5 | bestanden |
| S6 | Timeout-Grenze: 1 s davor | 0 `EXPLORING`, 7 `RETURNING`, 10 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 2 | bestanden |
| S7 | Timeout-Grenze: genau daran | 0 `EXPLORING` | 1 `OPERATIONAL`, 5 `EMERGENCY_STOP` | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 | bestanden |
| S8 | Timeout-Grenze: 1 s danach | 0 `EXPLORING` | 1 `OPERATIONAL`, 5 `EMERGENCY_STOP` | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 | bestanden |
| S9 | Kein Heartbeat nach dem Einschalten | 0 `EXPLORING` | 3 `EMERGENCY_STOP` | `EXPLORING` / `EMERGENCY_STOP`, 0, 10 | bestanden |
| S10 | Akku beim Start zu niedrig | keine | 1 `OPERATIONAL` | `IDLE` / `OPERATIONAL`, 0, 2 | bestanden |
| S11 | Ankunft und Timeout gleichzeitig | 0 `EXPLORING`, 7 `RETURNING`, 10 `COMPLETED` | 1 `OPERATIONAL`, 10 `EMERGENCY_STOP` | `COMPLETED` / `EMERGENCY_STOP`, 0, 2 | bestanden |
| S12 | Fahrer will das Gebiet verlassen | 0 `EXPLORING`, 5 `RETURNING`, 9 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 12 | bestanden |
| S13 | Kleinster Startakku | 0 `EXPLORING`, 2 `RETURNING`, 3 `COMPLETED` | 1 `OPERATIONAL` | `COMPLETED` / `OPERATIONAL`, 0, 1 | bestanden |

Das entspricht in jedem Punkt den Erwartungen aus [scenarios.md](scenarios.md). In S6 ist der protokollierte
`watchdog_counter` in Sekunde 4 gleich 2 und in Sekunde 5 gleich 1. Warum S6 bis S8 so ausgehen, steht dort im
Abschnitt zur Timeout-Grenze.

## Ausführen

```sh
make simulate                                           # S1 bis S13, schreibt results/simulation.log und .json
.venv/bin/python simulation/run_scenarios.py --scenario S4 S7 --no-write   # einzelne Szenarien, nur Ausgabe
make test                                               # alle Tests, darunter tests/test_simulation.py
make model-change-demo                                  # Modelländerung, braucht verifyta und itemis CREATE
```

`make simulate` endet mit Exit-Code 1, sobald eine Prüfung in einem Szenario fehlschlägt.

## Protokolle

[`results/simulation.log`](../results/simulation.log) beginnt mit Gesamtergebnis, Zeitstempel, Python-Version,
Parametern, dem Hinweis auf fehlenden Zufall und den SHA-256-Werten der beiden generierten Dateien. Daran sieht
man, mit welchem Code die Läufe gemacht wurden. Danach folgt je Szenario:

- Eingaben (Startakku, Fahrer, ausgelassene Heartbeats) und das erwartete Ergebnis;
- der Einschaltzustand und die beobachteten Zustandswechsel;
- bestanden oder nicht, bei Fehlern mit der verletzten Prüfung;
- eine Tabelle mit einer Zeile je Sekunde in der Reihenfolge aus [interfaces.md](interfaces.md): Sekunde,
  Heartbeat, Eingabe des Fahrers, Akkustand, Abstand, Zustand der MC, Zustand der SC, `watchdog_counter` vor dem
  Schritt der SC, Fahrwunsch, Freigabe und Befehl.

[`results/simulation.json`](../results/simulation.json) enthält dasselbe maschinenlesbar.
`tests/test_simulation.py` prüft, dass beide Dateien zum aktuellen generierten Code gehören.

## Modelländerung: `WATCHDOG_TIMEOUT` von 3 auf 4

Die in [assumptions.md](assumptions.md) festgelegte Änderung läuft mit `make model-change-demo` durch die ganze
Kette. Alle Änderungen entstehen in einem temporären Verzeichnis:

1. Modell ändern: `WATCHDOG_TIMEOUT = 4` im UPPAAL-Modell und in `safety_controller.ysc`.
   `HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1` gilt weiter (1 < 3).
2. Eigenschaften prüfen: `verifyta` mit allen Abfragen aus `verification/lunar_rover.q`.
3. Code neu erzeugen: itemis CREATE über `generator/run_scc.py`, danach Vergleich mit `generated/`.
4. Szenarien wiederholen: alle 13 Szenarien mit dem neu erzeugten Code in der Kernsimulation. Die betroffenen
   Szenarien S4 bis S9 und S11 werden mit den vorher festgelegten Erwartungen für 4 s und mit R1 bis R12 geprüft,
   die übrigen sechs müssen dasselbe Protokoll ergeben wie vorher (seit Stufe 06, siehe
   [validation.md](validation.md)).

Ergebnis vom 2026-12-04 (UPPAAL 5.0.0, itemis CREATE 5.6.3):

- E1 bis E8 und P1 bis P10 sind erfüllt, N1 ist wie beim Basismodell nicht erfüllt.
- `mission_controller.py` bleibt Byte für Byte gleich. In `safety_controller.py` ändert sich genau eine Zeile:
  `self.WATCHDOG_TIMEOUT = 3` wird zu `self.WATCHDOG_TIMEOUT = 4`.
- Alle sieben Szenarien erfüllen R1 bis R12.
- Modelle, Abfragen und `generated/` haben danach dieselben SHA-256-Werte wie vorher.

Die Auswirkungen folgen direkt aus dem um eine Sekunde späteren Timeout. In Stufe 05 haben wir sie nach dem Lauf
beobachtet und jede Zeile von Hand nachgerechnet. Seit Stufe 06 stehen sie als Erwartung vor dem Lauf fest
([validation.md](validation.md)):

| Szenario | Timeout 3 s | Timeout 4 s |
|---|---|---|
| S4 | Notabschaltung in Sekunde 9 bei Abstand 1 | Notabschaltung in Sekunde 10. Der Rover erreicht die Basis in derselben Sekunde (`COMPLETED` / `EMERGENCY_STOP`, 0, 2). |
| S5 | Rückfahrt und Notabschaltung in Sekunde 7 bei Abstand 3 | Notabschaltung erst in Sekunde 8, nach einer Sekunde Rückfahrt (Abstand 2, Akku 4) |
| S6 | Heartbeat nach 2 s angenommen | unverändert |
| S7 | Heartbeat nach 3 s kommt zu spät, Notabschaltung in Sekunde 5 | Heartbeat nach 3 s wird angenommen, Ablauf wie S1 |
| S8 | Notabschaltung in Sekunde 5 bei Abstand 1 | Notabschaltung in Sekunde 6 bei Abstand 2, Akku 6. S8 ist jetzt der Fall genau an der Grenze. |
| S9 | Notabschaltung in Sekunde 3 | Notabschaltung in Sekunde 4, der Rover bewegt sich weiter nie |
| S11 | Ankunft und Notabschaltung in Sekunde 10 | Ankunft in Sekunde 10, Notabschaltung in Sekunde 11 |

Das Protokoll mit Verifikationsergebnissen, Code-Diff, Vergleich und den Sekundentabellen von S4, S7, S8 und S9
steht in [`results/model-change.log`](../results/model-change.log).

## Grenzen

- Die Simulation zeigt das Verhalten des generierten Codes nur für die 13 Szenarien und bis Sekunde 20. Ein
  Beweis ist sie nicht. Aussagen für alle Abläufe macht die Verifikation, und zwar über das UPPAAL-Modell
  ([verification.md](verification.md)).
- Die Umgebung ist bewusst einfacher als das UPPAAL-Modell. Fälle mit Nachlauf oder Versatz beim Runden kommen
  hier nicht vor.
- Die Prüfung in `scenarios.py` schreibt die Akzeptanzkriterien ein zweites Mal auf. Ein Fehler, der in
  Anforderung und Prüfung gleich steckt, fiele nicht auf. Die Tests zeigen aber, dass absichtlich fehlerhafte
  Steuerungen (Gebietsrand 5, Reserve 0, Timeout 4) und veränderte Protokolle erkannt werden.
- Die Zuordnungstabelle von Anforderung, Modellstelle, Eigenschaft, Codebezug und Test steht in
  [validation.md](validation.md).
- Eine Ausführung auf echter Hardware ist freiwillig und nicht vorgesehen ([system-boundary.md](system-boundary.md)).
