# Formale Verifikation (V1)

Hier steht, was das Werkzeug UPPAAL 5.0.0 am Modell [`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml)
nachgewiesen hat. Die Abfragen stehen in [`verification/lunar_rover.q`](../verification/lunar_rover.q).
Die vollständigen Ausgaben mit Werkzeugversion und Modellversion (SHA-256) stehen in
`results/verification.log` und `results/verification-faulty.log`. Alles wird mit `make verify` erneut geprüft.

## Was die Verifikation zeigt

UPPAAL spielt nicht einzelne Szenarien durch, sondern alle Abläufe des Modells: jeden Startakku von 0 bis 100,
jedes Muster ausfallender Heartbeats, ohne zeitliches Ende. Eine erfüllte Eigenschaft gilt also in jedem dieser
Abläufe. Sie gilt für das Modell. Für den generierten Code ist sie damit nicht gezeigt; das prüfen Tests und
Simulation.

Es gibt drei Arten von Abfragen:

- **Sicherheit**: Etwas Unerwünschtes passiert nie.
- **Fortschritt**: Etwas Gewünschtes passiert sicher irgendwann.
- **Erreichbarkeit**: Eine Situation kann vorkommen. Damit prüfen wir, dass eine Eigenschaft nicht nur deshalb
  erfüllt ist, weil ihre Voraussetzung nie eintritt.

Geprüft wird einmal pro Sekunde an der Stelle, die dem Protokolleintrag entspricht
([interfaces.md](interfaces.md)). Zwischenschritte innerhalb einer Sekunde zählen nicht.

## Eigenschaften

| ID | Art | Anforderung | Aussage | Annahme | Ergebnis |
|---|---|---|---|---|---|
| E1 | Deadlock-Freiheit | alle | Das Gesamtsystem mit Umgebung bleibt nie stecken. Missionsende und Notabschaltung sind keine Deadlocks, weil die Zeit weiterläuft. | – | erfüllt |
| E2 | Sicherheit | 4, 5, 6 | Beim Einschalten und in jeder Sekunde: Eine Freigabe gibt es nur im Fahrbetrieb, und dann geht genau der Fahrwunsch an den Antrieb. Vor dem ersten Heartbeat und nach der Notabschaltung bekommt der Antrieb `STOP`, egal was die Missionssteuerung will. Vor dem ersten Heartbeat steht der Rover an der Basis. | – | erfüllt |
| E3 | Sicherheit | 7 | Auf Feld 5 bekommt der Antrieb nie „vorwärts“, auf Feld 0 nie „rückwärts“. | – | erfüllt |
| E4 | Sicherheit | 1, 2, 3 | Zustand der Missionssteuerung, Position und Akku passen immer zusammen. Wartet der Rover, hat der Akku höchstens 6 und er steht an der Basis. Auf der Hinfahrt ist er vor dem Ziel und der Akku hat mehr als 6. Auf der Rückfahrt ist er unterwegs und der Akku reicht mit mindestens 1 Reserve bis zur Basis. Nach dem Missionsende steht er an der Basis. | – | erfüllt |
| E5 | Zeitschranke | 8 | Sind 3 s ohne Heartbeat vergangen (seit dem letzten Heartbeat oder dem Einschalten), ist der Rover in dieser Sekunde in der Notabschaltung und der Antrieb bekommt `STOP`. | – | erfüllt |
| E6 | Sicherheit | 9, 8 | Kommen die Heartbeats rechtzeitig, gibt es nie eine Notabschaltung. | Heartbeats rechtzeitig | erfüllt |
| E7 | Fortschritt | 10 | Läuft die Mission, ist sie irgendwann erfüllt: Der Rover kehrt um und erreicht die Basis. | Normalbedingungen | erfüllt |

Was dahintersteckt:

- **E4 und Anforderung 1:** Solange der Rover wartet, fährt er nicht. Der Akku bleibt also beim Startwert. Mit
  mehr als 6 Energieeinheiten kann er deshalb schon in Sekunde 0 nicht mehr warten und ist auf der Hinfahrt. Mit 6
  oder weniger kommt er nie auf die Hinfahrt, denn dort hätte der Akku mehr als 6, und geladen wird nie.
- **E5:** Auslöser ist der letzte Heartbeat, Ziel sind Notabschaltung und `STOP`, die Frist ist 3 Sekunden. Die
  Zeit misst eine eigene Uhr der Umgebung, unabhängig vom Watchdog der Sicherheitssteuerung. Ein zusätzlicher
  Beobachterautomat ist deshalb nicht nötig.
- **E6 und „nicht zu früh“ (Anforderung 8):** E6 gilt nur für Läufe, in denen die Heartbeats vom Einschalten bis
  zum Ende rechtzeitig kommen. Dass die Notabschaltung auch in allen anderen Läufen nie zu früh kommt (also bevor
  einmal 3 Sekunden ohne Heartbeat vergangen sind), prüft keine Abfrage direkt. Es folgt nur mit einer Begründung:
  Bis zu einer zu frühen Notabschaltung wären alle Heartbeats rechtzeitig gekommen. Genau diesen Ablauf bis zu dieser
  Sekunde gibt es auch in einem Lauf mit rechtzeitigen Heartbeats, denn die Steuerungen lesen nicht, ob die Umgebung
  auf Normalbedingungen festgelegt ist. Dort schließt E6 die Notabschaltung aus. Diese Begründung ist kein Ergebnis
  von UPPAAL. Am generierten Code prüfen die Szenarien S6 bis S8 die Grenze.
- **E7:** Es gelten die Normalbedingungen aus [assumptions.md](assumptions.md): Der Akku hat beim Start mehr als 6
  (sonst läuft die Mission nicht), und die Heartbeats kommen rechtzeitig. Die Zeit läuft im Modell immer weiter:
  Jede Sekunde dauert genau eine Zeiteinheit. „Irgendwann“ heißt also nach endlich vielen Sekunden. E7 ist nicht
  trivial erfüllt: Laut E4 ist der Rover auf der Rückfahrt nie an der Basis. Um die Mission abzuschließen, muss er
  also wirklich hinaus- und wieder zurückfahren.

## Plausibilität

Jede Voraussetzung der Eigenschaften kommt im Modell tatsächlich vor:

| ID | Diese Situation kommt vor | Voraussetzung für | Ergebnis |
|---|---|---|---|
| P1 | Die Mission startet nicht, obwohl die Freigabe da ist (Startakku zu niedrig) | E4 | erreichbar |
| P2 | Umkehr am Ziel | E3, E4 | erreichbar |
| P3 | Umkehr vor dem Ziel, weil der Akku auf 6 gesunken ist | E4 | erreichbar |
| P4 | Vor dem ersten Heartbeat will der Rover fahren | E2 | erreichbar |
| P5 | Nach der Notabschaltung kommt wieder ein Heartbeat, und der Rover will fahren | E2 | erreichbar |
| P6 | 3 s ohne Heartbeat, während der Rover fahren will | E5 | erreichbar |
| P7 | Unter Normalbedingungen fehlt auf der Hinfahrt ein Heartbeat | E6, E7 | erreichbar |

Das Missionsende kommt ebenfalls vor: E7 ist erfüllt, und seine Voraussetzung tritt laut P7 ein.

## Gegenbeispiel: Arbitrierung ohne Sicherheitsprüfung

Für das Gegenbeispiel gibt es eine zweite, absichtlich fehlerhafte Variante:
[`models/uppaal/lunar_rover_faulty.xml`](../models/uppaal/lunar_rover_faulty.xml). Sie ist eine Kopie des Modells mit genau einem
Fehler: Die Arbitrierung gibt den Fahrwunsch an den Antrieb weiter, ohne die Freigabe der Sicherheitssteuerung zu
prüfen. Die Schutzbedingung fehlt also.

**Ergebnis:** Mit denselben Abfragen findet UPPAAL zwei Verletzungen. E2 und E5 sind nicht erfüllt, alle anderen
Abfragen weiterhin schon. Das kürzeste Gegenbeispiel zu E2 ist ein Ablauf aus einer einzigen Sekunde:

1. Einschalten mit Akku 7. Die Sicherheitssteuerung wartet auf den ersten Heartbeat und gibt keine Freigabe.
2. Sekunde 0: Der Akku hat mehr als 6, die Missionssteuerung startet und will vorwärts.
3. Die fehlerhafte Arbitrierung schickt „vorwärts“ an den Antrieb, obwohl keine Freigabe da ist. Der Rover fährt
   los, bevor das Sensorsystem überhaupt ein Lebenszeichen gegeben hat.

Zu E5 zeigt UPPAAL einen Ablauf über vier Sekunden: Es kommt nie ein Heartbeat, der Rover fährt trotzdem los und
kehrt wegen des Akkus um. In Sekunde 3 ist die Notabschaltung ausgelöst, aber der Antrieb bekommt weiter
„rückwärts“.

**Ursache:** Die Arbitrierung ist die einzige Stelle, an der die Sicherheitssteuerung Vorrang bekommt. Fehlt dort
die Prüfung, erkennt die Sicherheitssteuerung den Ausfall zwar, aber ihr „Nein“ kommt beim Antrieb nie an.

**Korrektur und erneute Prüfung:** Im richtigen Modell lautet die Arbitrierung: ohne Freigabe `STOP`, sonst der
Fahrwunsch. Damit sind E2 und E5 erfüllt, ebenso alle anderen Abfragen. `make verify` prüft beide Varianten bei
jedem Lauf und schlägt fehl, wenn ein Ergebnis abweicht.

## Grenzen

- **Heartbeat genau an der Frist (Anforderung 9, S7):** Dass ein Heartbeat genau 3 Sekunden nach dem letzten zu
  spät kommt, zeigen die Abfragen nicht. Die Uhr der Umgebung beginnt mit diesem Heartbeat neu, bevor die
  Sicherheitssteuerung ihn bewertet. Eine Variante, die ihn fälschlich annimmt, besteht deshalb alle Abfragen. Diese
  Grenze zeigen wie geplant die Inspektion (der Timeout wird vor dem Heartbeat geprüft) und die Szenarien S7 und
  S8. Der Machbarkeitstest der Codegenerierung schlägt bei dieser Variante schon jetzt fehl.
- **Anforderung 8, nicht zu früh:** Keine eigene Abfrage, nur die Begründung über E6 (siehe oben).
- **Anforderung 6:** Dass die Notabschaltung nie verlassen wird, zeigt der Aufbau des Modells: Kein Pfeil führt
  aus ihr heraus. E2 zeigt, dass der Antrieb dort immer `STOP` bekommt.
- **Anforderung 2:** Dass der Rover nicht zu früh und nur einmal umkehrt, zeigt der Aufbau der Missionssteuerung
  mit einer einzigen Umkehrbedingung. Die Simulation prüft es mit S2 und S3.
- **Anforderung 10:** E7 zeigt die Rückkehr, aber nicht die Zeitgrenzen (Umkehr spätestens in Sekunde 7, 5
  Sekunden später an der Basis). Diese prüft die Simulation mit S1, S2, S3 und S6.
