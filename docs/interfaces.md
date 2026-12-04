# Schnittstellen und Ausführungssemantik (V2)

Hier steht, welche Signale es gibt und wie die Steuerung sie jede Sekunde verarbeitet. Modell und Code richten sich
danach. Die Parameter und Annahmen stehen in [assumptions.md](assumptions.md).

## Signale

| Signal | Bedeutung | Von → Nach | Typ, Bereich | Einheit | Wert beim Einschalten |
|---|---|---|---|---|---|
| `battery` | Akkustand | Umgebung → MC | ganze Zahl 0–100 | Energieeinheit | Startakku `BATTERY_INITIAL` |
| `distance` | Abstand zur Basis; 0 = steht in der Basiszone | Umgebung → MC | ganze Zahl ≥ 0; erlaubt bis `AREA_LIMIT` (R7) | Wegeinheit (`DISTANCE_UNIT`) | 0 |
| `heartbeat` | Lebenszeichen des Sensorsystems | Umgebung → SC | Ereignis | – | keins in Sekunde 0 |
| `mission_request` | Fahrwunsch | MC → ARB | `Command` | – | `STOP` |
| `move_permitted` | Freigabe | SC → ARB | Boolean | – | `false` |
| `actuator_command` | Befehl an den Antrieb | ARB → Antrieb | `Command` | – | `STOP` |
| `driver_input` | Eingabe des Fahrers | Fahrer → Antrieb | stufenlos; in den Szenarien `HALT`, `WEG`, `HIN` | – | Ruhe |
| `mission_state`, `safety_state` | Zustände der Steuerungen | MC, SC → Protokoll | `MissionState`, `SafetyState` | – | `IDLE`, `INIT` |
| `watchdog_counter` | Watchdog-Zähler | SC → Protokoll | ganze Zahl 0–3 | s | 0 |

- `Command` = `STOP` (Motor aus, voll bremsen; der Rover steht nach dem Nachlauf) | `MANUAL` (der Fahrer fährt) |
  `RETURN` (die Rückfahrregel fährt)
- `MissionState` = `IDLE` | `EXPLORING` | `RETURNING` | `COMPLETED`
- `SafetyState` = `INIT` | `OPERATIONAL` | `EMERGENCY_STOP`

Die Eingabe des Fahrers geht direkt an den Antrieb und wirkt nur beim Befehl `MANUAL`. Keine Steuerung liest sie; sie
wird nur protokolliert.

Akkustand und Abstand werden getrennt gerundet und ändern sich unabhängig voneinander ([assumptions.md](assumptions.md)).
Akkustand, Abstand und Heartbeat werden einmal pro Sekunde gelesen. Die Ausgaben werden einmal pro Sekunde berechnet
und gelten bis zum nächsten Zyklus. Ein Heartbeat existiert nur in seiner Sekunde. Er trägt keine Daten und wird
weder gespeichert noch nachgeholt. `mission_state`, `safety_state` und `watchdog_counter` werden nur protokolliert;
keine Komponente liest sie. In den Szenarien stehen Startakku, Eingaben und ausfallende Heartbeats vor dem Lauf fest.

## Ablauf einer Sekunde

In jeder Sekunde t = 0, 1, 2, … läuft genau ein Steuerungszyklus. Er verbraucht keine Zeit.

1. Messen: Akkustand, Abstand und Heartbeat dieser Sekunde einlesen.
2. Rechnen: MC und SC machen je einen Schritt. Die Reihenfolge ist egal, weil keine die Ausgabe der anderen liest.
3. Arbitrieren: Ohne Freigabe ist der Befehl `STOP`, sonst gleich dem Fahrwunsch.
4. Ausführen: Die Umgebung führt den Befehl von t bis t + 1 aus. Die Physik darf dabei feiner rechnen. Daraus
   ergeben sich Akkustand und Abstand für Sekunde t + 1.
5. Weiterzählen: `watchdog_counter` um 1 erhöhen, außer in `EMERGENCY_STOP`. Dann folgt Sekunde t + 1.

In Schritt 2 wechselt jede Steuerung höchstens einmal den Zustand. Sie prüft ihre Bedingungen mit den Messwerten
dieser Sekunde. Ihre Ausgabe ergibt sich aus dem Zustand nach dem Schritt.

## Schritt der Missionssteuerung

| Zustand | Wechsel nach | Bedingung |
|---|---|---|
| `IDLE` | `EXPLORING` | `battery > distance + BATTERY_RESERVE + 1` und `distance < AREA_LIMIT` |
| `EXPLORING` | `RETURNING` | `battery ≤ distance + BATTERY_RESERVE + 1` oder `distance ≥ AREA_LIMIT` |
| `RETURNING` | `COMPLETED` | `distance = 0` |
| `COMPLETED` | – | – |

Die Bedingung in `EXPLORING` heißt: Eine weitere Sekunde freie Fahrt könnte 1 Energieeinheit kosten und den Abstand
um 1 vergrößern. Dann bliebe weniger als die Reserve übrig, oder der Rover verließe das Gebiet. Die Bedingung in
`IDLE` ist das Gegenteil davon; an der Basis heißt sie: Akku über 2.

| Zustand nach dem Schritt | `mission_request` |
|---|---|
| `IDLE`, `COMPLETED` | `STOP` |
| `EXPLORING` | `MANUAL` |
| `RETURNING` | `RETURN` |

## Schritt der Sicherheitssteuerung

Unverändert gegenüber V1. `watchdog_counter` zählt die Sekunden seit dem letzten angenommenen Heartbeat bzw. seit dem
Einschalten. Beim Einschalten und bei jedem angenommenen Heartbeat wird er auf 0 gesetzt. Die SC prüft in dieser
Reihenfolge, und die erste zutreffende Regel gilt:

1. Die SC ist in `EMERGENCY_STOP`: Nichts ändert sich.
2. `watchdog_counter ≥ WATCHDOG_TIMEOUT`: Die SC wechselt nach `EMERGENCY_STOP`. Ein Heartbeat in derselben Sekunde wird ignoriert.
   An der Grenze gewinnt also der Timeout.
3. Ein Heartbeat ist da: Er wird angenommen. Die SC wechselt nach `OPERATIONAL` oder bleibt dort, und `watchdog_counter` wird 0.
4. Sonst ändert sich nichts.

## Was protokolliert und geprüft wird

- Der Einschaltzustand gilt vor dem Zyklus von Sekunde 0 (Spalte „Wert beim Einschalten“). Er wird mit eigenen
  Init-Prüfungen getestet.
- Nach Schritt 3 wird für jede Sekunde protokolliert: t, Heartbeat, Eingabe des Fahrers, Akkustand, Abstand,
  `mission_state`, `safety_state`, `watchdog_counter` (Wert vor dem Schritt der SC), Fahrwunsch, Freigabe und Befehl.
  Alle anderen Akzeptanzkriterien beziehen sich auf diesen Eintrag.
- Einschaltzustand und Eintrag für Sekunde 0 unterscheiden sich: Mit genug Akku ist die MC in Sekunde 0 bereits in
  `EXPLORING`.
- Ein Zyklus beginnt in dem Zustand, der in der Sekunde davor protokolliert wurde (in Sekunde 0 im
  Einschaltzustand).
- Zwischenzustände innerhalb eines Zyklus, etwa in einem formalen Modell, zählen nicht und dürfen keine Verletzung
  verdecken. Die Umgebung ändert Akkustand und Abstand nur in Schritt 4. Eigenschaften werden an einer Stelle
  geprüft, die dem Protokolleintrag entspricht. Jede Sekunde muss diese Stelle erreichen; das wird mit
  Erreichbarkeit und Freiheit von Zeitblockaden geprüft. Gilt eine Eigenschaft nur für abgeschlossene Zyklen, muss
  das mit Begründung dabeistehen.

## Gleichzeitige Ereignisse und Sonderfälle

| Situation | Regel |
|---|---|
| Fahrwunsch, aber keine Freigabe | Die Sicherheit gewinnt: Der Befehl ist `STOP`. |
| Fahrer macht eine Eingabe, aber der Befehl ist nicht `MANUAL` | Die Eingabe wirkt nicht: vor dem Start, ohne Freigabe, auf der Rückfahrt, nach dem Missionsende und nach der Notabschaltung. |
| Energiegrenze und Gebietsrand in derselben Sekunde | Die MC wechselt nach `RETURNING`. Der Rover kehrt genau einmal um. |
| Rückfahrt beginnt an der Basis (Abstand 0) | Der Rover steht eine Sekunde in `RETURNING`; in der nächsten Sekunde wechselt die MC nach `COMPLETED`. |
| Rover fährt in der Erkundung durch die Basiszone | Er fährt noch, also gilt Abstand 1. Nichts Besonderes. |
| Heartbeat genau beim Timeout | Der Timeout gewinnt, der Heartbeat wird ignoriert. |
| Heartbeat nach der Notabschaltung | Er wird ignoriert. `EMERGENCY_STOP` wird nie verlassen. |
| MC nach der Notabschaltung | Die MC rechnet weiter. Ändern sich Akku oder Abstand noch im Nachlauf, kann sie noch nach `RETURNING` oder `COMPLETED` wechseln. Ihr Fahrwunsch ändert den Befehl nicht; er bleibt `STOP`. |
| Timeout in derselben Sekunde wie der Beginn der Rückfahrt oder wie die Ankunft an der Basis | Beide Steuerungen wechseln: die MC nach `RETURNING` bzw. `COMPLETED`, die SC nach `EMERGENCY_STOP`. Der Befehl ist `STOP`. Beide Ergebnisse werden gemeldet. |
| Wechsel von `MANUAL` zu `STOP` oder `RETURN` während der Fahrt | Der Befehl gilt ab dieser Sekunde. Der Rover bremst und wendet danach noch (Nachlauf, A3); dabei können Akku und Abstand sich weiter ändern. Das ist im Abstand + 2 eingerechnet. In der Kernsimulation gibt es keinen Nachlauf. |
| Fahrer hält in der Erkundung in der Basiszone | Nichts Besonderes. Die Mission endet nur auf der Rückfahrt an der Basis. |
| Eingaben, auf die ein Zustand nicht reagiert | Sie werden ignoriert und nicht nachgeholt: Heartbeat in `EMERGENCY_STOP`; Akkustand und Abstand in `COMPLETED`; Akkustand in `RETURNING`. |
| Start | im Einschaltzustand, erster Zyklus in Sekunde 0 |
| Fehler | Der einzige behandelte Fehler ist ein ausbleibender Heartbeat. |
| Wiederanlauf | Innerhalb eines Laufs gibt es keinen. Erst ein neuer Lauf beendet `EMERGENCY_STOP`. |

## Klarstellungen

- Ein Fahrwunsch ist noch keine Bewegung. Die MC darf jederzeit fahren wollen, auch vor dem ersten Heartbeat und
  nach einer Notabschaltung. Die Sicherheitsanforderungen betreffen den Befehl an den Antrieb, den Akkustand und den
  Abstand.
- Die MC prüft nicht, was der Fahrer als Nächstes vorhat. Sie gibt eine Sekunde freie Fahrt nur frei, wenn auch die
  ungünstigste Sekunde sicher wäre. Deshalb muss sie seine Eingaben nicht lesen.
- `COMPLETED` (Mission erfüllt) und `EMERGENCY_STOP` (Notabschaltung) sind unabhängig und können zusammen gelten.
- Der letzte angenommene Heartbeat in Sekunde t wird vor der Arbitrierung verarbeitet. In den Sekunden t, t + 1 und
  t + 2 kann der Rover deshalb noch fahren, ab t + 3 bekommt er `STOP` und steht nach dem Nachlauf (S4).
