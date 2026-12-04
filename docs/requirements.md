# Anforderungen (V2)

Die Zeit zählt in Sekunden ab dem Einschalten (Sekunde 0). Die Steuerung rechnet einmal pro Sekunde. Der Fahrer
fährt frei. Die Steuerung kennt von der Fahrt nur zwei ganze Zahlen:

- den Akkustand in Energieeinheiten, höchstens 100;
- den Abstand zur Basis in Wegeinheiten (Luftlinie bis zur Basiszone, aufgerundet). Abstand 0 heißt: Der Rover steht
  in der Basiszone. Das Gebiet reicht bis Abstand 4.

Fahren kostet 1 Energieeinheit pro Wegeinheit, Stehen kostet nichts. Für die Rückfahrt braucht der Rover also so
viele Energieeinheiten, wie der Abstand beträgt. Das rechnet die Missionssteuerung selbst aus.

Die Werte der Parameter und die Annahmen A1 bis A8 stehen in [assumptions.md](assumptions.md). Alle Anforderungen
gelten in jedem Lauf, egal mit welchem Akkustand der Rover startet, welche Heartbeats ausfallen und was der Fahrer
eingibt. R7 und R12 setzen voraus, dass die Umgebung die Annahmen A1 bis A7 einhält. R10 gilt nur unter
Normalbedingungen.

Ein Befehl wirkt sofort, die Bewegung folgt verzögert. Bekommt der Antrieb `STOP`, bremst der Rover in derselben
Sekunde und steht nach dem Nachlauf (A3, A4). Anforderungen an den Befehl gelten ab der genannten Sekunde.

Geprüft wird jede Sekunde des Protokolls. Wird ein Kriterium in einer einzigen Sekunde verletzt, ist die
Anforderung nicht erfüllt.

## Anforderungstabelle

| ID | Anforderung | Kategorie | Akzeptanzkriterium |
|---|---|---|---|
| R1 | Der Rover startet seine Mission nur, wenn der Akku beim Einschalten mehr als 2 Energieeinheiten hat. | Funktionalität | Bei 3 oder mehr Energieeinheiten ist die Mission ab Sekunde 0 in der Erkundung. Bei 2 oder weniger will der Rover während des ganzen Laufs nicht fahren und bleibt an der Basis, egal was der Fahrer eingibt. |
| R2 | In der Erkundung entscheidet die Missionssteuerung selbst, zur Basis zurückzukehren, sobald eine weitere Sekunde freie Fahrt nicht genug Energie für Rückweg und Reserve übrig ließe oder der Rover den Rand des Gebiets erreicht. Auf der Rückfahrt wirken die Eingaben des Fahrers nicht. | Funktionalität | Die MC wechselt genau in der Sekunde von der Erkundung zur Rückfahrt, in der der Akkustand höchstens Abstand + 2 beträgt oder der Abstand 4 erreicht, und nicht früher. Treffen beide Gründe zusammen, wechselt sie nur einmal. Auf der Rückfahrt ist der Fahrwunsch in jeder Sekunde `RETURN`, egal was der Fahrer eingibt. Welcher Befehl an den Antrieb geht, entscheidet weiter die Arbitrierung (R4). |
| R3 | Sobald der Rover auf der Rückfahrt die Basis erreicht, hält er an. Danach fährt er nicht mehr los. | Funktionalität | Misst die Steuerung auf der Rückfahrt Abstand 0, meldet der Rover in derselben Sekunde „Mission erfüllt“ und will nicht mehr fahren. Beginnt die Rückfahrt an der Basis, kommt die Meldung eine Sekunde später. Bis zum Ende des Laufs bleibt er an der Basis, egal was der Fahrer eingibt. |
| R4 | Die Sicherheitssteuerung hat Vorrang vor der Missionssteuerung. Ohne Freigabe der Sicherheitssteuerung bekommt der Antrieb immer den Befehl STOP. | Sicherheit | Schon beim Einschalten und in jeder Sekunde gilt: Ohne Freigabe geht STOP an den Antrieb, egal was die Missionssteuerung oder der Fahrer will. Mit Freigabe geht genau der Wunsch der Missionssteuerung an den Antrieb. |
| R5 | Der Rover darf erst losfahren, nachdem ein Heartbeat angenommen wurde. | Sicherheit | Beim Einschalten gibt es keine Freigabe. Vor dem ersten angenommenen Heartbeat bewegt sich der Rover nicht. Ab dem ersten angenommenen Heartbeat besteht die Freigabe, bis eine Notabschaltung ausgelöst wird. |
| R6 | Nach einer Notabschaltung fährt der Rover nicht automatisch weiter. | Sicherheit | Ab der Notabschaltung bekommt der Antrieb bis zum Ende des Laufs nur STOP, auch wenn wieder Heartbeats kommen, die MC noch wechselt oder der Fahrer etwas eingibt. Der Rover bremst, steht nach dem Nachlauf und fährt nicht wieder an. |
| R7 | Der Rover verlässt das Gebiet um die Basis nicht. | Sicherheit | Der Abstand ist in jeder Sekunde höchstens 4. |
| R8 | Bleibt der Heartbeat 3 Sekunden aus, bekommt der Antrieb sofort STOP. | Zeitverhalten, Sicherheit | Genau 3 Sekunden nach dem letzten angenommenen Heartbeat wird die Notabschaltung ausgelöst, keine Sekunde früher oder später. Kam noch nie ein Heartbeat, zählen die 3 Sekunden ab dem Einschalten. Ab dieser Sekunde bekommt der Antrieb STOP; der Rover steht nach dem Nachlauf. |
| R9 | Ein einzelner fehlender Heartbeat wird toleriert und führt nicht zur Notabschaltung. | Zeitverhalten | Ein Heartbeat, der 1 oder 2 Sekunden nach dem letzten angenommenen kommt, wird angenommen, und die 3 Sekunden beginnen neu. Ein Heartbeat, der genau 3 Sekunden danach kommt, ist zu spät: Die Notabschaltung wird trotzdem ausgelöst. Kommt der erste Heartbeat spätestens in Sekunde 2 und jeder weitere höchstens 2 Sekunden nach dem vorigen, gibt es nie eine Notabschaltung. |
| R10 | Kommen die Heartbeats rechtzeitig, erreicht der Rover nach Beginn der Rückfahrt die Basis. | Fortschritt | Unter Normalbedingungen (rechtzeitige Heartbeats, A8) meldet der Rover nach Beginn der Rückfahrt nach endlich vielen Sekunden „Mission erfüllt“. A8 setzt nur voraus, dass Nachlauf und Rückweg vorankommen, nicht dass die Mission endet. |
| R11 | In der Erkundung fährt der Fahrer den Rover frei, sonst nie. | Funktionalität, Sicherheit | Der Antrieb bekommt `MANUAL` genau dann, wenn die Missionssteuerung in der Erkundung ist und die Freigabe besteht. |
| R12 | Der Akku reicht immer für die Rückfahrt zur Basis und eine Reserve von 1 Energieeinheit. | Sicherheit | Sobald die Mission begonnen hat, ist der Akkustand in jeder Sekunde mindestens so groß wie der Abstand (Reserve unterwegs). Steht der Rover auf der Rückfahrt in der Basiszone, hat er mindestens 1 Energieeinheit (Reserve bei der Ankunft). Startet die Mission nicht, fährt der Rover nie; dann gilt nur R1. |

Anmerkungen:

- R1 bis R10 haben dieselben IDs wie in V1. R4, R5, R8 und R9 sind inhaltlich unverändert. R11 und R12 sind neu.
- Die Zahl 2 in R1 und R2 ist die Reserve von 1 plus 1 für die nächste Sekunde: Ab dem Beginn einer Sekunde freier
  Fahrt kommt der Rover bis zum Anhalten oder Umkehren höchstens eine Wegeinheit weit (A3). Das kostet höchstens 1
  Energieeinheit und verlängert den Rückweg um höchstens 1.
- Der größte erlaubte Abstand ist 4. Die Rückfahrt beginnt schon, sobald die Steuerung Abstand 4 misst. Eine weitere
  Sekunde samt Nachlauf könnte den Rover sonst über den Rand bringen.
- Unterwegs kann der Spielraum durch das Runden kurz um 1 kleiner erscheinen. Deshalb verlangt R12 unterwegs nur
  „Akku mindestens Abstand“ und die Reserve von 1 erst bei der Ankunft. Die Begründung steht in
  [assumptions.md](assumptions.md).
- Bei Anforderung R8 kann der Rover bis zur Notabschaltung noch bis zu 3 Sekunden fahren: in der Sekunde des letzten
  Heartbeats und in den zwei Sekunden danach. Danach bremst er.
- In V1 verlangte R10, dass der Rover spätestens in Sekunde 7 umkehrt und 5 Sekunden später an der Basis ist. Beides
  ist nicht mehr möglich: Wann die Rückfahrt beginnt, bestimmt der Fahrer, und wie lange sie dauert, hängt von
  Bremsen, Wenden und Gelände in der Physik ab. R10 nennt deshalb keine Frist. Die Zeitbedingung des Systems ist R8.
- Welche Zustände und Signale hinter den Begriffen stehen, beschreiben [architecture.md](architecture.md) und
  [interfaces.md](interfaces.md).

## Nachweis

So werden die Anforderungen geprüft. Die Ergebnisse stehen in [verification.md](verification.md) und
[validation.md](validation.md).

| ID | Prüfung | Szenarien |
|---|---|---|
| R1 | V: Die Mission läuft nur, wenn der Startakku über 2 lag. S | S1, S10, S13 |
| R2 | V: In der Erkundung ist der Akkustand mindestens Abstand + 3 und der Abstand höchstens 3 (nicht zu spät). Auf der Rückfahrt ist der Fahrwunsch `RETURN`. I: Der Wechsel zur Rückfahrt hat genau diese Bedingung (nicht zu früh); nach der Erkundung kommt nur die Rückfahrt. S | S1, S2, S3, S5, S12, S13 |
| R3 | V: Im Missionsende ist der Abstand 0 und der Fahrwunsch `STOP`. I: Das Missionsende wird nicht verlassen. S | S1, S2, S3, S11, S12, S13 |
| R4 | V: Sicherheitseigenschaft 1 (gilt immer). I: alle 6 Kombinationen aus Freigabe und Wunsch. S | alle |
| R5 | V: Freigabe genau im Zustand `OPERATIONAL`; vor dem ersten Heartbeat bekommt der Antrieb nur `STOP`. S | alle |
| R6 | I: Die Notabschaltung wird nicht verlassen. S | S4, S5, S7, S8, S9, S11 |
| R7 | V: Sicherheitseigenschaft 2 (gilt immer). S | alle, besonders S3 und S12 |
| R8 | V: Eine Uhr der Umgebung misst die Zeit seit dem letzten angenommenen Heartbeat bzw. seit dem Einschalten. Nicht zu spät: Erreicht sie 3 s, ist die Notabschaltung da. Nicht zu früh: Ist die Notabschaltung da, hat die Uhr dabei 3 s erreicht. S | S4, S5, S6, S7, S8, S9, S11 |
| R9 | V: keine Notabschaltung, wenn die Umgebung nur rechtzeitige Heartbeats sendet. I: Der Timeout wird vor dem Heartbeat geprüft. S | S1, S2, S3, S6, S7, S10, S12, S13 |
| R10 | V: Fortschrittseigenschaft unter Normalbedingungen: Nach Beginn der Rückfahrt erreicht die MC immer `COMPLETED`. Die Umgebung garantiert dabei nur A8. S | S1, S2, S3, S6, S12, S13 |
| R11 | V: `MANUAL` genau in `EXPLORING` mit Freigabe. S | alle |
| R12 | V: Sicherheitseigenschaft 3 (gilt immer, sobald die Mission begonnen hat) und Reserve bei der Ankunft. S | alle, besonders S3 und S13 |

V = formale Verifikation mit UPPAAL (Stufe 03). Sie gilt für alle Abläufe des Verifikationsmodells,
aber nicht automatisch für den generierten Code und nicht für die 3D-Welt. Die Umgebung im Modell folgt den drei
Regeln aus [assumptions.md](assumptions.md): Sie darf jede erlaubte Änderung wählen, auch im Nachlauf, und ihre
Wertebereiche dürfen R7 und R12 nicht schon erzwingen. S = Simulation des generierten Codes in der Kernsimulation
mit den Szenarien aus [scenarios.md](scenarios.md). Sie gilt nur für diese 13 Läufe. I = Inspektion der Dokumente
oder der Modellstruktur. Ob die 3D-Welt die Annahmen einhält, müssen eigene Integrationstests zeigen. Die 3D-Welt ist noch nicht angebunden,
diese Tests gibt es also noch nicht ([assumptions.md](assumptions.md)).

Zur Verifikation gehören außerdem:

- Deadlock-Freiheit des Gesamtsystems mit Umgebung und Fahrer. Die Endzustände sind keine Deadlocks, weil die Zeit
  weiterläuft.
- Erreichbarkeit als Plausibilitätsprüfung: beide Gründe für die Rückfahrt, ein Nachlauf mit größtmöglicher Änderung,
  ein Rückweg, auf dem der Akku dem Abstand vorauseilt, die Notabschaltung, das Missionsende,
  ein fehlender Heartbeat, eine nicht gestartete Mission und die Voraussetzung jeder Eigenschaft. Erreichbarkeit
  allein belegt kein gefordertes Verhalten.
- Anforderung R10 darf nicht trivial erfüllt sein: Der Rover muss wirklich von der Basis weg und wieder zurück
  fahren.
- Gegenbeispiele aus absichtlich fehlerhaften Modellvarianten: eine Arbitrierung ohne Sicherheitsprüfung und eine
  MC, die zu spät umkehrt. Die zweite zeigt, dass das Modell Verstöße gegen R7 und R12 überhaupt erkennen kann.

Die Ergebnisse der formalen Verifikation stehen in [verification.md](verification.md), die Codegenerierung in
[codegen.md](codegen.md), die Kernsimulation mit den Szenarien in [simulation.md](simulation.md).
