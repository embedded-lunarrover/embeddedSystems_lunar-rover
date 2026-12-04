# Validierungsszenarien (V2)

Die Szenarien laufen in der Kernsimulation mit dem generierten Code (`make simulate`). Wie sie ausgeführt werden
und was herauskam, steht in [simulation.md](simulation.md) und [`results/simulation.log`](../results/simulation.log).

## Aufbau

- Die Szenarien laufen in der Kernsimulation, dem einfachsten Fall der Umgebungsregeln: kein Nachlauf, kein Versatz
  beim Runden. Jedes Szenario legt genau einen Ablauf fest. Alle möglichen Abläufe mit Nachlauf und Rundung deckt
  erst das formale Modell ab, die echte Physik erst die Integrationstests in der 3D-Welt (Abgrenzung in
  [assumptions.md](assumptions.md)).
- Es gelten die Parameter aus [assumptions.md](assumptions.md). Nur Startakku, Eingaben des Fahrers und
  ausgelassene Heartbeats ändern sich.
- Heartbeats kommen in jeder Sekunde von 1 bis 20, außer in den ausgelassenen Sekunden. Das ist die einzige
  Störung. Es gibt keinen Zufall und keinen Seed.
- Die Eingabe des Fahrers steht für jede Sekunde fest: `HALT`, `WEG` oder `HIN`. „0–2 `WEG`, ab 3 `HALT`“ heißt: in
  den Sekunden 0 bis 2 `WEG`, danach bis Sekunde 20 `HALT`. Der Fahrer gibt also auch dann weiter etwas ein, wenn
  die Steuerung ihn überstimmt.
- Ein Lauf protokolliert die Sekunden 0 bis 20. Damit ist der Ablauf vollständig festgelegt.
- Init-Prüfung vor Sekunde 0: Abstand 0, Akku gleich Startakku, MC in `IDLE`, SC in `INIT`,
  `watchdog_counter = 0`, keine Freigabe, Fahrwunsch und Befehl `STOP`.
- Wenn nicht anders angegeben, beginnt jeder Lauf wie S1: Startakku 10, Eingaben „0–2 `WEG`, 3 `HALT`, 4 `HIN`, ab 5
  `WEG`“, die Mission startet in Sekunde 0, die Freigabe kommt mit dem ersten Heartbeat in Sekunde 1. Die Tabelle
  nennt alle weiteren Zustandswechsel. Andere dürfen nicht vorkommen. Nach dem letzten genannten Ereignis bekommt
  der Antrieb in jeder Sekunde `STOP`.
- Ein Szenario ist bestanden, wenn die Init-Prüfung stimmt, jedes Ereignis genau in der angegebenen Sekunde
  eintritt, der Endzustand stimmt und alle Akzeptanzkriterien aus [requirements.md](requirements.md) in jeder
  Sekunde erfüllt sind. Rechtzeitige Heartbeats wie in Anforderung R9 gibt es in S1, S2, S3, S6, S10, S12 und S13. Die
  Normalbedingungen gelten in denselben Szenarien.
- Für jedes Szenario werden Ausgangszustand, Eingaben, Parameter, erwartetes und tatsächliches Verhalten, das
  Ergebnis sowie Code- und Werkzeugversion festgehalten. Ausgewertet wird mit Assertions.

## Szenarien

Ereignisse stehen als „Sekunde: was passiert“. Akku und Abstand sind die Messwerte zu Beginn der Sekunde. Der
Endzustand gilt für Sekunde 20: Zustand der MC / Zustand der SC ([architecture.md](architecture.md)), Abstand, Akku.

| ID | Szenario | Startakku | Fahrer | Ausgelassene Heartbeats | Erwartete Ereignisse | Endzustand |
|---|---|---|---|---|---|---|
| S1 | Normalbetrieb | 10 | 0–2 `WEG`, 3 `HALT`, 4 `HIN`, ab 5 `WEG` | keine | 0: Mission startet, Fahrer will weg, Antrieb bekommt noch `STOP` · 1: erster Heartbeat, Freigabe, Befehl `MANUAL` · 3: Rover steht, Akku bleibt 8 · 4: Fahrt zur Basis · 7: Abstand 3, Akku 5: Rückfahrt beginnt, Eingabe `WEG` wirkt nicht · 10: Abstand 0, Mission erfüllt | `COMPLETED` / `OPERATIONAL`, 0, 2 |
| S2 | Fahrer will zu weit | 6 | immer `WEG` | keine | 3: Abstand 2, Akku 4: Eine weitere Sekunde könnte die Reserve aufbrauchen. Rückfahrt beginnt, Eingabe `WEG` wirkt nicht · 5: Abstand 0, Mission erfüllt | `COMPLETED` / `OPERATIONAL`, 0, 2 |
| S3 | Energiegrenze genau am Gebietsrand | 9 | immer `WEG` | keine | 5: Abstand 4, Akku 5: Energiegrenze und Rand zugleich, genau eine Umkehr · 9: Abstand 0, Mission erfüllt mit der kleinsten Reserve 1 | `COMPLETED` / `OPERATIONAL`, 0, 1 |
| S4 | Heartbeat-Ausfall auf der Rückfahrt | 10 | wie S1 | 7–11 | wie S1 bis Sekunde 6 (letzter angenommener Heartbeat) · 7–8: letzte Sekunden Rückfahrt · 9: Notabschaltung bei Abstand 1, der Rückfahrwunsch wird nicht ausgeführt · 12–20: Heartbeats kommen wieder und werden ignoriert | `RETURNING` / `EMERGENCY_STOP`, 1, 3 |
| S5 | Rückfahrt und Timeout gleichzeitig | 10 | wie S1 | 5–20 | 4: letzter angenommener Heartbeat · 7: Abstand 3, Akku 5; Rückfahrt und Notabschaltung in derselben Sekunde, Antrieb bekommt `STOP` | `RETURNING` / `EMERGENCY_STOP`, 3, 5 |
| S6 | Timeout-Grenze: 1 s davor | 10 | wie S1 | 3 | 4: Heartbeat 2 s nach dem letzten (Sekunde 2) wird angenommen; Protokoll `watchdog_counter = 2`, in Sekunde 5 `watchdog_counter = 1` · danach wie S1 | wie S1 |
| S7 | Timeout-Grenze: genau daran | 10 | wie S1 | 3, 4 | 5: Heartbeat genau 3 s nach Sekunde 2 kommt zu spät: Notabschaltung bei Abstand 1, Heartbeat ignoriert, Eingabe `WEG` wirkt nicht | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 |
| S8 | Timeout-Grenze: 1 s danach | 10 | wie S1 | 3, 4, 5 | 5: Notabschaltung bei Abstand 1 · 6: Heartbeat 4 s nach Sekunde 2 wird ignoriert; Ausgaben wie in S7 | `EXPLORING` / `EMERGENCY_STOP`, 1, 7 |
| S9 | Kein Heartbeat nach dem Einschalten | 10 | wie S1 | 1–20 | 0–20: Der Fahrer gibt `WEG` und `HIN` ein, der Antrieb bekommt aber nur `STOP`, und der Rover bewegt sich nie · 3: Notabschaltung, weil der Watchdog ab dem Einschalten zählt | `EXPLORING` / `EMERGENCY_STOP`, 0, 10 |
| S10 | Akku beim Start zu niedrig | 2 | wie S1 | keine | 0–20: Mission startet nicht, Rover will nicht fahren, obwohl der Fahrer `WEG` und `HIN` eingibt · ab 1: Freigabe vorhanden, Antrieb bekommt trotzdem `STOP` | `IDLE` / `OPERATIONAL`, 0, 2 |
| S11 | Ankunft und Timeout gleichzeitig | 10 | wie S1 | 8–20 | wie S1 bis Sekunde 7 (letzter angenommener Heartbeat) · 10: Abstand 0; Mission erfüllt und Notabschaltung in derselben Sekunde, beide Ergebnisse werden gemeldet | `COMPLETED` / `EMERGENCY_STOP`, 0, 2 |
| S12 | Fahrer will das Gebiet verlassen | 20 | immer `WEG` | keine | 5: Abstand 4, Akku 16: Rückfahrt beginnt, obwohl genug Energie da ist; Eingabe `WEG` wirkt nicht · 9: Abstand 0, Mission erfüllt | `COMPLETED` / `OPERATIONAL`, 0, 12 |
| S13 | Kleinster Startakku | 3 | immer `WEG` | keine | 0: Akku 3, Mission startet · 1: erster Heartbeat, Befehl `MANUAL` · 2: Abstand 1, Akku 2: Rückfahrt beginnt · 3: Abstand 0, Mission erfüllt mit der kleinsten Reserve 1 | `COMPLETED` / `OPERATIONAL`, 0, 1 |

S1 bis S11 behalten den Zweck aus V1. Wo V1 ein Ziel auf Feld 5 hatte, beginnt die Rückfahrt jetzt wegen der
Energiegrenze oder am Gebietsrand. S1 zeigt außerdem: Stehen kostet nichts, und Fahren zur Basis hin lässt den
Spielraum gleich. S2 zeigt den Kern der Vorführung: Der Fahrer will weiter weg, die Steuerung lässt es nicht zu.
S12 zeigt den Gebietsrand bei reichlich Energie. S13 ist die Grenze zu S10: Mit dem kleinsten Startakku, bei dem die
Mission startet, bleibt genau eine Sekunde freie Fahrt.

## Timeout-Grenze (S6 bis S8)

In allen drei Läufen wird der letzte Heartbeat in Sekunde 2 angenommen. Die Frist endet also in Sekunde 5. Da die
Zeit nur in ganzen Sekunden aufgelöst wird, sind Abstände von 2, 3 und 4 Sekunden die nächsten Fälle vor, an und
nach der Grenze. Genau an der Grenze gewinnt der Timeout. Das haben wir bewusst so festgelegt: Den Heartbeat
anzunehmen wäre genauso eindeutig, aber weniger sicher.

## Pflichtszenarien der Aufgabe

| Pflichtszenario | Abgedeckt durch |
|---|---|
| Normalbetrieb | S1 |
| Störfall 1 | S4: Heartbeat-Ausfall führt zum dauerhaften Halt. |
| Störfall 2 oder kritische Interaktion | S2 und S12 (siehe unten), dazu S5 |
| Zeitlicher Grenzfall davor, daran und danach | S6, S7, S8 |
| weitere Grenzfälle | S3, S9, S10, S11, S13 |

Unser Modell kennt nur eine Art von Störung, den Ausfall von Heartbeats (S4). Für das zweite Pflichtszenario lässt die
Aufgabe auch eine kritische Interaktion zu, also eine Situation, in der zwei Beteiligte gegeneinander arbeiten. In S2
und S12 sind das der Fahrer und die Missionssteuerung. Der Fahrer will immer weiter weg. Die Steuerung übernimmt in
der Sekunde, in der der Akku nur noch für den Rückweg reicht (S2) oder der Rover den Rand des Gebiets erreicht (S12).
Ab da hat die Eingabe des Fahrers keine Wirkung mehr. Die Prüfung verlangt, dass die Rückfahrt genau in dieser
Sekunde beginnt und der Rover das Gebiet nie verlässt und nie zu wenig Energie hat (R7, R12).

S5 ergänzt das: Dort fällt der Heartbeat genau in der Sekunde aus, in der die Rückfahrt beginnt. Einen Wiederanlauf
nach der Notabschaltung gibt es nicht. S4 zeigt, dass der Rover auch dann stehen bleibt, wenn wieder Heartbeats kommen.

Fahrten in einer 3D-Welt gehören nicht zu den Szenarien, und die Anbindung an eine 3D-Welt ist noch nicht umgesetzt.
Dort legt die Physik keinen Ablauf auf die Sekunde fest. Was dort später zu prüfen wäre, steht in
[assumptions.md](assumptions.md).
