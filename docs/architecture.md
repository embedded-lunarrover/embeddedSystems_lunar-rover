# Architektur (V1)

Die Steuerung besteht aus zwei Komponenten, der Missionssteuerung und der Sicherheitssteuerung. Eine Arbitrierung
entscheidet, welcher Befehl an den Antrieb geht.

| Komponente | Aufgabe | Liest | Gibt aus |
|---|---|---|---|
| Missionssteuerung (MC) | fährt zum Ziel, kehrt um, hält an der Basis | Position, Akkustand | Fahrwunsch |
| Sicherheitssteuerung (SC) | überwacht den Heartbeat mit einem Watchdog-Zähler | Heartbeat | Freigabe |
| Arbitrierung (ARB) | gibt den Fahrwunsch nur mit Freigabe weiter, sonst STOP | Fahrwunsch, Freigabe | Befehl an den Antrieb |

Die Arbitrierung hat keinen Zustand und keinen Timer. Sie ist eine einfache Funktion und keine dritte Steuerung.
Die formalen Modelle mit allen Bedingungen und Aktionen stehen in [models.md](models.md).

```mermaid
flowchart LR
  subgraph ENV["Simulierte Umgebung"]
    PS["Positionssensor"]
    BS["Akkusensor"]
    HBS["Heartbeat-Quelle<br/>mit Ausfällen"]
    DRV["Antrieb und Akku"]
  end
  subgraph CTRL["Steuerung"]
    MC["Missionssteuerung (MC)"]
    SC["Sicherheitssteuerung (SC)<br/>mit Watchdog"]
    ARB{"Arbitrierung<br/>(ARB)"}
  end
  PS -- "Position" --> MC
  BS -- "Akkustand" --> MC
  HBS -- "Heartbeat" --> SC
  MC -- "Fahrwunsch" --> ARB
  SC -- "Freigabe" --> ARB
  ARB -- "Befehl" --> DRV
  DRV -. "neue Position" .-> PS
  DRV -. "neuer Akkustand" .-> BS
```

Die MC liest nur Position und Akkustand, die SC nur den Heartbeat. Keine liest die Ausgabe der anderen. Jeder
Fahrwunsch muss durch die Arbitrierung. Die Sicherheit hängt also nicht davon ab, dass die MC fehlerfrei arbeitet.

## Missionssteuerung

```mermaid
stateDiagram-v2
  direction LR
  [*] --> IDLE
  IDLE --> EXPLORING: Akku über 6
  EXPLORING --> RETURNING: Ziel erreicht oder Akku höchstens 6
  RETURNING --> COMPLETED: Basis erreicht
```

| Zustand | Bedeutung | Fahrwunsch | Wechsel |
|---|---|---|---|
| `IDLE` | wartet beim Einschalten | STOP | zur Hinfahrt, wenn der Akku über 6 liegt |
| `EXPLORING` | Hinfahrt zum Ziel | vorwärts (`FORWARD`) | zur Rückfahrt, wenn der Akku höchstens 6 hat oder der Rover auf Feld 5 steht |
| `RETURNING` | Rückfahrt zur Basis | rückwärts (`BACKWARD`) | zum Missionsende, wenn der Rover auf Feld 0 steht |
| `COMPLETED` | Mission erfüllt, Endzustand | STOP | keiner |

## Sicherheitssteuerung

```mermaid
stateDiagram-v2
  direction LR
  [*] --> INIT
  INIT --> OPERATIONAL: Heartbeat angenommen
  OPERATIONAL --> OPERATIONAL: Heartbeat angenommen
  INIT --> EMERGENCY_STOP: 3 s ohne Heartbeat
  OPERATIONAL --> EMERGENCY_STOP: 3 s ohne Heartbeat
```

| Zustand | Bedeutung | Freigabe | Wechsel |
|---|---|---|---|
| `INIT` | wartet auf den ersten Heartbeat | nein | in den Fahrbetrieb, sobald ein Heartbeat angenommen wird; in die Notabschaltung nach 3 s ohne Heartbeat |
| `OPERATIONAL` | Fahrbetrieb; einzelne Heartbeats dürfen fehlen, solange keine 3 s ohne Heartbeat vergehen | ja | bleibt bei jedem angenommenen Heartbeat; in die Notabschaltung nach 3 s ohne Heartbeat |
| `EMERGENCY_STOP` | Notabschaltung, Endzustand | nein | keiner |

Der Watchdog-Zähler zählt die Sekunden seit dem letzten angenommenen Heartbeat. Jeder angenommene Heartbeat setzt
ihn auf 0. Kommt ein Heartbeat genau in der Sekunde, in der der Zähler 3 erreicht, gewinnt die Notabschaltung. Die
genaue Reihenfolge steht in [interfaces.md](interfaces.md).

## Zusammenspiel

Die beiden Steuerungen wirken nur über den Befehl an den Antrieb und über die Umgebung aufeinander. Hält die SC den
Rover an, misst die MC eine unveränderte Position. Sie bleibt dann in ihrem Zustand und behält ihren Fahrwunsch,
der aber nicht mehr ausgeführt wird (S4, S5).
