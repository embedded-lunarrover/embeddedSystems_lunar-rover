# Schnittstellen und Ausführungssemantik (V1)

Hier steht, welche Signale es gibt und wie die Steuerung sie jede Sekunde verarbeitet. Modell und Code richten sich
danach. Die Parameter stehen in [assumptions.md](assumptions.md).

## Signale

| Signal | Bedeutung | Von → Nach | Typ, Bereich | Einheit | Wert beim Einschalten |
|---|---|---|---|---|---|
| `position` | Position des Rovers | Umgebung → MC | ganze Zahl 0–5 | Feld | 0 |
| `battery` | Akkustand | Umgebung → MC | ganze Zahl 0–100 | Energieeinheit | Startakku `BATTERY_INITIAL` |
| `heartbeat` | Lebenszeichen des Sensorsystems | Umgebung → SC | Ereignis | – | keins in Sekunde 0 |
| `mission_request` | Fahrwunsch | MC → ARB | `Command` | – | `STOP` |
| `move_permitted` | Freigabe | SC → ARB | Boolean | – | `false` |
| `actuator_command` | Befehl an den Antrieb | ARB → Antrieb | `Command` | – | `STOP` |
| `mission_state`, `safety_state` | Zustände der Steuerungen | MC, SC → Protokoll | `MissionState`, `SafetyState` | – | `IDLE`, `INIT` |
| `watchdog_counter` | Watchdog-Zähler | SC → Protokoll | ganze Zahl 0–3 | s | 0 |

- `Command` = `STOP` | `FORWARD` (ein Feld Richtung Ziel) | `BACKWARD` (ein Feld Richtung Basis)
- `MissionState` = `IDLE` | `EXPLORING` | `RETURNING` | `COMPLETED`
- `SafetyState` = `INIT` | `OPERATIONAL` | `EMERGENCY_STOP`

Position und Akkustand werden einmal pro Sekunde gemessen. Sie ändern sich nur, wenn der Rover fährt. Die Ausgaben
werden einmal pro Sekunde berechnet und gelten bis zum Ende dieser Sekunde. Ein Heartbeat existiert nur in seiner
Sekunde. Er trägt keine Daten und wird weder gespeichert noch nachgeholt. `mission_state`, `safety_state` und
`watchdog_counter` werden nur protokolliert; keine Komponente liest sie. Startakku und ausfallende Heartbeats stehen vor dem Lauf fest.

## Ablauf einer Sekunde

In jeder Sekunde t = 0, 1, 2, … läuft genau ein Steuerungszyklus. Er verbraucht keine Zeit.

1. Messen: Position, Akkustand und Heartbeat dieser Sekunde einlesen.
2. Rechnen: MC und SC machen je einen Schritt. Die Reihenfolge ist egal, weil keine die Ausgabe der anderen liest.
3. Arbitrieren: Ohne Freigabe ist der Befehl `STOP`, sonst gleich dem Fahrwunsch.
4. Ausführen: Die Umgebung führt den Befehl von t bis t + 1 aus. Daraus ergeben sich Position und Akkustand für
   Sekunde t + 1.
5. Weiterzählen: `watchdog_counter` um 1 erhöhen, außer in `EMERGENCY_STOP`. Dann folgt Sekunde t + 1.

In Schritt 2 wechselt jede Steuerung höchstens einmal den Zustand. Sie prüft ihre Bedingungen mit den Messwerten
dieser Sekunde. Ihre Ausgabe ergibt sich aus dem Zustand nach dem Schritt.

## Bedingungen der Missionssteuerung

| Zustand | Wechsel nach | Bedingung |
|---|---|---|
| `IDLE` | `EXPLORING` | `battery > BATTERY_LOW` |
| `EXPLORING` | `RETURNING` | `battery ≤ BATTERY_LOW` oder `position ≥ TARGET_POSITION` |
| `RETURNING` | `COMPLETED` | `position ≤ BASE_POSITION` |
| `COMPLETED` | – | – |

## Schritt der Sicherheitssteuerung

`watchdog_counter` zählt die Sekunden seit dem letzten angenommenen Heartbeat bzw. seit dem Einschalten. Beim Einschalten und bei
jedem angenommenen Heartbeat wird er auf 0 gesetzt. Die SC prüft in dieser Reihenfolge, und die erste zutreffende
Regel gilt:

1. Die SC ist in `EMERGENCY_STOP`: Nichts ändert sich.
2. `watchdog_counter ≥ WATCHDOG_TIMEOUT`: Die SC wechselt nach `EMERGENCY_STOP`. Ein Heartbeat in derselben Sekunde wird ignoriert.
   An der Grenze gewinnt also der Timeout.
3. Ein Heartbeat ist da: Er wird angenommen. Die SC wechselt nach `OPERATIONAL` oder bleibt dort, und `watchdog_counter` wird 0.
4. Sonst ändert sich nichts.

## Was protokolliert und geprüft wird

- Der Einschaltzustand gilt vor dem Zyklus von Sekunde 0 (Spalte „Wert beim Einschalten“). Er wird mit eigenen
  Init-Prüfungen getestet.
- Nach Schritt 3 wird für jede Sekunde protokolliert: t, Heartbeat, Position, Akkustand, `mission_state`, `safety_state`, `watchdog_counter`
  (Wert vor dem Schritt der SC), Fahrwunsch, Freigabe und Befehl. Alle anderen Akzeptanzkriterien beziehen sich auf
  diesen Eintrag.
- Einschaltzustand und Eintrag für Sekunde 0 unterscheiden sich: Mit genug Akku ist die MC in Sekunde 0 bereits in
  `EXPLORING`.
- Ein Zyklus beginnt in dem Zustand, der in der Sekunde davor protokolliert wurde (in Sekunde 0 im
  Einschaltzustand).
- Zwischenzustände innerhalb eines Zyklus, etwa in einem formalen Modell, zählen nicht und dürfen keine Verletzung
  verdecken. Die Umgebung führt Befehle nur in Schritt 4 aus. Eigenschaften werden an einer Stelle geprüft, die dem
  Protokolleintrag entspricht. Jede Sekunde muss diese Stelle erreichen; das wird mit Erreichbarkeit und Freiheit
  von Zeitblockaden geprüft. Gilt eine Eigenschaft nur für abgeschlossene Zyklen, muss das mit Begründung
  dabeistehen.

## Gleichzeitige Ereignisse und Sonderfälle

| Situation | Regel |
|---|---|
| Fahrwunsch, aber keine Freigabe | Die Sicherheit gewinnt: Der Befehl ist `STOP`. |
| Heartbeat genau beim Timeout | Der Timeout gewinnt, der Heartbeat wird ignoriert. |
| Heartbeat nach der Notabschaltung | Er wird ignoriert. `EMERGENCY_STOP` wird nie verlassen. |
| Akku niedrig und Ziel erreicht in derselben Sekunde | Beides gehört zu einer Umkehrbedingung. Der Rover kehrt genau einmal um. |
| Timeout in derselben Sekunde wie die Umkehr wegen des Akkus oder wie die Ankunft an der Basis | Beide Steuerungen wechseln: die MC nach `RETURNING` bzw. `COMPLETED`, die SC nach `EMERGENCY_STOP`. Der Befehl ist `STOP`. Beide Ergebnisse werden gemeldet. |
| Freigabe entfällt | In derselben Sekunde ist der Befehl `STOP`. Der Rover bewegt sich nicht mehr (kein Bremsweg). |
| Eingaben, auf die ein Zustand nicht reagiert | Sie werden ignoriert und nicht nachgeholt: Heartbeat in `EMERGENCY_STOP`, Position und Akkustand in `COMPLETED`, Akkustand in `RETURNING`. |
| Start | im Einschaltzustand, erster Zyklus in Sekunde 0 |
| Fehler | Der einzige behandelte Fehler ist ein ausbleibender Heartbeat. |
| Wiederanlauf | Innerhalb eines Laufs gibt es keinen. Erst ein neuer Lauf beendet `EMERGENCY_STOP`. |

## Klarstellungen

- Ein Fahrwunsch ist noch keine Bewegung. Die MC darf jederzeit fahren wollen, auch vor dem ersten Heartbeat und
  nach einer Notabschaltung. Die Sicherheitsanforderungen betreffen nur den Befehl an den Antrieb und die Position.
- `COMPLETED` (Mission erfüllt) und `EMERGENCY_STOP` (Notabschaltung) sind unabhängig und können zusammen gelten.
- Der letzte angenommene Heartbeat in Sekunde t wird vor der Arbitrierung verarbeitet. In den Sekunden t, t + 1 und
  t + 2 kann der Rover deshalb noch fahren, ab t + 3 nicht mehr (S4).
