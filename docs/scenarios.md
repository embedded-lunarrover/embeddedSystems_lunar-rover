# Validierungsszenarien (V1)

Alle 11 Szenarien wurden in Stufe 05 mit dem generierten Steuerungscode ausgeführt und bestanden
([`simulation.md`](simulation.md), [`results/simulation.log`](../results/simulation.log)).

## Aufbau

- Es gelten die Parameter aus [assumptions.md](assumptions.md). Nur der Startakku ändert sich.
- Heartbeats kommen in jeder Sekunde von 1 bis 20, außer in den ausgelassenen Sekunden. Das ist die einzige
  Störung. Es gibt keinen Zufall und keinen Seed.
- Ein Lauf protokolliert die Sekunden 0 bis 20. Damit ist der Ablauf vollständig festgelegt.
- Init-Prüfung vor Sekunde 0: Feld 0, Akku gleich Startakku, MC in `IDLE`, SC in `INIT`, `watchdog_counter = 0`, keine Freigabe,
  Fahrwunsch und Befehl `STOP`.
- Wenn nicht anders angegeben (S9, S10), beginnt jeder Lauf wie S1: Die Mission startet in Sekunde 0, die Freigabe
  kommt mit dem ersten Heartbeat in Sekunde 1. Die Tabelle nennt alle weiteren Zustandswechsel. Andere dürfen nicht
  vorkommen. Nach dem letzten genannten Ereignis bekommt der Antrieb in jeder Sekunde `STOP`.
- Ein Szenario ist bestanden, wenn die Init-Prüfung stimmt, jedes Ereignis genau in der angegebenen Sekunde
  eintritt, der Endzustand stimmt und alle Akzeptanzkriterien aus [requirements.md](requirements.md) in jeder
  Sekunde erfüllt sind. Rechtzeitige Heartbeats wie in Anforderung 9 gibt es in S1, S2, S3, S6 und S10. Alle
  Normalbedingungen gelten in S1, S2, S3 und S6.
- Für jedes Szenario werden Ausgangszustand, Eingaben, Parameter, erwartetes und tatsächliches Verhalten, das
  Ergebnis sowie Code- und Werkzeugversion festgehalten. Ausgewertet wird mit Assertions.

## Szenarien

Ereignisse stehen als „Sekunde: was passiert“. Der Endzustand gilt für Sekunde 20: Zustand der MC / Zustand der SC
([architecture.md](architecture.md)), Feld, Akku.

| ID | Szenario | Startakku | Ausgelassene Heartbeats | Erwartete Ereignisse | Endzustand |
|---|---|---|---|---|---|
| S1 | Normalbetrieb | 100 | keine | 0: Mission startet, Rover will vorwärts, Antrieb bekommt noch `STOP` · 1: erster Heartbeat, Freigabe, Rover fährt · 6: Feld 5, Umkehr · 11: Feld 0, Mission erfüllt | `COMPLETED` / `OPERATIONAL`, 0, 90 |
| S2 | Akku niedrig | 9 | keine | 4: Feld 3, Akku 6, Umkehr · 7: Feld 0, Mission erfüllt | `COMPLETED` / `OPERATIONAL`, 0, 3 |
| S3 | Akku niedrig genau am Ziel | 11 | keine | 6: Feld 5 und Akku 6 zugleich, genau eine Umkehr · 11: Feld 0, Mission erfüllt mit der kleinsten Reserve 1 | `COMPLETED` / `OPERATIONAL`, 0, 1 |
| S4 | Heartbeat-Ausfall auf der Rückfahrt | 100 | 8–12 | wie S1 bis Sekunde 7 (letzter angenommener Heartbeat) · 7–9: letzte Fahrschritte · 10: Notabschaltung auf Feld 1, der Wunsch rückwärts wird nicht ausgeführt · 13–20: Heartbeats kommen wieder und werden ignoriert | `RETURNING` / `EMERGENCY_STOP`, 1, 91 |
| S5 | Akku niedrig und Timeout gleichzeitig | 9 | 2–20 | 1: Freigabe (letzter angenommener Heartbeat) · 4: Feld 3, Akku 6; Umkehr und Notabschaltung in derselben Sekunde, Antrieb bekommt `STOP` | `RETURNING` / `EMERGENCY_STOP`, 3, 6 |
| S6 | Timeout-Grenze: 1 s davor | 100 | 3 | 4: Heartbeat 2 s nach dem letzten (Sekunde 2) wird angenommen; Protokoll `watchdog_counter = 2`, in Sekunde 5 `watchdog_counter = 1` · danach wie S1 | wie S1 |
| S7 | Timeout-Grenze: genau daran | 100 | 3, 4 | 5: Heartbeat genau 3 s nach Sekunde 2 kommt zu spät: Notabschaltung auf Feld 4, Heartbeat ignoriert | `EXPLORING` / `EMERGENCY_STOP`, 4, 96 |
| S8 | Timeout-Grenze: 1 s danach | 100 | 3, 4, 5 | 5: Notabschaltung auf Feld 4 · 6: Heartbeat 4 s nach Sekunde 2 wird ignoriert; Ausgaben wie in S7 | `EXPLORING` / `EMERGENCY_STOP`, 4, 96 |
| S9 | Kein Heartbeat nach dem Einschalten | 100 | 1–20 | 0–20: Rover will vorwärts, bewegt sich aber nie · 3: Notabschaltung, weil der Watchdog ab dem Einschalten zählt | `EXPLORING` / `EMERGENCY_STOP`, 0, 100 |
| S10 | Akku beim Start zu niedrig | 6 | keine | 0–20: Mission startet nicht, Rover will nicht fahren · ab 1: Freigabe vorhanden, Antrieb bekommt trotzdem `STOP` | `IDLE` / `OPERATIONAL`, 0, 6 |
| S11 | Ankunft und Timeout gleichzeitig | 100 | 9–20 | wie S1 bis Sekunde 8 (letzter angenommener Heartbeat) · 11: Feld 0; Mission erfüllt und Notabschaltung in derselben Sekunde, beide Ergebnisse werden gemeldet | `COMPLETED` / `EMERGENCY_STOP`, 0, 90 |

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
| Störfall 2 oder kritische Interaktion, ggf. mit Wiederanlauf | S5 (zusätzlich S2). Ein Wiederanlauf ist nicht vorgesehen. S4 zeigt, dass wieder eintreffende Heartbeats den Rover nicht neu starten. |
| Zeitlicher Grenzfall davor, daran und danach | S6, S7, S8 |
| weitere Grenzfälle | S3, S9, S10, S11 |
