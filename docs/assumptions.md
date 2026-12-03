# Umgebungsannahmen und Parameter (V1)

Hier steht, was wir über die Umgebung annehmen. Die Anforderungen an die Steuerung stehen in
[requirements.md](requirements.md). Alle Werte sind ganze Zahlen. Nichts ist zufällig.

## Parameter

| Parameter | Wert | Bemerkung |
|---|---|---|
| `BASE_POSITION` | Feld 0 | Basis |
| `TARGET_POSITION` | Feld 5 | Ziel; kürzeste Strecke, auf der Ausfälle an verschiedenen Stellen auftreten können |
| `BATTERY_MAX` | 100 Energieeinheiten | volle Ladung |
| `BATTERY_INITIAL` | 0 bis 100, nominal 100 | Akkustand beim Einschalten, je Szenario |
| `BATTERY_LOW` | 6 Energieeinheiten | „Akku niedrig“ heißt: Akkustand ≤ 6. Reicht für die längste Rückfahrt (5) plus 1 Reserve. |
| Verbrauch | 1 Energieeinheit pro Feld | |
| `HEARTBEAT_PERIOD` | 1 s | Abstand der Heartbeats im Normalbetrieb |
| `WATCHDOG_TIMEOUT` | 3 s | Ein fehlender Heartbeat (Abstand 2 s) wird toleriert, zwei fehlende in Folge (Abstand 3 s) führen zur Notabschaltung. |
| `SIMULATION_HORIZON` | 20 s | letzte simulierte Sekunde |

Die Werte müssen diese Bedingungen erfüllen: `BASE_POSITION < TARGET_POSITION`, `BATTERY_LOW < BATTERY_MAX`,
`BATTERY_LOW ≥ TARGET_POSITION − BASE_POSITION + 1` und `HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1`. Die letzte Bedingung sorgt dafür, dass im
Normalbetrieb nie ein Timeout auftritt und ein einzelner fehlender Heartbeat toleriert wird.

## Annahmen

### Zeit

- Die Steuerung rechnet einmal pro Sekunde Simulationszeit, unabhängig von der Rechnergeschwindigkeit.
  Sekunde t ist das Intervall von t bis t + 1.
- Feiner als 1 Sekunde wird nichts aufgelöst.
- Ein Simulationslauf umfasst die Sekunden 0 bis 20. In der Verifikation läuft die Zeit unbegrenzt weiter.

### Strecke und Antrieb

- Die Strecke ist gerade und besteht aus den Feldern 0 bis 5. Es gibt keine Hindernisse. Der Rover ist ein Punkt.
- Beim Einschalten steht der Rover auf Feld 0.
- `FORWARD` bewegt den Rover um ein Feld Richtung Ziel, `BACKWARD` um ein Feld Richtung Basis. Ist das Ende der
  Strecke erreicht oder der Akku leer, bleibt er stehen. Eine korrekte Steuerung gerät nie in diese Fälle.
- Eine Sekunde, in der sich der Rover um ein Feld bewegt, heißt Fahrschritt.
- Der Antrieb führt jeden Befehl eine ganze Sekunde lang aus und fällt nie aus. `STOP` hält sofort an. Es gibt
  keine Trägheit, keinen Bremsweg und keinen Schlupf.

### Akku

- Pro Fahrschritt sinkt der Akkustand um 1. Sonst wird keine Energie verbraucht. Geladen wird nicht.
- Der Akkustand beim Einschalten (0 bis 100) wird je Szenario festgelegt.

### Sensoren und Heartbeat

- Position und Akkustand werden exakt und ohne Verzögerung gemessen. Die Werte sind immer verfügbar, auch wenn
  Heartbeats fehlen. Die Sicherheitssteuerung nutzt sie nicht.
- Im Normalbetrieb kommt ab Sekunde 1 jede Sekunde ein Heartbeat, ohne Verzögerung und höchstens einer pro
  Sekunde. In Sekunde 0 kommt keiner.
- Die einzige Störung: Heartbeats fallen in Sekunden aus, die das Szenario festlegt. Es gibt keine zusätzlichen
  Heartbeats und keine Zufallsfehler, daher auch keinen Seed.

### Steuerung und Basis

- Die Steuerungen rechnen ohne Zeitverbrauch und fallen nie aus.
- In jeder Sekunde läuft genau ein Steuerungszyklus, auch nach Missionsende und nach einer Notabschaltung. Die Zeit
  läuft also immer weiter. Die Endzustände sind deshalb keine Deadlocks.
- Die Basis ist passiv: Sie lädt nicht und kommuniziert nicht.

## Normalbedingungen

Nur für den Missionsfortschritt (Anforderung 10) setzen wir zusätzlich voraus:

- Der Akku hat beim Start mehr als 6 Energieeinheiten.
- Die Heartbeats kommen rechtzeitig: Der erste kommt spätestens in Sekunde 2, jeder weitere spätestens 2 Sekunden nach
  dem vorigen. Allgemein: In jedem Zeitfenster von t + 1 bis t + `WATCHDOG_TIMEOUT` − 1 kommt mindestens ein Heartbeat.

Unter der zweiten Bedingung wird jeder Heartbeat angenommen.

## Akkureserve

Hat der Akku beim Start mehr als 6 Energieeinheiten, wird er nie leer, auch nicht bei Ausfällen. Unter
Normalbedingungen erreicht der Rover die Basis mit mindestens 1 Energieeinheit.

Begründung: Der Rover kehrt spätestens in der Sekunde um, in der der Akkustand auf 6 fällt. Da der Akkustand pro
Sekunde um höchstens 1 sinkt, hat er beim Umkehren noch mindestens 6. Der Rückweg ist höchstens 5 Felder lang und kostet
1 pro Feld.

Unter Normalbedingungen kehrt der Rover auf Feld min(5, `BATTERY_INITIAL` − 6) um und erreicht die Basis mit
`BATTERY_INITIAL` − 2 · Umkehrfeld:

| Akku beim Start | 7 | 8 | 9 | 10 | 11 | 12 | 100 |
|---|---|---|---|---|---|---|---|
| Umkehrfeld | 1 | 2 | 3 | 4 | 5 | 5 | 5 |
| Akku bei Ankunft | 5 | 4 | 3 | 2 | 1 (Minimum, S3) | 2 | 90 |

## Grenzen des Modells

- Es gibt keinen Bremsweg. Ein echter Rover bräuchte einen Sicherheitsabstand, denn nach dem letzten angenommenen
  Heartbeat sind noch bis zu 3 Fahrschritte möglich.
- Feiner als 1 Sekunde lässt sich nichts ausdrücken. Grenzfälle werden deshalb mit ±1 Sekunde geprüft.
- Das Akkumodell ist linear und berücksichtigt nur das Fahren.

## Geplante Modelländerung

Für die geforderte Modelländerung wird `WATCHDOG_TIMEOUT` geändert. Betroffen sind die Anforderungen 8 und 9, die Zeitgrenze in Anforderung 10 und
die Szenarien S4, S5, S6, S7, S8, S9 und S11. Der neue Wert muss `HEARTBEAT_PERIOD < WATCHDOG_TIMEOUT − 1` erfüllen.
