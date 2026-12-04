# Formale Modelle (V2)

Das formale Modell steht in [`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml) und ist für das
Werkzeug UPPAAL geschrieben. Es enthält die beiden Steuerungen und eine Umgebung, in der sie geprüft werden. Für die
Codegenerierung sind die Steuerungen zusätzlich als Statecharts in itemis CREATE abgebildet. Signale, Parameter und
der Ablauf einer Sekunde stehen in [interfaces.md](interfaces.md) und [assumptions.md](assumptions.md).

## Aufbau

Das Modell besteht aus vier Automaten:

| Automat | Aufgabe |
|---|---|
| `MissionController` | Missionssteuerung |
| `SafetyController` | Sicherheitssteuerung mit Watchdog |
| `ClockAndHeartbeat` | Takt, Heartbeats und Arbitrierung |
| `RoverPhysics` | Fahrzeugphysik des Rovers: wie sich Akkustand und Abstand ändern |

Die Steuerungen reagieren nur auf zwei Taktsignale: `step` (rechnen) und `tick` (eine Sekunde ist vorbei). Zeit
vergeht nur, während der Rover den Befehl ausführt. In den Diagrammen sind Pfeile mit „wann / was dann passiert“
beschriftet. Passt kein Pfeil, bleibt der Automat in seinem Zustand.

## Missionssteuerung

```mermaid
stateDiagram-v2
  %% template: MissionController
  direction LR
  state "Warten (IDLE)" as IDLE
  state "Erkundung (EXPLORING)" as EXPLORING
  state "Rückfahrt (RETURNING)" as RETURNING
  state "Mission erfüllt (COMPLETED)" as COMPLETED
  [*] --> IDLE
  IDLE --> EXPLORING: Akku über Abstand + 2 und Abstand unter 4 / will MANUAL
  EXPLORING --> RETURNING: Akku höchstens Abstand + 2 oder Abstand 4 / will RETURN
  RETURNING --> COMPLETED: Abstand 0 / will STOP
```

Die Missionssteuerung rechnet den Energiebedarf selbst aus. Für den Rückweg braucht der Rover so viele
Energieeinheiten, wie der Abstand beträgt, dazu 1 als Reserve. Eine weitere Sekunde freie Fahrt kann 1 kosten und den
Rückweg um 1 verlängern. Deshalb lässt die Steuerung den Fahrer nur fahren, solange der Akku mehr als Abstand + 2
hat und der Rand des Gebiets noch nicht erreicht ist.

## Sicherheitssteuerung

Unverändert gegenüber V1.

```mermaid
stateDiagram-v2
  %% template: SafetyController
  direction LR
  state "Warten auf Heartbeat (INIT)" as INIT
  state "Fahrbetrieb (OPERATIONAL)" as OPERATIONAL
  state "Notabschaltung (EMERGENCY_STOP)" as EMERGENCY_STOP
  [*] --> INIT
  INIT --> OPERATIONAL: Heartbeat / Freigabe, Watchdog auf 0
  OPERATIONAL --> OPERATIONAL: Heartbeat / Watchdog auf 0
  INIT --> EMERGENCY_STOP: 3 s ohne Heartbeat / keine Freigabe
  OPERATIONAL --> EMERGENCY_STOP: 3 s ohne Heartbeat / Freigabe weg
  INIT --> INIT: Sekunde vorbei / Watchdog + 1
  OPERATIONAL --> OPERATIONAL: Sekunde vorbei / Watchdog + 1
```

Der Watchdog ist ein Zähler und keine Uhr von UPPAAL. Mit einer Uhr ließe sich die Deadlock-Freiheit in UPPAAL 5.0.0
nicht prüfen; das hat sich in V1 gezeigt.

## Umgebung: Takt und Heartbeats

Eine Runde im Diagramm ist eine Sekunde. Auf dem Weg von „Befehl festlegen“ nach „1 Sekunde fahren“ arbeitet die
Arbitrierung: Ohne Freigabe wird der Befehl `STOP`, sonst gleich dem Fahrwunsch.

```mermaid
stateDiagram-v2
  %% template: ClockAndHeartbeat
  direction LR
  state "Einschalten (POWER_ON)" as POWER_ON
  state "Steuerungen entscheiden (COMPUTE)" as COMPUTE
  state "Befehl festlegen (ARBITRATE)" as ARBITRATE
  state "1 Sekunde fahren (EXECUTE)" as EXECUTE
  state "Heartbeat? (SENSE)" as SENSE
  [*] --> POWER_ON
  POWER_ON --> COMPUTE: Startakku und Art des Laufs wählen
  COMPUTE --> ARBITRATE: Takt an beide Steuerungen
  ARBITRATE --> EXECUTE: Arbitrierung / Befehl an den Antrieb
  EXECUTE --> SENSE: nach genau 1 s / Rover hat sich bewegt, Watchdog zählt
  SENSE --> COMPUTE: Heartbeat kommt rechtzeitig / Uhr auf 0
  SENSE --> COMPUTE: Heartbeat kommt nach Ablauf der Frist
  SENSE --> COMPUTE: Heartbeat fällt aus
```

Beim Einschalten wählt die Umgebung einen Startakku von 0 bis 100. Sie legt außerdem fest, ob in diesem Lauf die
Normalbedingungen gelten: rechtzeitige Heartbeats und Fortschritt der Bewegung (A8). Ohne Normalbedingungen kann jeder
Heartbeat ausfallen, und der Rover darf beliebig lange stehen bleiben. UPPAAL prüft alle diese Möglichkeiten.

Eine Uhr der Umgebung misst die Zeit seit dem letzten rechtzeitigen Heartbeat bzw. seit dem Einschalten.
Rechtzeitig heißt: weniger als 3 s nach dem vorigen (R8, R9). Ein Heartbeat nach Ablauf der Frist wird gesendet,
setzt die Uhr aber nicht zurück. Die Uhr liest keinen Zustand der Steuerungen. Mit ihr prüft die Verifikation, ob
die Sicherheitssteuerung genau zur richtigen Sekunde abschaltet ([verification.md](verification.md)). Welche
Heartbeats kommen, schränkt sie nicht ein.

## Umgebung: Rover

Der Rover-Automat kennt weder Koordinaten noch Geschwindigkeit. Er arbeitet nur mit den beiden Messwerten. Am Ende
jeder Sekunde sinkt der Akku um 0 oder 1, und der Abstand ändert sich um −1, 0 oder +1. Die Umgebung darf jede
Kombination wählen, die die drei Regeln aus [assumptions.md](assumptions.md) erlauben. Die Zustände sind die
Abschnitte einer Fahrt; sie geben an, wie sich der Rover in der letzten Sekunde bewegt hat.

```mermaid
stateDiagram-v2
  %% template: RoverPhysics
  direction LR
  state "Stand (STANDING)" as STANDING
  state "Fahrt (DRIVING)" as DRIVING
  state "Nachlauf (OVERRUN)" as OVERRUN
  state "Rückweg (HOMING)" as HOMING
  [*] --> STANDING
  STANDING --> DRIVING: MANUAL
  DRIVING --> DRIVING: MANUAL
  OVERRUN --> DRIVING: MANUAL
  HOMING --> DRIVING: MANUAL
  DRIVING --> OVERRUN: STOP oder RETURN
  OVERRUN --> OVERRUN: STOP oder RETURN, nur ohne A8
  DRIVING --> STANDING: STOP
  OVERRUN --> STANDING: STOP
  HOMING --> STANDING: STOP
  STANDING --> HOMING: RETURN
  DRIVING --> HOMING: RETURN
  OVERRUN --> HOMING: RETURN
  HOMING --> HOMING: STOP oder RETURN
```

| Abschnitt | Was sich in einer Sekunde ändern darf |
|---|---|
| Stand | nichts |
| Fahrt | Akku und Abstand nach Regel 1, in jeder Kombination. Der Fahrer darf alles. |
| Nachlauf | Regel 2: seit Beginn der letzten Sekunde `MANUAL` insgesamt höchstens 1 Energieeinheit weniger und 1 Wegeinheit weiter weg |
| Rückweg | Regel 3: Der Abstand steigt nicht, Akku und Abstand sinken im Wechsel, bei der Ankunft hat der Akku höchstens so viel verloren wie der Abstand. Bei `STOP` rollt der Rover so aus (A4). |

Abstand 0 heißt: Der Rover steht in der Basiszone. Im Nachlauf und auf dem Rückweg ändert sich dann nichts mehr. Nur
mit `MANUAL` kann der Fahrer wieder losfahren. Ein Nachlauf kann auch sofort vorbei sein, deshalb führen Pfeile
direkt von der Fahrt in den Stand und auf den Rückweg.

Die Wertebereiche sind bewusst weit. Der Akku darf bis 0 sinken und der Abstand bis 5 steigen, also über den Rand des
Gebiets hinaus. Kehrte eine Steuerung zu spät um, verließe der Rover im Modell das Gebiet, oder der Akku fiele unter
den Abstand. Die Anforderungen R7 und R12 sind also nicht schon durch die Wertebereiche erfüllt. Höher als 5 muss der
Abstand nicht gehen, denn bei 5 ist R7 bereits verletzt.

## Fortschritt (A8)

Für die Anforderung R10 setzt [assumptions.md](assumptions.md) nur voraus, dass Nachlauf und Rückweg nach endlich
vielen Sekunden vorankommen. UPPAAL kann „irgendwann“ aber nur prüfen, wenn kein Ablauf endlos wartet. Unter
Normalbedingungen sind die Wartezeiten im Modell deshalb kurz: Der Nachlauf dauert höchstens eine Sekunde, und auf
dem Rückweg ändert sich jede Sekunde der Akku oder der Abstand. Der Abstand sinkt dann spätestens in jeder dritten
Sekunde.

Das ist strenger als A8. Längere Wartezeiten ändern das Verhalten der Steuerung aber nicht, sie verzögern nur die
Ankunft. Die Begründung:

1. Die Sicherheitssteuerung liest nur den Heartbeat. Kommt er rechtzeitig, bleibt sie im Fahrbetrieb, egal wie sich
   der Rover bewegt.
2. Die Missionssteuerung wartet auf der Rückfahrt nur auf Abstand 0. Solange er nicht erreicht ist, bleibt sie in
   der Rückfahrt, und der Befehl bleibt `RETURN`.
3. Mit `RETURN` endet der Nachlauf nach endlich vielen Sekunden (A8). Danach steigt der Abstand auf dem Rückweg nie
   (Regel 3) und sinkt nach endlich vielen Sekunden wieder (A8). Weil er eine ganze Zahl ist, wird er so irgendwann 0,
   und die Missionssteuerung meldet „Mission erfüllt“.

Punkt 1 und 2 sind Eigenschaften der Steuerungen. Sie lassen sich in UPPAAL ohne Normalbedingungen für die Bewegung
prüfen, also für Wartezeiten jeder Länge. Punkt 3 folgt aus den Umgebungsregeln. Die Prüfung von R10 mit kurzen
Wartezeiten zeigt damit, dass die Kette im Modell schlüssig ist. Dass sie auch bei langen Wartezeiten gilt, folgt erst
zusammen mit dieser Begründung und nicht aus UPPAAL allein.

## Zuordnung: UPPAAL, Statecharts und Laufzeit

Die beiden Steuerungen gibt es in drei Fassungen. Das UPPAAL-Modell wird verifiziert. Die Statecharts in itemis
CREATE sind die Vorlage für den Code. Der daraus erzeugte Python-Code läuft in der Simulation. Alle drei haben
dieselben Zustände, Bedingungen und Aktionen. So entsprechen sich die Teile:

| Teil | UPPAAL-Modell | Statechart | Python |
|---|---|---|---|
| Missionssteuerung | Automat `MissionController` | `mission_controller.ysc` | erzeugte Klasse `MissionController` |
| Sicherheitssteuerung | Automat `SafetyController` | `safety_controller.ysc` | erzeugte Klasse `SafetyController` |
| „Jetzt rechnen“ | Signal `step` | Ereignis `step` | Aufruf `step()` |
| „Eine Sekunde ist vorbei“ | Signal `tick` | Ereignis `tick`, nur bei der Sicherheitssteuerung | Aufruf `tick()` |
| Arbitrierung | Funktion im Automaten `ClockAndHeartbeat` | gibt es nicht | von Hand geschrieben in `simulation/controllers.py` |
| Umgebung | Automaten `ClockAndHeartbeat` und `RoverPhysics` | gibt es nicht | `simulation/runtime.py` |

Die Fassungen unterscheiden sich in einigen Punkten. Im UPPAAL-Modell vergeht wirklich Zeit, genau eine Zeiteinheit
pro Sekunde. Statecharts und Code kennen keine Uhr. Bei ihnen ist eine Sekunde einfach ein Aufruf von `step()` und
danach von `tick()`. Die Uhr, mit der die Verifikation die 3-Sekunden-Frist misst, gibt es nur im UPPAAL-Modell. Sie
beobachtet nur und beeinflusst keine Steuerung.

Im UPPAAL-Modell haben Akku, Abstand und Watchdog-Zähler feste Grenzen (Akku 0 bis 100, Abstand 0 bis 5, Zähler 0
bis 3). In Python gibt es diese Grenzen nicht; die Umgebung muss sie einhalten. Die Umgebung im UPPAAL-Modell probiert
jede erlaubte Bewegung aus, auch Nachlauf und Rundung. Die Simulation spielt dagegen je Szenario einen festen,
einfachen Ablauf durch. Fahrphysik steckt in keiner der Fassungen.

Dass die drei Fassungen dasselbe tun, ist nicht bewiesen. Tests vergleichen sie ([codegen.md](codegen.md)). Was
UPPAAL nachweist, gilt also für das Modell. Für den Code stützt es sich zusätzlich auf diese Tests und auf die
Simulation. Schon in Stufe 02 hat `tests/test_codegen_feasibility.py` gezeigt, dass sich die Steuerungen automatisch
aus dem UPPAAL-Modell nach Python übersetzen lassen und S1 bis S13 bestehen.

## Wo steckt welche Anforderung?

| Anforderung | Stelle im Modell |
|---|---|
| R1, R2, R3, R11 | Missionssteuerung: Bedingungen der drei Wechsel und Fahrwünsche |
| R4 | Arbitrierung im Automaten `ClockAndHeartbeat` |
| R5, R6, R8, R9 | Sicherheitssteuerung; Heartbeats im Automaten `ClockAndHeartbeat` |
| R7, R12 | Bedingung der Missionssteuerung zusammen mit Nachlauf und Rückweg im Automaten `RoverPhysics` |
| R10 | ganzer Ablauf unter Normalbedingungen, siehe Abschnitt Fortschritt |

## Grenzen des Modells

- Akku und Abstand ändern sich nur am Ende einer Sekunde. Bremsen, Wenden und Gelände stecken allein in den drei
  Regeln. Ob die 3D-Welt sie einhält, müssen Integrationstests zeigen.
- Die Regeln erlauben mehr, als die Physik kann. Zum Beispiel darf sich der Abstand durch das Runden ändern, ohne
  dass der Akku sinkt. Für die Sicherheit ist das unbedenklich, denn das Modell prüft dann eher zu viele Abläufe als
  zu wenige.
- Die Verifikation von V2 steht in [verification.md](verification.md), die Codegenerierung in
  [codegen.md](codegen.md) und die Kernsimulation in [simulation.md](simulation.md).

`make check-model` prüft, dass UPPAAL das Modell fehlerfrei einliest.
