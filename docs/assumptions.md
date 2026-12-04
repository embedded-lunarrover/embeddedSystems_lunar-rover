# Umgebungsannahmen und Parameter (V2)

Hier stehen die Parameter und die Annahmen über die Umgebung. Die anderen Dokumente nennen keine eigenen Werte,
sondern verweisen hierher. Die Anforderungen an die Steuerung stehen in [requirements.md](requirements.md). Alle
Werte der Steuerung sind ganze Zahlen. Nichts ist zufällig.

## Parameter

| Parameter | Wert | Bemerkung |
|---|---|---|
| `DISTANCE_UNIT` | 40 m | Wegeinheit, vorläufig (siehe unten). Die Steuerung kennt den Wert nicht, sie rechnet nur in Wegeinheiten. |
| `AREA_LIMIT` | 4 Wegeinheiten | größter erlaubter Abstand zur Basiszone (R7) |
| `BATTERY_MAX` | 100 Energieeinheiten | volle Ladung |
| `BATTERY_INITIAL` | 0 bis 100 | Akkustand beim Einschalten, je Lauf |
| `BATTERY_RESERVE` | 1 Energieeinheit | So viel ist bei der Ankunft an der Basis mindestens übrig, wie in V1. |
| Verbrauch | 1 Energieeinheit pro Wegeinheit | gefahrene Strecke, im Stand nichts |
| `HEARTBEAT_PERIOD` | 1 s | Abstand der Heartbeats im Normalbetrieb |
| `WATCHDOG_TIMEOUT` | 3 s | Ein einzelner fehlender Heartbeat (Abstand 2 s) wird toleriert. Fehlen zwei in Folge (Abstand 3 s), folgt die Notabschaltung. |
| `SIMULATION_HORIZON` | 20 s | letzte Sekunde eines Szenarios; für eine spätere Vorführung in der 3D-Welt ist keine feste Dauer vorgesehen |

Die Werte müssen diese Bedingungen erfüllen: `AREA_LIMIT ≥ 1`, `BATTERY_RESERVE ≥ 0`,
`BATTERY_RESERVE + 2 ≤ BATTERY_MAX` und `HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1`. Die letzte Bedingung sorgt
dafür, dass im Normalbetrieb nie ein Timeout auftritt und ein einzelner fehlender Heartbeat toleriert wird.

Die Wegeinheit muss so groß sein, dass eine Sekunde Vollgas samt Bremsen und Wenden danach hineinpasst (A3). Aus der
Fahrzeugabstimmung der 3D-Welt schätzen wir dafür gut 30 m und wählen 40 m. Gemessen ist das nicht. Der Wert bleibt
vorläufig, bis ihn die Integrationstests in der 3D-Welt bestätigen. Reicht er nicht, wird er vergrößert. Die
Steuerung ändert sich dadurch nicht.

## Annahmen

### Zeit (A7)

- Die Steuerung rechnet einmal pro Sekunde Simulationszeit, unabhängig von der Rechnergeschwindigkeit. Sekunde t
  ist das Intervall von t bis t + 1. In einer späteren Vorführung in der 3D-Welt soll eine
  Sekunde Simulationszeit eine Sekunde echte Zeit dauern.
- A7: Die Physik darf feiner rechnen, hält sich aber bis zum nächsten Zyklus an den Befehl der Steuerung.

### Fahrer

Der Fahrer darf jederzeit jede Eingabe machen: Gas, Bremse und Lenkung, stufenlos und in jede Richtung. Über sein
Verhalten nehmen wir nichts an. Seine Eingaben wirken nur beim Befehl `MANUAL`. Die Steuerung liest sie nicht.

### Akku und Abstand (A1, A2, A6)

- A1: Der Rover verbraucht 1 Energieeinheit pro Wegeinheit gefahrener Strecke, waagerecht gemessen. Im Stand
  verbraucht er nichts. Mit leerem Akku fährt er nicht. Geladen wird nicht.
- A2: Der Akkustand wird abgerundet gemessen. Der Abstand ist die Luftlinie bis zur Basiszone in Wegeinheiten,
  aufgerundet. Abstand 0 heißt: Der Rover steht in der Basiszone. Fährt er dort noch, gilt Abstand 1. Beide Werte
  sind jede Sekunde ohne Verzögerung verfügbar, auch wenn Heartbeats fehlen.
- A6: Beim Einschalten steht der Rover in der Basiszone.

### Antrieb (A3 bis A5)

- A3, Nachlauf: In einer Sekunde fährt der Rover höchstens eine Wegeinheit. Auch vom Beginn der letzten Sekunde
  `MANUAL` bis er nach dem Wechsel zu `STOP` steht oder nach dem Wechsel zu `RETURN` auf die Basis zufährt, legt er
  zusammen höchstens eine Wegeinheit zurück. Darin stecken Ausrollen, Bremsen und Wenden, für jede Kombination aus
  Gas, Bremse und Lenkung.
- A4, Halt: Mit `STOP` schaltet der Antrieb sofort den Motor ab und bremst voll. Der Rover steht nach dem Nachlauf.
  War er gerade auf dem Rückweg, rollt er dabei geradeaus auf die Basis zu aus.
- A5, Rückfahrt: Mit `RETURN` fährt der Rover nach dem Nachlauf geradeaus auf die Basiszone zu und bleibt darin
  stehen. Vom Beginn des Rückwegs bis zum Stillstand fährt er höchstens so weit, wie der Abstand zu Beginn des
  Rückwegs angibt. Das schließt den kurzen Weg innerhalb der Basiszone bis zum Stillstand ein.
- Der Antrieb fällt nie aus.

Ein Befehl gilt also sofort, die Bewegung folgt verzögert: In der Sekunde, in der `STOP` kommt, beginnt der Rover zu
bremsen. Stehen kann er erst nach dem Nachlauf.

### Heartbeat, Steuerung und Basis

- Im Normalbetrieb kommt ab Sekunde 1 jede Sekunde ein Heartbeat, ohne Verzögerung und höchstens einer pro Sekunde.
  In Sekunde 0 kommt keiner.
- Die einzige Störung: Heartbeats fallen in Sekunden aus, die das Szenario festlegt oder der Bediener in einer
  späteren Vorführung auslöst. Es gibt keine zusätzlichen Heartbeats und keine Zufallsfehler.
- Die Steuerungen rechnen ohne Zeitverbrauch und fallen nie aus. In jeder Sekunde läuft genau ein Zyklus, auch nach
  Missionsende und Notabschaltung. Die Zeit läuft also immer weiter.
- Die Basis ist passiv: Sie lädt nicht und kommuniziert nicht.

## Normalbedingungen

Nur für den Missionsfortschritt (R10) setzen wir zusätzlich voraus:

- Die Heartbeats kommen rechtzeitig: der erste spätestens in Sekunde 2, jeder weitere spätestens 2 Sekunden nach dem
  vorigen. Allgemein: In jedem Zeitfenster von t + 1 bis t + `WATCHDOG_TIMEOUT` − 1 kommt mindestens ein Heartbeat.
- A8, Fortschritt der Umgebung: Jeder Nachlauf endet nach endlich vielen Sekunden. Solange der Rover den Befehl
  `RETURN` bekommt und noch nicht in der Basiszone steht, sinkt der gemessene Abstand nach endlich vielen Sekunden
  wieder. Wie lange das dauert, legen wir nicht fest.

A8 sagt nur, dass die Bewegung vorankommt, nicht dass die Mission endet. R10 soll daraus folgen: Rechtzeitige
Heartbeats halten die Freigabe, der Befehl bleibt also `RETURN`. Der Abstand steigt auf dem Rückweg nie (Regel 3)
und sinkt immer wieder, bis er 0 ist. Dann wechselt die MC nach `COMPLETED`. Über den Fahrer setzen wir auch hier
nichts voraus.

## Was daraus für die gemessenen Werte folgt

Akkustand und Abstand werden getrennt gerundet. Sie ändern sich deshalb unabhängig voneinander: Der Akku kann in
einer Sekunde sinken, in der der Abstand gleich bleibt, und umgekehrt. Aus A1 bis A6 folgen für die gemessenen
ganzen Zahlen drei Regeln:

1. Fahrt: In jeder Sekunde sinkt der Akku um höchstens 1, und der Abstand ändert sich um höchstens 1. Steht der
   Rover, ändert sich nichts.
2. Nachlauf: Vom Beginn der letzten Sekunde `MANUAL` bis zum Ende des Nachlaufs sinkt der Akku insgesamt um höchstens
   1, und der Abstand steigt insgesamt um höchstens 1.
3. Rückweg: Fährt der Rover geradeaus auf die Basis zu, steigt der Abstand nicht. Akku und Abstand sinken im Wechsel:
   Keiner von beiden eilt dem anderen um mehr als 1 voraus. Steht der Rover in der Basiszone, hat der Akku seit
   Beginn des Rückwegs höchstens so viel verloren wie der Abstand.

Die Regeln beschreiben nur, wie sich der Rover bewegt. Keine sagt etwas über den Spielraum oder die Steuerung. Sie
bilden im UPPAAL-Modell die Umgebung (Automat `RoverPhysics`), mit Fahrt, Nachlauf, Rückweg und Stand als eigenen
Abschnitten. Dafür gilt:

- In jeder Sekunde darf die Umgebung jede Änderung wählen, die die Regeln erlauben, auch im Nachlauf nach dem Wechsel
  von `MANUAL` zu `STOP` oder `RETURN`. Keine erlaubte Änderung darf fehlen, nur weil sie eine Anforderung verletzen
  würde.
- Akku und Abstand ändern sich im Modell getrennt, damit auch der Versatz beim Runden vorkommt.
- Die Wertebereiche dürfen R7 und R12 nicht schon erzwingen. Kehrt eine Steuerung zu spät um, muss der Abstand im
  Modell über 4 steigen und der Akku unter den Abstand fallen können. Sonst wären R7 und R12 trivial erfüllt.

## Warum der Akku reichen sollte

Wir nennen den Akkustand minus den Abstand den Spielraum. Die folgende Überlegung ist eine Begründung von Hand,
kein Nachweis. Nachgewiesen sind R7 und R12 mit UPPAAL (E4 und E5 in [verification.md](verification.md)).

- Die Mission beginnt nur an der Basis (Abstand 0) und nur mit einem Akku von mindestens 3.
- Freie Fahrt gibt es nur, solange der Spielraum mindestens 3 und der Abstand höchstens 3 ist. Sonst beginnt in
  derselben Sekunde die Rückfahrt.
- Nach Regel 2 sinkt der Spielraum von dort bis zum Ende des Nachlaufs um höchstens 2. Er bleibt also mindestens 1,
  und der Abstand bleibt höchstens 4.
- Danach steht der Rover, oder er fährt geradeaus zurück. Nach Regel 3 kann der Spielraum unterwegs durch das Runden
  kurz um 1 kleiner erscheinen, bleibt aber mindestens 0. Steht der Rover in der Basiszone, ist er wieder mindestens
  so groß wie zu Beginn des Rückwegs, also mindestens 1.

Daraus kommen die zwei Schranken in R12: unterwegs Akku mindestens Abstand, bei der Ankunft mindestens 1. Keine
Annahme setzt voraus, dass der Akku reicht. Die Physik steckt allein in A3 und A5, also in der Größe der Wegeinheit
und im Verhalten der Rückfahrregel.

## Gebiet

- Erlaubt ist ein Abstand von höchstens 4 (R7).
- Frei fahren darf der Fahrer, solange der gemessene Abstand höchstens 3 ist. Misst die Steuerung 4, beginnt in
  dieser Sekunde die Rückfahrt. Vom letzten Messwert 3 kommt der Rover samt Nachlauf höchstens auf Abstand 4.
- Auch die Energiegrenze wird mit gerundeten Werten geprüft. Die Rückfahrt beginnt deshalb oft etwas früher, als es
  die genauen Werte verlangen würden.

## Wer garantiert was

| | Inhalt |
|---|---|
| Formal verifiziert ([verification.md](verification.md)) | die in [requirements.md](requirements.md) mit V markierten Eigenschaften der Steuerung, im Modell mit der Umgebung aus den drei Regeln |
| Umgebungsannahmen | A1 bis A7 und die drei Regeln daraus; für R10 zusätzlich rechtzeitige Heartbeats und A8 |
| Von der Anbindung der 3D-Welt zu leisten (noch nicht umgesetzt) | Akku nach A1 führen, Akku und Abstand nach A2 melden, die drei Befehle nach A4 und A5 ausführen, die Steuerung jede Sekunde aufrufen (A7) |
| Durch Integrationstests zu prüfen (noch offen) | A3 mit dem Wert von `DISTANCE_UNIT`, A5 samt Halt in der Basiszone, A8 und die drei Regeln an den gemessenen Werten |

## Drei Arten von Prüfumgebung

| | Umgebung | Was sie zeigt |
|---|---|---|
| Formales Modell (UPPAAL) | wählt in jeder Sekunde jede Änderung, die die drei Regeln erlauben, mit Nachlauf und Versatz beim Runden | Eigenschaften für alle so möglichen Abläufe |
| Kernsimulation (Szenarien S1 bis S13) | fester, einfachster Fall der Regeln | genau einen erwarteten Ablauf je Szenario, mit dem generierten Code |
| 3D-Welt (Integrationstests, noch nicht umgesetzt) | Rapier-Physik, Fahrer live oder nach Plan | ob die Physik die Annahmen einhält; keine festen Werte je Sekunde |

### Kernsimulation

Die Szenarien laufen ohne 3D-Physik. Es gibt keinen Nachlauf, und Akku und Abstand sinken auf dem Rückweg in
derselben Sekunde. Bei voller Fahrt legt der Rover eine Wegeinheit pro Sekunde zurück. Der Fahrer macht in jeder
Sekunde eine von drei Eingaben:

| Eingabe | Wirkung bei `MANUAL` |
|---|---|
| `HALT` | Der Rover steht. Akkustand und Abstand bleiben gleich. |
| `WEG` | Akkustand −1, Abstand +1 |
| `HIN` | Akkustand −1, Abstand −1; an der Basis wie `HALT` |

Bei `RETURN` sinken Akkustand und Abstand jede Sekunde um 1, bis der Abstand 0 ist. Bei `STOP` steht der Rover sofort.

### Anbindung der 3D-Welt (noch nicht umgesetzt)

Dieser Abschnitt beschreibt, was eine spätere Anbindung leisten muss. Umgesetzt ist sie nicht, und keiner der
folgenden Integrationstests wurde ausgeführt. Die Aufgabe verlangt keine 3D-Welt; alle Nachweise stammen aus dem
UPPAAL-Modell und der Kernsimulation.

Die freie Fahrt bleibt, wie sie ist: Gamepad und Tastatur, stufenlos, freie Kamera, Mondschwerkraft, Federung, Gas,
Bremse, Lenkung, Gelände und die bestehende Rapier-Physik. Es gibt eine einzige Betriebsart; die generierten
Steuerungen laufen immer mit. Die 3D-Welt muss zusätzlich:

- einen Akku nach A1 führen (heute gibt es keinen) und jede Sekunde Akkustand und Abstand nach A2 an die Steuerung
  geben;
- den Befehl umsetzen: `MANUAL` gibt die Eingaben des Fahrers unverändert weiter, `STOP` schaltet den Motor ab und
  bremst voll (die Schranke dafür gibt es schon), `RETURN` übergibt an eine einfache Rückfahrregel nach A5;
- die Rückfahrregel langsam in die Basiszone rollen lassen, damit der Weg bis zum Stillstand A5 einhält. Das Aufrunden
  des Abstands lässt dafür meist Platz, aber nicht in jedem Fall. Reicht er nicht, wird der Haltweg beim Aufrunden
  mitgezählt;
- im Gebiet keine festen Hindernisse haben, damit die Rückfahrt geradeaus gelingt; die Landefähre liegt ganz in der
  Basiszone;
- das Zurücksetzen zur Basis und das automatische Aufrichten als Ende des Laufs behandeln, weil sie den Rover
  versetzen.

Integrationstests in der 3D-Welt sollen dann prüfen, was sich nicht beweisen lässt:

- A3: von voller Fahrt mit Boost, auch bergab und in scharfer Kurve, bis zum Stillstand oder zur Ausrichtung auf die
  Basis höchstens eine Wegeinheit;
- A5 und A8: Die Rückfahrt verläuft geradeaus, kommt an und hält in der Basiszone, ohne weiter zu fahren, als der
  Abstand zu Beginn des Rückwegs angab;
- in jeder Sekunde die drei Regeln an den gemessenen Werten, dazu Akku mindestens Abstand und Abstand höchstens 4.

Hält die Physik eine Annahme nicht ein, gelten die Aussagen der Verifikation für diesen Lauf nicht. Dann wird die
Wegeinheit vergrößert oder die Höchstgeschwindigkeit gesenkt, nicht das Modell geschwächt.

## Grenzen des Modells

- Die Wegeinheit ist grob. Die Steuerung greift deshalb früher ein als unbedingt nötig, und die Akkuanzeige springt
  nur einmal pro Wegeinheit.
- Das Akkumodell ist linear und berücksichtigt nur die gefahrene Strecke, nicht die Steigung.
- Es gibt keine Hindernisse und keine Wegplanung. Am Rand des Gebiets kann der Fahrer nicht selbst umkehren; die
  Rückfahrt beginnt.
- Wie lange Nachlauf und Rückfahrt dauern, ist nicht garantiert.
- Feiner als 1 Sekunde wird nichts aufgelöst. Grenzfälle werden deshalb mit ±1 Sekunde geprüft.

## Modelländerung

Für die geforderte Modelländerung wurde `WATCHDOG_TIMEOUT` von 3 auf 4 s geändert ([simulation.md](simulation.md),
[validation.md](validation.md)). Betroffen sind die Anforderungen R8 und R9, die
Normalbedingung von R10 und die Szenarien S4, S5, S6, S7, S8, S9 und S11. Der neue Wert muss
`HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1` erfüllen.
