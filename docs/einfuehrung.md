# Einführung (V2)

Diese Seite ist für Leserinnen und Leser gedacht, die sich mit eingebetteten Systemen wenig auskennen. Sie erklärt,
worum es im Projekt geht, welche Begriffe vorkommen und in welcher Reihenfolge man die übrigen Dokumente am besten
liest.

## Worum es geht

Ein Rover erkundet auf dem Mond die Umgebung seiner Basis. Eine Person fährt ihn frei mit Gamepad oder Tastatur. Eine
kleine Software an Bord, die Steuerung, passt dabei auf zwei Dinge auf.

Erstens die Energie: Einmal pro Sekunde vergleicht sie den Akkustand mit dem Abstand zur Basis. Reicht der Akku bald
nur noch für den Rückweg, oder erreicht der Rover den Rand des erlaubten Gebiets, übernimmt die Steuerung und fährt
ihn selbst zurück. Der Fahrer kann das nicht verhindern.

Zweitens das Sensorsystem: Es meldet sich jede Sekunde mit einem kurzen Lebenszeichen, dem Heartbeat. Bleibt dieses
Zeichen 3 Sekunden lang aus, hält die Steuerung den Rover an. Er bleibt dann bis zum Ende des Laufs stehen.

Ein solches Programm, das fest in ein Gerät eingebaut ist und es steuert, nennt man ein eingebettetes System. Andere
Beispiele sind die Steuerung einer Waschmaschine oder eines Airbags.

## Wie wir vorgegangen sind

Die Aufgabe verlangt einen bestimmten Weg, die modellgetriebene Entwicklung. Dabei wird das Verhalten
zuerst als Modell beschrieben und geprüft. Der Code entsteht danach automatisch aus dem Modell.

1. Anforderungen: Wir haben aufgeschrieben, was der Rover tun soll, als zwölf prüfbare Sätze (R1 bis R12), jeweils
   mit einem Kriterium, an dem man sieht, ob sie erfüllt sind.
2. Modelle: Das Verhalten der Steuerung ist als Zustandsautomat beschrieben. Das ist eine Zeichnung aus Zuständen
   (etwa „Erkundung“ oder „Rückfahrt“) und Pfeilen dazwischen, an denen steht, wann der Wechsel passiert.
3. Verifikation: Das Programm UPPAAL rechnet alle Abläufe durch, die das Modell zulässt, und prüft, ob unsere
   Eigenschaften in jedem davon gelten. Zum Beispiel: „Der Rover verlässt nie das Gebiet.“
4. Codegenerierung: Dieselben Automaten sind im Programm itemis CREATE nachgezeichnet. Es erzeugt daraus den
   Python-Code der Steuerung. Diesen Code ändern wir nie von Hand.
5. Simulation: Ein kleines, selbst geschriebenes Python-Programm spielt die Umgebung des Rovers. Es liefert der
   erzeugten Steuerung Akkustand, Abstand und Heartbeats und führt ihre Befehle aus. In 13 festgelegten Abläufen,
   den Szenarien, prüfen wir, ob sich der Rover wie verlangt verhält.

Zum Schluss haben wir eine kleine Änderung durch die ganze Kette geschickt: Die Frist für den Heartbeat wurde von 3
auf 4 Sekunden verlängert, das Modell neu geprüft, der Code neu erzeugt und die betroffenen Szenarien wiederholt.

## Was gezeigt ist und was nicht

Die Verifikation mit UPPAAL deckt alle Abläufe des Modells ab, also jeden Startakku, jedes Muster ausfallender
Heartbeats und jede Eingabe des Fahrers. Sie gilt aber für das Modell und nicht für den erzeugten Code.

Die Simulation prüft den erzeugten Code, aber nur in den 13 Szenarien. Dass Modell und Code dasselbe tun, zeigen
zusätzlich automatische Tests. Bewiesen ist es nicht.

Eine 3D-Welt mit echter Fahrphysik gibt es in einem eigenen Projekt. An die Steuerung ist sie noch nicht
angebunden, und die Aufgabe verlangt das auch nicht. Alle
Ergebnisse stammen aus dem Modell und der einfachen Simulation.

## Begriffe

| Begriff | Bedeutung |
|---|---|
| Missionssteuerung (MC) | Teil der Steuerung, der über Erkundung, Rückfahrt und Ende der Mission entscheidet |
| Sicherheitssteuerung (SC) | Teil der Steuerung, der den Heartbeat überwacht und die Fahrt freigibt oder sperrt |
| Arbitrierung | einfache Regel, die aus Fahrwunsch und Freigabe den Befehl an den Antrieb macht: ohne Freigabe immer `STOP` |
| Befehl | `MANUAL` (der Fahrer fährt), `RETURN` (automatische Rückfahrt) oder `STOP` (anhalten) |
| Heartbeat | Lebenszeichen des Sensorsystems, einmal pro Sekunde |
| Watchdog | Zähler, der die Sekunden seit dem letzten Heartbeat zählt |
| Notabschaltung | Zustand nach 3 Sekunden ohne Heartbeat; der Rover steht und fährt nicht wieder los |
| Zustandsautomat, Statechart | Beschreibung eines Verhaltens durch Zustände und Übergänge |
| UPPAAL | Programm, das Modelle aus zeitbehafteten Automaten auf Eigenschaften prüft |
| Eigenschaft, Abfrage | Aussage, die UPPAAL prüft, zum Beispiel E4: „Der Abstand ist nie größer als 4.“ |
| Gegenbeispiel | Ablauf, den UPPAAL findet, wenn eine Eigenschaft nicht gilt |
| itemis CREATE | Programm zum Zeichnen von Statecharts, das daraus Code erzeugt |
| Szenario | festgelegter Ablauf in der Simulation mit Startakku, Eingaben und ausfallenden Heartbeats |
| Annahme | etwas, das wir über die Umgebung voraussetzen, zum Beispiel wie weit der Rover beim Bremsen noch rollt |
| Nachlauf | Strecke, die der Rover nach einem Befehlswechsel noch fährt, bis er steht oder gewendet hat |
| Energieeinheit, Wegeinheit | ganze Zahlen für Akkustand und Abstand; eine Wegeinheit Fahrt kostet eine Energieeinheit |

## Reihenfolge zum Lesen

1. [use-case.md](use-case.md): der Anwendungsfall und ein typischer Ablauf
2. [system-boundary.md](system-boundary.md): was zur Steuerung gehört und was zur Umgebung
3. [requirements.md](requirements.md): die Anforderungen R1 bis R12
4. [assumptions.md](assumptions.md): Zahlenwerte und Annahmen über die Umgebung
5. [architecture.md](architecture.md) und [interfaces.md](interfaces.md): Aufbau der Steuerung und was sie jede
   Sekunde tut
6. [models.md](models.md): die Modelle in UPPAAL und itemis CREATE
7. [verification.md](verification.md): was UPPAAL nachgewiesen hat, mit den absichtlich fehlerhaften Modellen
8. [codegen.md](codegen.md): wie der Code erzeugt wird
9. [scenarios.md](scenarios.md) und [simulation.md](simulation.md): die 13 Szenarien und ihre Ergebnisse
10. [validation.md](validation.md): Gesamtergebnis, Zuordnung aller Anforderungen und die Modelländerung

Wie man die Prüfungen selbst startet, steht in der [README](../README.md).
