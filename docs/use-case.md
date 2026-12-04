# Use Case: Mondrover mit überwachter freier Fahrt (V2)

## Problem und Nutzen

Ein Rover erkundet auf dem Mond das Gebiet um seine Basis. Eine Person fährt ihn frei mit Gamepad oder Tastatur:
Sie gibt Gas, bremst und lenkt in jede Richtung. Die Steuerung des Rovers wacht dabei. Jede Sekunde vergleicht sie
den Akkustand mit dem Abstand zur Basis. Würde eine weitere Sekunde freie Fahrt den Rückweg gefährden oder erreicht
der Rover den Rand des Gebiets, übernimmt sie und fährt ihn selbstständig zur Basis zurück. Der Fahrer muss dafür
nichts umschalten und kann es nicht verhindern.

Das Sensorsystem des Rovers sendet jede Sekunde ein Lebenszeichen, den Heartbeat. Der Rover fährt nur, solange
Heartbeats ankommen. Ein einzelner fehlender Heartbeat wird toleriert. Fehlen sie zu lange, bekommt der Antrieb
sofort `STOP`. Der Rover bremst und bleibt bis zum Ende des Laufs stehen. Der Heartbeat zeigt
nur, dass das Sensorsystem lebt. Die Messwerte selbst werden nicht geprüft.

In V1 fuhr der Rover ohne Fahrer auf einer geraden Strecke zu einem festen Ziel und zurück. Die beiden Steuerungen
mit ihren sieben Zuständen, der Heartbeat und die Notabschaltung bleiben in V2 erhalten.

## Beteiligte

- Fahrer: fährt den Rover während der Erkundung frei, mit Gas, Bremse und Lenkung. Die Kamera dreht er unabhängig
  davon. In der Präsentation ist das zum Beispiel der Dozent. Er darf alles versuchen, auch Eingaben, die gegen die
  Anforderungen verstoßen würden.
- Simulierte Umgebung: bewegt den Rover nach dem Befehl der Steuerung und liefert Akkustand, Abstand zur Basis und
  Heartbeats. Umgesetzt ist eine einfache Kernsimulation für die Szenarien. Für eine spätere Vorführung ist die
  3D-Welt mit ihrer Fahrphysik vorgesehen; ihre Anbindung ist noch nicht umgesetzt.
- Bediener: legt vor einem Lauf den Akkustand fest und lässt Heartbeats ausfallen, in den Szenarien nach festem
  Plan, in einer späteren Vorführung auch während des Laufs.
- Basis: die Mondlandefähre mit der Basiszone um sie herum, Start- und Endpunkt. Dort wird nicht geladen.
- Steuerung (entwickelt): Missionssteuerung und Sicherheitssteuerung ([architecture.md](architecture.md)).

In den Szenarien kommen die Eingaben des Fahrers aus einer festen Liste. Eine spätere Vorführung in der 3D-Welt soll
dieselbe generierte Steuerung nutzen, mit einem Fahrer, der live fährt ([assumptions.md](assumptions.md)).

## Ausgangslage

Beim Einschalten (Sekunde 0) steht der Rover in der Basiszone. Er bewegt sich noch nicht.

## Normalablauf (S1)

1. Der Akku hat mehr als 2 Energieeinheiten. Die Mission startet sofort.
2. Noch ist kein Heartbeat angekommen. Der Rover bleibt stehen, egal was der Fahrer eingibt.
3. In Sekunde 1 kommt der erste Heartbeat. Die Sicherheitssteuerung gibt die Fahrt frei.
4. Der Fahrer fährt frei durch das Gebiet. Steht der Rover, verbraucht er keine Energie.
5. Sobald eine weitere Sekunde freie Fahrt den Rückweg gefährden könnte oder der Rover den Rand des Gebiets
   erreicht, beginnt die automatische Rückfahrt: Der Rover bremst, dreht zur Basis und fährt geradeaus zurück. Was
   der Fahrer jetzt eingibt, wirkt nicht mehr. In S1 ist der Grund die Energie, in S12 der Gebietsrand.
6. In der Basiszone hält er an. Die Mission ist beendet.

## Andere Abläufe

| Situation | Reaktion | Szenarien |
|---|---|---|
| Fahrer will weiter weg, aber die Energie reicht nur noch für Rückweg und Reserve | automatische Rückfahrt, die Eingaben wirken nicht | S2, S3 |
| Fahrer fährt an den Rand des Gebiets (gemessener Abstand 4) | automatische Rückfahrt; der Abstand bleibt höchstens 4 ([assumptions.md](assumptions.md)) | S3, S12 |
| 3 Sekunden lang kein Heartbeat | Notabschaltung: Der Antrieb bekommt sofort `STOP`, der Rover bremst und bleibt stehen, egal was der Fahrer eingibt | S4, S5, S7, S8, S9, S11 |
| ein einzelner Heartbeat fehlt | wird toleriert, keine Notabschaltung | S6 |
| Akku beim Start nicht über 2 Energieeinheiten | Mission startet nicht | S10 |
| Akku beim Start genau 3 Energieeinheiten | Mission startet, kurze Fahrt, sofort Rückfahrt | S13 |

## Ergebnis eines Laufs

Zwei Ergebnisse werden getrennt gemeldet:

- Mission erfüllt: Der Rover ist auf der automatischen Rückfahrt an der Basis angekommen und hat angehalten.
- Fehler erkannt: Die Notabschaltung wurde ausgelöst.

Beides kann zusammen auftreten (S11). Einen Neustart innerhalb eines Laufs gibt es nicht. Wann die Rückfahrt
beginnt, hängt vom Fahrer ab: Im Stand verbraucht der Rover keine Energie. Fährt der Fahrer wenig, läuft die
Erkundung also weiter, bis der Lauf endet.
