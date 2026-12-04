# Formale Modelle (V1)

Hier steht, wie der Rover im Modell funktioniert. Das Modell selbst ist die Datei
[`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml) für das Werkzeug UPPAAL. Dieses Dokument erklärt es in Bildern.
Für die Codegenerierung sind die beiden Steuerungen zusätzlich als itemis-CREATE-Statecharts abgebildet
([codegen.md](codegen.md)).

## Systemübersicht

```mermaid
flowchart LR
  subgraph ENV["Simulierte Umgebung"]
    ROVER["Rover auf der Strecke<br/>Feld 0 bis 5, Akku"]
  end
  subgraph SENS["Sensorsystem"]
    PS["Positionssensor"]
    BS["Akkusensor"]
  end
  subgraph CTRL["Steuerung"]
    MC["Missionssteuerung"]
    SC["Sicherheitssteuerung<br/>mit Watchdog"]
    ARB{"Arbitrierung"}
  end
  subgraph ACT["Aktor"]
    DRV["Antrieb"]
  end
  ROVER -- "Feld" --> PS
  ROVER -- "Akkustand" --> BS
  PS -- "Position" --> MC
  BS -- "Akkustand" --> MC
  SENS -- "Heartbeat<br/>jede Sekunde" --> SC
  MC -- "Fahrwunsch" --> ARB
  SC -- "Freigabe<br/>ja oder nein" --> ARB
  ARB -- "Befehl" --> DRV
  DRV -- "fährt ein Feld,<br/>verbraucht Akku" --> ROVER
```

- Die **Missionssteuerung** plant die Fahrt: hin zum Ziel, zurück zur Basis.
- Die **Sicherheitssteuerung** prüft, ob das Sensorsystem noch lebt. Dafür sendet es jede Sekunde einen Heartbeat.
- Die **Arbitrierung** gibt den Fahrwunsch nur weiter, wenn die Freigabe da ist. Sonst bekommt der Antrieb `STOP`.
- Die beiden Steuerungen wissen nichts voneinander. Sie treffen sich nur in der Arbitrierung.

Alles läuft im Sekundentakt: Jede Sekunde wird einmal gemessen, entschieden und gefahren. Die genaue Reihenfolge
steht in [interfaces.md](interfaces.md).

## Normalbetrieb

So läuft eine Mission mit vollem Akku und ohne Störung (Szenario S1):

```mermaid
flowchart LR
  A["Sekunde 0<br/>an der Basis<br/>Mission startet"] --> B["Sekunde 1<br/>erster Heartbeat<br/>Freigabe"]
  B --> C["Sekunde 1 bis 5<br/>Hinfahrt<br/>ein Feld pro Sekunde"]
  C --> D["Sekunde 6<br/>am Ziel, Feld 5<br/>Umkehr"]
  D --> E["Sekunde 6 bis 10<br/>Rückfahrt"]
  E --> F["Sekunde 11<br/>an der Basis<br/>Mission erfüllt"]
```

Sinkt der Akku auf 6 Energieeinheiten, kehrt der Rover schon vor dem Ziel um (S2). Das reicht immer für den Rückweg.

## Notbetrieb

Bleibt der Heartbeat aus, hält die Sicherheitssteuerung den Rover an:

```mermaid
flowchart LR
  H["Heartbeat<br/>bleibt aus"] --> W["Watchdog zählt<br/>1, 2, 3 Sekunden"]
  W --> N["Sicherheitssteuerung:<br/>Notabschaltung"]
  N -- "Freigabe: nein" --> A{"Arbitrierung"}
  M["Missionssteuerung<br/>will weiterfahren"] -. "wird nicht<br/>ausgeführt" .-> A
  A -- "STOP" --> S["Antrieb<br/>Rover steht"]
```

- Fehlt nur ein einzelner Heartbeat, passiert nichts. Mit dem nächsten Heartbeat beginnt der Watchdog wieder bei 0.
- Kommt ein Heartbeat genau nach 3 Sekunden, ist er zu spät. Die Notabschaltung kommt trotzdem.
- Die Notabschaltung ist endgültig. Auch wenn später wieder Heartbeats kommen, bleibt der Rover bis zum Ende des Laufs
  stehen.

## Die Automaten

Das Modell besteht aus drei Automaten. Kästen sind Zustände, Pfeile sind Wechsel, der Punkt markiert den Start.
Ein Pfeil ist so beschriftet: „wann / was dann passiert“. Die Automaten prüfen ihre Pfeile nur im Sekundentakt. Passt
kein Pfeil, bleibt der Automat, wo er ist.

### Missionssteuerung

```mermaid
stateDiagram-v2
  %% template: MissionController
  direction LR
  state "Warten (IDLE)" as IDLE
  state "Hinfahrt (EXPLORING)" as EXPLORING
  state "Rückfahrt (RETURNING)" as RETURNING
  state "Mission erfüllt (COMPLETED)" as COMPLETED
  [*] --> IDLE
  IDLE --> EXPLORING: Akku über 6 / will vorwärts
  EXPLORING --> RETURNING: Ziel erreicht oder Akku höchstens 6 / will rückwärts
  RETURNING --> COMPLETED: Basis erreicht / will stehen
```

Mit 6 oder weniger Energieeinheiten beim Start bleibt die Missionssteuerung im Warten. Ziel und Akku stehen in einer
Bedingung, deshalb kehrt der Rover genau einmal um. Hält die Sicherheitssteuerung den Rover an, bleibt die
Missionssteuerung in ihrem Zustand und behält ihren Wunsch.

### Sicherheitssteuerung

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

Der Watchdog zählt die Sekunden seit dem letzten Heartbeat. Freigabe gibt es nur im Fahrbetrieb. Auch dort darf ein
Heartbeat fehlen. Erst nach 3 Sekunden ohne Heartbeat kommt die Notabschaltung, und aus ihr führt kein Weg heraus.
Erreicht der Watchdog 3, zählt ein Heartbeat in derselben Sekunde nicht mehr.

### Umgebung

Die Umgebung spielt alles, was nicht zur Steuerung gehört: Strecke, Antrieb, Akku und Sensorsystem. Sie gibt auch den
Takt vor. Eine Runde im Diagramm ist eine Sekunde, genau in der Reihenfolge aus [interfaces.md](interfaces.md).

```mermaid
stateDiagram-v2
  %% template: Environment
  direction LR
  state "Einschalten (POWER_ON)" as POWER_ON
  state "Steuerungen entscheiden (COMPUTE)" as COMPUTE
  state "Befehl festlegen (ARBITRATE)" as ARBITRATE
  state "1 Sekunde fahren (EXECUTE)" as EXECUTE
  state "Heartbeat? (SENSE)" as SENSE
  [*] --> POWER_ON
  POWER_ON --> COMPUTE: Startakku wählen
  COMPUTE --> ARBITRATE: Takt an beide Steuerungen
  ARBITRATE --> EXECUTE: Arbitrierung / Befehl an den Antrieb
  EXECUTE --> SENSE: nach genau 1 s / Rover bewegt, Watchdog zählt
  SENSE --> COMPUTE: Heartbeat kommt
  SENSE --> COMPUTE: Heartbeat fällt aus
```

Zeit vergeht nur beim Fahren, alles andere passiert sofort. Im Modell probiert die Umgebung alle Möglichkeiten aus:
jeden Startakku von 0 bis 100 und jedes Muster fehlender Heartbeats. Jedes Szenario aus [scenarios.md](scenarios.md)
ist einer dieser Abläufe. Für Anforderung 10 lässt sich die Umgebung auf die Normalbedingungen aus
[assumptions.md](assumptions.md) festlegen. Dann fehlen nie zwei Heartbeats hintereinander.

## Modellzuordnung und Codegenerierung

```mermaid
flowchart LR
  XML["Verifikationsmodell<br/>lunar_rover.xml"] --> V["Verifikation mit UPPAAL<br/>alle Abläufe<br/>(Stufe 03)"]
  XML -- "1:1 übertragen,<br/>per Test verglichen" --> YSC["Statecharts<br/>itemis CREATE"]
  YSC --> G["Python-Generator<br/>itemis CREATE<br/>(Stufe 04)"]
  G --> CODE["Code der<br/>beiden Steuerungen"]
  CODE --> SIM["Simulation<br/>11 Szenarien<br/>(Stufe 05)"]
```

Es gibt zwei Darstellungen derselben Steuerungen:

- **Verifikationsmodell:** die Automaten oben in UPPAAL. UPPAAL prüft sie zusammen mit der Umgebung.
- **Ausführungsmodell:** je ein Statechart in itemis CREATE für MC und SC. Daraus erzeugt der offizielle
  Python-Generator den Code. Zustände, Ereignisse (`step`, `tick`), Bedingungen und Aktionen sind dieselben wie in
  UPPAAL.

Dass beide übereinstimmen, ist nicht formal bewiesen. Es wird geprüft: Ein Test vergleicht die Struktur der
Statecharts mit den UPPAAL-Automaten, und der erzeugte Code muss Sekunde für Sekunde dasselbe tun wie die
UPPAAL-Steuerungen ([codegen.md](codegen.md)).

Die Arbitrierung ist eine zustandslose Funktion und keine dritte Steuerung. Sie wird nicht generiert, sondern in der
Laufzeitintegration (Stufe 05) von Hand geschrieben. Ebenso wird die Umgebung nicht erzeugt: In der Simulation
ersetzt sie handgeschriebener Code ([system-boundary.md](system-boundary.md)).

Was das Modell vereinfacht:

- Das Modell probiert alle Startakkus und Ausfallmuster aus. Die Simulation spielt je Lauf ein Szenario bis Sekunde 20.
- Der Rover springt am Ende einer Sekunde ein Feld weiter. Die übrigen Grenzen stehen in
  [assumptions.md](assumptions.md).
- Eine Sekunde im Protokoll entspricht dem Zustand „1 Sekunde fahren“ der Umgebung. Die anderen Zustände der Umgebung
  gehören zu keiner Sekunde. Nur den Watchdog protokollieren wir vorher, beim Zustand „Steuerungen entscheiden“.

Eine Entscheidung war nötig: Der Watchdog ist ein Zähler, wie in [interfaces.md](interfaces.md), und keine Uhr von
UPPAAL. Mit einer Uhr könnte UPPAAL 5.0.0 die verlangte Deadlock-Freiheit nicht prüfen. Das haben wir ausprobiert.

### Wo steckt welche Anforderung?

| Anforderung ([requirements.md](requirements.md)) | Stelle im Modell |
|---|---|
| R1 Start nur mit genug Akku | Missionssteuerung: Warten → Hinfahrt |
| R2 Umkehr am Ziel oder bei niedrigem Akku | Missionssteuerung: Hinfahrt → Rückfahrt |
| R3 Halt an der Basis | Missionssteuerung: Rückfahrt → Mission erfüllt |
| R4 Sicherheit hat Vorrang | Umgebung: Arbitrierung beim Befehl festlegen |
| R5 Fahrt erst nach einem Heartbeat | Sicherheitssteuerung: Start ohne Freigabe, Warten auf Heartbeat → Fahrbetrieb |
| R6 Kein Weiterfahren nach Notabschaltung | Sicherheitssteuerung: Notabschaltung ohne Ausgang |
| R7 Strecke nicht verlassen | Missionssteuerung: Umkehr am Ziel, Halt an der Basis |
| R8 Halt nach 3 s ohne Heartbeat | Sicherheitssteuerung: Watchdog, Wechsel in die Notabschaltung |
| R9 Ein fehlender Heartbeat schadet nicht | Sicherheitssteuerung: Heartbeat setzt den Watchdog auf 0. Umgebung: Heartbeat fällt aus |
| R10 Rückkehr unter Normalbedingungen | Missionssteuerung: ganzer Ablauf. Umgebung: Normalbedingungen |

Die Prüfabfragen und ihre Ergebnisse stehen in [verification.md](verification.md).

### Machbarkeit der Codegenerierung

Die Aufgabe verlangt, früh zu prüfen, ob sich aus dem Modell Code erzeugen lässt. Dafür liest ein Test
(`tests/test_codegen_feasibility.py`) die beiden Steuerungen und die Arbitrierung aus der Modelldatei und erzeugt daraus
Python-Code. Das geht ohne Handarbeit, weil das Modell nur einfache Vergleiche und Zuweisungen enthält. Der erzeugte
Code läuft dann Sekunde für Sekunde durch alle 11 Szenarien. Wichtige Ereignisse und Endzustand stimmen jedes Mal mit
[scenarios.md](scenarios.md) überein. Ist die Bedingung für einen Heartbeat im Modell falsch, schlägt der Test fehl.

Das ist nur ein Machbarkeitstest. Den eigentlichen Code erzeugt seit Stufe 04 itemis CREATE
([codegen.md](codegen.md)); die geschlossene Simulation mit Protokollen und Nachvollziehbarkeit steht in
[simulation.md](simulation.md) (Stufe 05). Mit `make check-model` prüft UPPAAL, dass sich das Modell fehlerfrei einlesen lässt. Alle Befehle stehen in der
[README](../README.md).
