# Anforderungen (V1)

Die Zeit zählt in Sekunden ab dem Einschalten (Sekunde 0). Die Steuerung rechnet einmal pro Sekunde. Die Strecke
besteht aus den Feldern 0 bis 5: Die Basis ist Feld 0, das Ziel Feld 5. Der Akku hat höchstens 100 Energieeinheiten.

Alle Anforderungen gelten in jedem Lauf, egal mit welchem Akkustand der Rover startet und welche Heartbeats
ausfallen. Nur Anforderung 10 gilt ausschließlich unter Normalbedingungen ([assumptions.md](assumptions.md)). Geprüft
wird jede Sekunde des Protokolls. Wird ein Kriterium in einer einzigen Sekunde verletzt, ist die Anforderung nicht
erfüllt.

## Anforderungstabelle

| ID | Anforderung | Kategorie | Akzeptanzkriterium |
|---|---|---|---|
| R1 | Der Rover startet seine Mission nur, wenn der Akku beim Einschalten mehr als 6 Energieeinheiten hat. | Funktionalität | Bei 7 oder mehr Energieeinheiten will der Rover ab Sekunde 0 vorwärts fahren. Bei 6 oder weniger will er während des ganzen Laufs nicht fahren und bleibt an der Basis. |
| R2 | Der Rover fährt selbstständig zum Ziel. Sobald er das Ziel erreicht oder der Akku auf 6 Energieeinheiten sinkt, fährt er zur Basis zurück. | Funktionalität | Der Rover kehrt genau in der Sekunde um, in der er auf Feld 5 steht oder der Akku 6 oder weniger Energieeinheiten hat, und nicht früher. Treten beide Gründe gleichzeitig ein, kehrt er nur einmal um. Auf der Rückfahrt hat der Akku immer mindestens eine Energieeinheit mehr, als der restliche Weg Felder hat. |
| R3 | Sobald der Rover die Basis erreicht, hält er an. Danach fährt er nicht mehr los. | Funktionalität | In der Sekunde, in der der Rover wieder auf Feld 0 steht, meldet er „Mission erfüllt“ und will nicht mehr fahren. Bis zum Ende des Laufs bleibt er auf Feld 0. |
| R4 | Die Sicherheitssteuerung hat Vorrang vor der Missionssteuerung. Ohne Freigabe der Sicherheitssteuerung bekommt der Antrieb immer den Befehl STOP. | Sicherheit | Schon beim Einschalten und in jeder Sekunde gilt: Ohne Freigabe geht STOP an den Antrieb, egal was die Missionssteuerung will. Mit Freigabe geht genau der Wunsch der Missionssteuerung an den Antrieb. |
| R5 | Der Rover darf erst losfahren, nachdem ein Heartbeat angenommen wurde. | Sicherheit | Beim Einschalten gibt es keine Freigabe. Vor dem ersten angenommenen Heartbeat bewegt sich der Rover nicht. Ab dem ersten angenommenen Heartbeat besteht die Freigabe, bis eine Notabschaltung ausgelöst wird. |
| R6 | Nach einer Notabschaltung fährt der Rover nicht automatisch weiter. | Sicherheit | Ab der Notabschaltung bleibt der Rover bis zum Ende des Laufs auf seinem Feld stehen und der Antrieb bekommt nur STOP. Das gilt auch, wenn wieder Heartbeats kommen. |
| R7 | Der Rover verlässt die Strecke zwischen Basis und Ziel nicht. | Sicherheit | Die Position liegt immer zwischen Feld 0 und Feld 5. Auf Feld 5 bekommt der Antrieb nie den Befehl vorwärts, auf Feld 0 nie den Befehl rückwärts. |
| R8 | Bleibt der Heartbeat 3 Sekunden aus, hält der Rover sofort an. | Zeitverhalten, Sicherheit | Genau 3 Sekunden nach dem letzten angenommenen Heartbeat wird die Notabschaltung ausgelöst, keine Sekunde früher oder später. Kam noch nie ein Heartbeat, zählen die 3 Sekunden ab dem Einschalten. Ab dieser Sekunde bekommt der Antrieb STOP und der Rover bewegt sich nicht mehr. |
| R9 | Ein einzelner fehlender Heartbeat führt nicht zur Notabschaltung. | Zeitverhalten | Ein Heartbeat, der 1 oder 2 Sekunden nach dem letzten angenommenen kommt, wird angenommen, und die 3 Sekunden beginnen neu. Ein Heartbeat, der genau 3 Sekunden danach kommt, ist zu spät: Die Notabschaltung wird trotzdem ausgelöst. Kommt der erste Heartbeat spätestens in Sekunde 2 und jeder weitere höchstens 2 Sekunden nach dem vorigen, gibt es nie eine Notabschaltung. |
| R10 | Hat der Akku genug Energie und kommen die Heartbeats rechtzeitig, kehrt der Rover zur Basis zurück. | Fortschritt | Hat der Akku beim Start 7 oder mehr Energieeinheiten und kommen die Heartbeats rechtzeitig (wie in Anforderung R9), kehrt der Rover spätestens in Sekunde 7 um. Spätestens 5 Sekunden danach ist er wieder an der Basis. |

Anmerkungen:

- Anforderung R7 bezieht sich bewusst auf den Befehl an den Antrieb. Die Strecke endet zwar an Feld 0 und Feld 5,
  aber die Steuerung soll gar nicht erst versuchen, darüber hinaus zu fahren.
- Bei Anforderung R8 sind bis zur Notabschaltung noch bis zu 3 Fahrschritte möglich: in der Sekunde des letzten
  Heartbeats und in den zwei Sekunden danach.
- Die Grenze „Sekunde 7“ in Anforderung R10 ergibt sich so: Der erste Heartbeat kommt spätestens in Sekunde 2,
  danach braucht der Rover höchstens 5 Sekunden bis zum Ziel.
- Welche Zustände und Signale hinter den Begriffen stehen, beschreiben [architecture.md](architecture.md) und
  [interfaces.md](interfaces.md).

## Geplanter Nachweis

| ID | Geplante Prüfung | Szenarien |
|---|---|---|
| R1 | V: Die Mission läuft nur, wenn der Startakku über 6 lag. S | S1, S10 |
| R2 | V: Auf der Hinfahrt ist der Rover vor dem Ziel und der Akku über 6. Auf der Rückfahrt hat der Akku mindestens Position + 1. I: Nach der Hinfahrt kommt nur die Rückfahrt. S | S1, S2, S3, S5, S6 |
| R3 | V: Auf der Rückfahrt ist der Rover nicht an der Basis, nach dem Missionsende immer an der Basis. I: Das Missionsende wird nicht verlassen. S | S1, S2, S3, S6, S11 |
| R4 | V: Sicherheitseigenschaft 1 (gilt immer). I: alle 6 Kombinationen aus Freigabe und Wunsch. S | alle |
| R5 | V: Freigabe genau im Zustand `OPERATIONAL`; vor dem ersten Heartbeat steht der Rover an der Basis. S | alle |
| R6 | I: Die Notabschaltung wird nicht verlassen. S | S4, S5, S7, S8, S9, S11 |
| R7 | V: Sicherheitseigenschaft 2 (gilt immer). S | alle |
| R8 | V: zeitbeschränkte Eigenschaft. Eine Uhr der Umgebung misst die Zeit seit dem letzten Heartbeat; zur Frist muss die Notabschaltung da sein. Nicht zu früh: keine eigene Abfrage, Begründung über Anforderung R9 ([verification.md](verification.md)). S | S4, S5, S7, S8, S9, S11 |
| R9 | V: keine Notabschaltung, wenn die Umgebung nur rechtzeitige Heartbeats sendet. I: Der Timeout wird vor dem Heartbeat geprüft. S | S1, S2, S3, S6, S7, S10 |
| R10 | V: Fortschrittseigenschaft unter Normalbedingungen: Nach dem Einschalten kehrt der Rover irgendwann um, und nach dem Umkehren erreicht er immer die Basis. S | S1, S2, S3, S6 |

V = formale Verifikation mit UPPAAL. Sie gilt für alle Abläufe des Verifikationsmodells, aber nicht automatisch für
den generierten Code. S = Simulation des generierten Codes mit den Szenarien aus [scenarios.md](scenarios.md). Sie
gilt nur für diese 11 Läufe. I = Inspektion der Dokumente oder der Modellstruktur.

Zur Verifikation gehören außerdem:

- Deadlock-Freiheit des Gesamtsystems mit Umgebung. Die Endzustände sind keine Deadlocks, weil die Zeit weiterläuft.
- Erreichbarkeit als Plausibilitätsprüfung: beide Gründe für die Umkehr, die Notabschaltung, das Missionsende, ein
  fehlender Heartbeat, eine nicht gestartete Mission und die Voraussetzung jeder Eigenschaft. Erreichbarkeit allein
  belegt kein gefordertes Verhalten.
- Anforderung 10 darf nicht trivial erfüllt sein: Der Rover muss wirklich vorwärts und wieder zurück fahren.
- ein Gegenbeispiel aus einer absichtlich fehlerhaften Modellvariante: einer Arbitrierung ohne Sicherheitsprüfung.

Die durchgeführte Verifikation und ihre Ergebnisse stehen in [verification.md](verification.md).
