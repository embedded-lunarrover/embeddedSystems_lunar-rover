# Architektur (V2)

Die Steuerung besteht aus zwei Komponenten, der Missionssteuerung und der Sicherheitssteuerung. Eine Arbitrierung
entscheidet, welcher Befehl an den Antrieb geht. Der Befehl legt fest, wer den Rover fährt: der Fahrer (`MANUAL`),
die Rückfahrregel (`RETURN`) oder niemand (`STOP`).

| Komponente | Aufgabe | Liest | Gibt aus |
|---|---|---|---|
| Missionssteuerung (MC) | rechnet aus, ob der Akku für eine weitere Sekunde freie Fahrt reicht, startet die automatische Rückfahrt, hält an der Basis | Akkustand, Abstand | Fahrwunsch |
| Sicherheitssteuerung (SC) | überwacht den Heartbeat mit einem Watchdog-Zähler | Heartbeat | Freigabe |
| Arbitrierung (ARB) | gibt den Fahrwunsch nur mit Freigabe weiter, sonst STOP | Fahrwunsch, Freigabe | Befehl an den Antrieb |

Die Arbitrierung hat keinen Zustand und keinen Timer. Sie ist eine einfache Funktion und keine dritte Steuerung.
Gegenüber V1 ist sie unverändert; nur die Fahrbefehle heißen jetzt `MANUAL` und `RETURN`. Die formalen Modelle mit
allen Bedingungen und Aktionen beschreibt [models.md](models.md).

```mermaid
flowchart LR
  USR["Fahrer<br/>Gamepad oder Tastatur"]
  subgraph ENV["Simulierte Umgebung"]
    BS["Akkusensor"]
    DS["Abstandssensor"]
    HBS["Heartbeat-Quelle<br/>mit Ausfällen"]
    DRV["Antrieb mit Fahrphysik<br/>und Rückfahrregel"]
  end
  subgraph CTRL["Steuerung"]
    MC["Missionssteuerung (MC)"]
    SC["Sicherheitssteuerung (SC)<br/>mit Watchdog"]
    ARB{"Arbitrierung<br/>(ARB)"}
  end
  USR -- "Gas, Bremse, Lenkung<br/>(wirkt nur bei MANUAL)" --> DRV
  BS -- "Akkustand" --> MC
  DS -- "Abstand" --> MC
  HBS -- "Heartbeat" --> SC
  MC -- "Fahrwunsch" --> ARB
  SC -- "Freigabe" --> ARB
  ARB -- "Befehl" --> DRV
  DRV -. "neuer Akkustand" .-> BS
  DRV -. "neuer Abstand" .-> DS
```

Die MC liest Akkustand und Abstand, die SC nur den Heartbeat. Keine liest die Ausgabe der anderen. Jeder Fahrwunsch
muss durch die Arbitrierung. Der Halt bei ausbleibendem Heartbeat hängt also nicht davon ab, dass die MC fehlerfrei
arbeitet. Energiereserve und Gebiet sichert dagegen die MC selbst, so wie in V1 die Enden der Strecke.

Die Eingaben des Fahrers gehen nicht durch die Steuerung, sondern direkt an den Antrieb. Der Antrieb führt sie nur
beim Befehl `MANUAL` aus. Die Steuerung rechnet einmal pro Sekunde; ihr Befehl gilt bis zum nächsten Zyklus. Eine
Physik, etwa die einer späteren 3D-Welt, darf dazwischen feiner rechnen (A7).

## Vorrang

1. Sicherheit: Ohne Freigabe der SC bekommt der Antrieb STOP, und der Rover steht nach dem Nachlauf. Das entscheidet
   die Arbitrierung.
2. Automatische Rückfahrt: Auf der Rückfahrt fährt die Rückfahrregel, der Fahrer hat keinen Einfluss. Das
   entscheidet der Zustand der MC.
3. Fahrer: Er fährt nur in der Erkundung und nur mit Freigabe.

Der Fahrer muss nie umschalten. Die Steuerung greift von selbst ein.

## Missionssteuerung

```mermaid
stateDiagram-v2
  direction LR
  [*] --> IDLE
  IDLE --> EXPLORING: Akku über 2
  EXPLORING --> RETURNING: Akku höchstens Abstand + 2 oder Abstand 4
  RETURNING --> COMPLETED: Basis erreicht
```

| Zustand | Bedeutung | Fahrwunsch | Wechsel |
|---|---|---|---|
| `IDLE` | wartet beim Einschalten | STOP | zur Erkundung, wenn der Akku über 2 liegt |
| `EXPLORING` | Erkundung, der Fahrer fährt frei | MANUAL | zur Rückfahrt, wenn der Akku höchstens Abstand + 2 hat oder der Abstand 4 erreicht |
| `RETURNING` | automatische Rückfahrt | RETURN | zum Missionsende, wenn der Abstand 0 ist |
| `COMPLETED` | Mission erfüllt, Endzustand | STOP | keiner |

Die Zustände sind dieselben wie in V1. Geändert haben sich die Bedingungen der Wechsel und die Fahrwünsche. Die
Zahl 2 setzt sich aus der Reserve von 1 Energieeinheit und der nächsten Sekunde freier Fahrt zusammen
([assumptions.md](assumptions.md)).

## Sicherheitssteuerung

Unverändert gegenüber V1.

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

Die beiden Steuerungen wirken nur über den Befehl an den Antrieb und über die Umgebung aufeinander. Nach einer
Notabschaltung arbeitet die MC unabhängig weiter. Ändern sich Akkustand oder Abstand noch im Nachlauf, kann sie noch
nach `RETURNING` oder `COMPLETED` wechseln. Ihr Fahrwunsch wird aber nicht mehr ausgeführt; der Befehl bleibt
`STOP`. Steht der Rover, ändern sich die Messwerte nicht mehr, und die MC bleibt in ihrem Zustand (S4, S5, S7).
