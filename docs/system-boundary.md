# Systemgrenze (V2)

| Bestandteil | Gehört zu | Umsetzung |
|---|---|---|
| Missionssteuerung, Sicherheitssteuerung | Steuerung | modelliert, mit UPPAAL verifiziert ([verification.md](verification.md)) und mit itemis CREATE als Code generiert ([codegen.md](codegen.md)) |
| Arbitrierung | Steuerung | zustandslose Funktion: modelliert, mit UPPAAL verifiziert, im Code von Hand geschrieben (Laufzeitintegration) |
| Fahrer mit Gamepad oder Tastatur | Umgebung | darf jede Eingabe machen ([assumptions.md](assumptions.md)) |
| Antrieb mit Fahrphysik und Rückfahrregel, Akku, Akku- und Abstandssensor, Heartbeat-Quelle, Störungen | Umgebung | simuliert in der Kernsimulation ([simulation.md](simulation.md)); die Anbindung an die 3D-Welt ist noch nicht umgesetzt ([assumptions.md](assumptions.md)) |
| 3D-Welt mit Kamera | Umgebung | eigenes Repository; Anzeige, Eingabe und Fahrphysik. Noch nicht mit der Steuerung verbunden; die Aufgabe verlangt sie nicht. |
| Taktgeber, Protokoll | Laufzeitintegration | handgeschrieben ([interfaces.md](interfaces.md)) |
| Startakku, Eingaben des Fahrers und ausfallende Heartbeats je Lauf | Testaufbau | [scenarios.md](scenarios.md) |

## Was die Steuerung entscheidet

- wann die Mission beginnt, wann die automatische Rückfahrt beginnt und wann die Mission endet
- ob der Akku noch für eine weitere Sekunde freie Fahrt reicht; das rechnet sie selbst aus Akkustand und Abstand
- wer den Rover fährt: der Fahrer (`MANUAL`), die Rückfahrregel (`RETURN`) oder niemand (`STOP`)
- ob der Rover fahren darf

## Was zur Umgebung gehört

Wie der Rover fährt, also Lenkung, Gas, Bremsen, Federung und Gelände, bestimmen Fahrer und Physik. Die Umgebung
legt auch fest, wie viel Energie er verbraucht, wie genau Akkustand und Abstand gemessen werden und wann Heartbeats
ankommen. Diese Annahmen und was die 3D-Welt dafür leisten muss, stehen in [assumptions.md](assumptions.md).

## Bewusst nicht betrachtet

- Laden des Akkus und Energieverbrauch im Stand
- Neustart nach einer Notabschaltung (ein dauerhafter Halt ist einfacher und sicher)
- Beenden der Mission oder Rückfahrt auf Wunsch des Fahrers
- Fahrphysik im formalen Modell: Bremsweg, Beschleunigung, Haftung, Federung und Wenden
- Hindernisse im Gebiet, Ausweichen und Wegplanung
- weitere Steuerungen, z. B. für Energie, Kommunikation oder Temperatur, sowie Probenahme und Funk zur Erde
- andere Fehler als ausbleibende Heartbeats: falsche Messwerte, Ausfall von Antrieb, Steuerung oder Eingabegerät,
  Zufallsfehler
- Ausführung auf echter Hardware
