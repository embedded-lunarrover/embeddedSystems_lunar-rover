# Systemgrenze (V1)

| Bestandteil | Gehört zu | Umsetzung |
|---|---|---|
| Missionssteuerung, Sicherheitssteuerung | Steuerung | wird modelliert, mit UPPAAL verifiziert und mit itemis CREATE als Code generiert ([codegen.md](codegen.md)) |
| Arbitrierung | Steuerung | zustandslose Funktion: wird modelliert und mit UPPAAL verifiziert, im Code von Hand geschrieben (Laufzeitintegration) |
| Antrieb, Fahrdynamik, Akku, Positions- und Akkusensor, Heartbeat-Quelle, Störungen | Umgebung | wird simuliert ([assumptions.md](assumptions.md)) |
| Taktgeber, Protokoll | Laufzeitintegration | handgeschrieben ([interfaces.md](interfaces.md)) |
| Startakku und ausfallende Heartbeats je Lauf | Testaufbau | [scenarios.md](scenarios.md) |

## Was die Steuerung entscheidet

- wann die Mission beginnt, wann der Rover umkehrt und wann die Mission endet
- ob der Rover fahren darf
- welcher Befehl an den Antrieb geht

## Was zur Umgebung gehört

Wie sich der Rover auf einen Befehl hin bewegt, wie viel Energie er verbraucht, wie genau die Sensoren messen und
wann Heartbeats ankommen, legt die Umgebung fest. Diese Annahmen stehen in [assumptions.md](assumptions.md).

## Bewusst nicht betrachtet

- Laden des Akkus
- Neustart nach einer Notabschaltung (ein dauerhafter Halt ist einfacher und sicher)
- weitere Steuerungen, z. B. für Energie, Kommunikation oder Temperatur, sowie Probenahme und Funk zur Erde
- realistische Physik (Trägheit, Bremsweg, Schlupf, Gelände), 3D, Hindernisse und Wegplanung
- andere Fehler als ausbleibende Heartbeats: falsche Messwerte, Ausfall von Antrieb oder Steuerung, Zufallsfehler
- Ausführung auf echter Hardware
