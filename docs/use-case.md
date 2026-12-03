# Use Case: Autonomer Mondrover (V1)

## Problem und Nutzen

Ein Rover soll auf dem Mond ohne Fernsteuerung ein Ziel erkunden. Er fährt selbstständig von seiner Basis zum Ziel
und wieder zurück. Wird der Akku knapp, kehrt er früher um.

Das Sensorsystem des Rovers sendet jede Sekunde ein Lebenszeichen, den Heartbeat. Der Rover fährt nur, solange
Heartbeats ankommen. Fehlen sie zu lange, hält er an und bleibt bis zum Ende des Laufs stehen. Der Heartbeat zeigt
nur, dass das Sensorsystem lebt. Die Messwerte selbst werden nicht geprüft.

## Beteiligte

- Simulierte Umgebung: bewegt den Rover, liefert Position, Akkustand und Heartbeats und lässt Heartbeats gezielt
  ausfallen.
- Bediener: legt vor einem Lauf den Akkustand und die ausfallenden Heartbeats fest. Während des Laufs greift er
  nicht ein.
- Basis: Start- und Endpunkt. Dort wird nicht geladen.
- Steuerung (wird entwickelt): Missionssteuerung und Sicherheitssteuerung ([architecture.md](architecture.md)).

## Ausgangslage

Beim Einschalten (Sekunde 0) steht der Rover an der Basis. Er bewegt sich noch nicht.

## Normalablauf (S1)

1. Der Akku hat mehr als 6 Energieeinheiten. Die Missionssteuerung startet die Mission und will vorwärts fahren.
2. Noch ist kein Heartbeat angekommen. Der Rover bleibt stehen.
3. In Sekunde 1 kommt der erste Heartbeat. Die Sicherheitssteuerung gibt die Fahrt frei.
4. Der Rover fährt jede Sekunde ein Feld weiter, bis er das Ziel erreicht.
5. Am Ziel kehrt er um und fährt zurück.
6. An der Basis hält er an. Die Mission ist beendet.

## Andere Abläufe

| Situation | Reaktion | Szenarien |
|---|---|---|
| Akku sinkt auf 6 Energieeinheiten | Rover kehrt sofort um | S2, S3 |
| 3 Sekunden lang kein Heartbeat | Notabschaltung, Rover bleibt stehen | S4, S5, S7, S8, S9, S11 |
| ein einzelner Heartbeat fehlt | keine Auswirkung | S6 |
| Akku beim Start nicht über 6 Energieeinheiten | Mission startet nicht | S10 |

## Ergebnis eines Laufs

Am Ende jedes Laufs steht der Rover. Zwei Ergebnisse werden getrennt gemeldet:

- Mission erfüllt: Der Rover ist wieder an der Basis und hat angehalten.
- Fehler erkannt: Die Notabschaltung wurde ausgelöst.

Beides kann zusammen auftreten (S11). Einen Neustart innerhalb eines Laufs gibt es nicht.
