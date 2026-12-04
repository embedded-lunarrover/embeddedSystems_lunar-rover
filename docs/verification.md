# Formale Verifikation (V2)

Hier steht, was das Werkzeug UPPAAL am Modell [`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml)
nachgewiesen hat. Die Abfragen stehen mit Erklärung in [`verification/lunar_rover.q`](../verification/lunar_rover.q);
die IDs unten (E1, P1, …) verweisen darauf. Die vollständigen Ausgaben stehen in `results/`.

## Was die Verifikation zeigt

UPPAAL spielt nicht einzelne Szenarien durch, sondern alle Abläufe des Modells: jeden Startakku von 0 bis 100, jedes
Muster ausfallender Heartbeats, jede Eingabe des Fahrers und jede Bewegung, die die Regeln aus
[assumptions.md](assumptions.md) erlauben, auch Nachlauf und Rundung. Geprüft wird jede Sekunde an der Stelle, die dem
Protokolleintrag entspricht ([interfaces.md](interfaces.md)).

Wir unterscheiden drei Arten von Nachweis:

| Nachweis | Was er zeigt |
|---|---|
| Formale Verifikation mit UPPAAL | Eine Eigenschaft gilt in allen Abläufen des Modells. |
| Begründung | Schlüsse aus dem Aufbau des Modells und aus den Annahmen, wo eine Abfrage allein nicht reicht (R1, R2, R3, R6, R10). |
| Integrationstests in der 3D-Welt (noch offen) | ob die echte Physik die Annahmen A1 bis A8 einhält. Nur dann gelten die Ergebnisse dort. |

Die Ergebnisse gelten für das Modell. Ob der generierte Code dasselbe tut, zeigen Tests und Simulation.

## Eigenschaften

| ID | Was geprüft wird | Anforderung | Ergebnis |
|---|---|---|---|
| E1 | Das System bleibt nie stecken. Missionsende und Notabschaltung zählen nicht als Stillstand, weil die Zeit weiterläuft. | alle | erfüllt |
| E2 | Ohne Freigabe der Sicherheitssteuerung bekommt der Antrieb immer `STOP`, mit Freigabe genau den Wunsch der Missionssteuerung. Die Freigabe besteht genau im Fahrbetrieb. Der Fahrer steuert nur in der Erkundung mit Freigabe. Vor dem ersten Heartbeat steht der Rover an der Basis. | R4, R5, R6, R11 | erfüllt |
| E3 | Die Missionssteuerung ist immer in einem passenden Zustand: Sie wartet nur mit Akku höchstens 2, lässt den Fahrer nur fahren, solange eine weitere Sekunde sicher ist, will auf der Rückfahrt `RETURN` und steht nach dem Missionsende an der Basis. | R1, R2, R3 | erfüllt |
| E4 | Der Abstand zur Basis ist nie größer als 4. | R7 | erfüllt |
| E5 | Nach dem Start der Mission hat der Akku immer mindestens so viele Einheiten, wie der Abstand beträgt. An der Basis bleibt mindestens 1 Einheit übrig. | R12 | erfüllt |
| E6 | Die Notabschaltung kommt genau 3 s nach dem letzten rechtzeitigen Heartbeat, keine Sekunde früher oder später. Ab dann bekommt der Antrieb `STOP`. | R8, R9 | erfüllt |
| E7 | Kommen die Heartbeats rechtzeitig, gibt es nie eine Notabschaltung, und auf der Rückfahrt bekommt der Antrieb in jeder Sekunde `RETURN`, egal wie lange die Bewegung dauert. | R9, R10 | erfüllt |
| E8 | Unter Normalbedingungen meldet der Rover nach Beginn der Rückfahrt immer „Mission erfüllt“. | R10 | erfüllt, mit A8 |
| N1 | Ohne A8 gilt E8 nicht. | R10 | nicht erfüllt, wie erwartet |

Einige Teile der Anforderungen folgen aus dem Aufbau des Modells und nicht aus einer Abfrage:

- R1: Der Akku steigt nie. Mit 2 oder weniger erreicht die Missionssteuerung die Erkundung also nie, denn dort hat der
  Akku laut E3 mindestens 3.
- R2: Die Rückfahrt beginnt nicht zu früh und nur einmal, weil die Wechselbedingung genau der Bedingung aus R2
  entspricht und kein Weg zurück in die Erkundung führt. `tests/test_model.py` vergleicht die Bedingung automatisch.
- R3 und R6: Missionsende und Notabschaltung werden nie verlassen.

## Die Uhr für den Heartbeat

Für E6 hat die Umgebung im Modell eine eigene Uhr. Sie misst die Zeit seit dem letzten rechtzeitigen Heartbeat, also
einem, der weniger als 3 s nach dem vorigen kommt. Ein späterer Heartbeat setzt sie nicht zurück. Die Uhr liest
nichts aus der Sicherheitssteuerung. E6 vergleicht die Sicherheitssteuerung mit ihr: Schaltet sie zu früh oder zu spät
ab oder nimmt sie einen Heartbeat genau an der Frist an, ist E6 verletzt.

Diese Uhr wurde in Stufe 03 geändert. Vorher setzte jeder Heartbeat sie zurück, auch einer nach der Frist. Dann blieben
eine zu frühe Abschaltung und ein fälschlich angenommener Heartbeat an der Frist unentdeckt. Die Steuerungen sind
unverändert, und es können dieselben Heartbeats kommen wie vorher.

## Annahme A8

R10 gilt nur, wenn sich der Rover auf dem Rückweg tatsächlich bewegt (A8). UPPAAL kann „irgendwann“ nur prüfen, wenn
das Modell nie endlos wartet. Unter A8 dauert der Nachlauf im Modell deshalb höchstens 1 s, und auf dem Rückweg
ändert sich jede Sekunde Akku oder Abstand. Das ist strenger als A8 selbst. Unter diesen Bedingungen zeigt E8, dass
der Rover immer ankommt.

N1 zeigt, dass A8 nötig ist. Ohne A8 findet UPPAAL einen Lauf, in dem der Rover auf Abstand 1 stehen bleibt. Die
Heartbeats kommen, der Befehl ist jede Sekunde `RETURN`, aber die Mission endet nie.

Dauert die Bewegung länger, aber nicht unendlich lange, kommt der Rover trotzdem an. E7 gilt für jede Dauer: Der
Befehl bleibt `RETURN`. Die Missionssteuerung meldet „Mission erfüllt“, sobald sie Abstand 0 misst. Nach den
Annahmen steigt der Abstand auf dem Rückweg nie und sinkt immer wieder, bis er 0 ist. Die Steuerungen sehen nicht,
wie lange das dauert; längere Wartezeiten verzögern nur die Ankunft. Dieser letzte Schritt ist eine Begründung und
kein Ergebnis von UPPAAL. Ob die 3D-Welt A8 einhält, müssen Integrationstests zeigen.

## Plausibilität

Eine Eigenschaft der Form „wenn A, dann B“ wäre wertlos, wenn A nie vorkommt. Die P-Abfragen prüfen, dass die
wichtigen Situationen im Modell wirklich vorkommen. Sie belegen allein keine Anforderung.

| ID | Diese Situation kommt vor | Gehört zu | Ergebnis |
|---|---|---|---|
| P1 | Der Startakku ist zu niedrig, die Mission startet trotz Freigabe nicht. | E2, E3 | erreichbar |
| P2 | Die Rückfahrt beginnt wegen des Akkus. | E3, E5 | erreichbar |
| P3 | Die Rückfahrt beginnt am Gebietsrand, obwohl genug Energie da ist. | E3, E4 | erreichbar |
| P4 | Vor dem ersten Heartbeat will die Missionssteuerung fahren. | E2 | erreichbar |
| P5 | Notabschaltung während der Erkundung, danach bremst der Rover. | E2, E6 | erreichbar |
| P6 | Ein Heartbeat kommt genau 3 s nach dem letzten, also zu spät. | E2, E6 | erreichbar |
| P7 | Unter Normalbedingungen fehlt auf der Rückfahrt vom Gebietsrand ein Heartbeat. | E7, E8 | erreichbar |
| P8 | Nach der größtmöglichen Bewegung im Nachlauf steht der Rover genau am Gebietsrand mit genau 1 Einheit Spielraum. | E4, E5 | erreichbar |
| P9 | Durch Rundung ist der Akku auf dem Rückweg genau gleich dem Abstand. | E5 | erreichbar |
| P10 | Die Mission endet mit genau 1 Einheit im Akku. | E3, E5 | erreichbar |

P8 bis P10 zeigen, dass die Grenzen aus R7 und R12 genau erreicht werden. P7 und E8 zusammen zeigen eine echte
Rückkehr: Ein Rover, der am Gebietsrand umkehrt, erreicht die Basis.

## Fehlerhafte Modellvarianten

Zwei Kopien des Modells enthalten je genau einen absichtlichen Fehler. UPPAAL prüft sie mit denselben Abfragen und muss
den Fehler finden. Für jede verletzte Eigenschaft wird das kürzeste Gegenbeispiel aufgezeichnet.

### Variante 1: Arbitrierung ohne Sicherheitsprüfung

In [`lunar_rover_faulty.xml`](../models/uppaal/lunar_rover_faulty.xml) gibt die Arbitrierung den Wunsch der
Missionssteuerung weiter, ohne die Freigabe zu prüfen.

Ergebnis: E2 und E6 sind verletzt, P5 kommt nicht mehr vor (der Rover bremst nach der Notabschaltung nicht). Alle
anderen Abfragen bleiben unverändert.

- Gegenbeispiel zu E2: Startakku 3. Schon in Sekunde 0 bekommt der Antrieb `MANUAL`, obwohl noch kein Heartbeat da
  war.
- Gegenbeispiel zu E6: Es kommt kein rechtzeitiger Heartbeat. In Sekunde 3 schaltet die Sicherheitssteuerung richtig
  ab, aber der Antrieb bekommt weiter `MANUAL`.

### Variante 2: Die Missionssteuerung kehrt zu spät um

In [`lunar_rover_faulty_return.xml`](../models/uppaal/lunar_rover_faulty_return.xml) rechnet die Missionssteuerung die
eine weitere Sekunde Fahrt nicht ein. Sie kehrt dadurch eine Sekunde zu spät um.

Ergebnis: E3, E4 und E5 sind verletzt, P3 kommt nicht mehr vor (am Gebietsrand kehrt sie nicht um). Alle anderen
Abfragen bleiben unverändert.

- Gegenbeispiel zu E4: Startakku 6. Der Fahrer fährt immer weiter weg. In Sekunde 6 ist der Abstand 5, der Rover hat
  das Gebiet verlassen.
- Gegenbeispiel zu E5: Startakku 3. Die Missionssteuerung lässt eine Sekunde zu lange fahren. In Sekunde 4 ist der
  Rover an der Basis, aber mit 0 Einheiten im Akku.

Variante 2 zeigt, dass das Modell den Rover wirklich aus dem Gebiet und unter die Reserve bringen kann. E4 und E5 gelten
im richtigen Modell also, weil die Missionssteuerung rechtzeitig umkehrt, und nicht wegen einer Einschränkung im
Modell.

## Grenzen

- Die Regeln für die Bewegung erlauben mehr, als die Physik kann. Für die Sicherheit ist das unbedenklich, weil eher
  zu viele Abläufe geprüft werden. Ein Gegenbeispiel kann deshalb physikalisch unmöglich sein (bei E4 bleibt der Akku
  bei 6, obwohl der Rover fährt).
- Die Zeit wird in ganzen Sekunden aufgelöst.
- R10 nennt keine Frist. Für beliebig lange Wartezeiten stützt es sich auf die Begründung oben.

## Reproduzieren

Werkzeug: UPPAAL 5.0.0 (rev. 714BA9DB36F49691), June 2023, Kommandozeilenprogramm `verifyta` mit akademischer
Lizenz, gefunden über `$VERIFYTA` oder `PATH`.

| Befehl | Was er tut | Ausgabe |
|---|---|---|
| `make check-model` | liest das Modell ein und prüft es auf Fehler | `results/model-check.log` |
| `make verify` | prüft alle 19 Abfragen am Modell und an beiden Varianten, mit Gegenbeispielen; bricht bei jeder Abweichung ab (etwa 1 Minute) | `results/verification.log`, `results/verification-faulty.log`, `results/verification-faulty-return.log` |
| `make test` | prüft ohne UPPAAL, dass jede Variante genau einen Fehler hat, dass diese Seite alle Abfragen nennt und dass die Protokolle zu den aktuellen Dateien gehören (SHA-256) | – |
