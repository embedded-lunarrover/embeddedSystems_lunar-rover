# Anbindung der 3D-Welt an die Steuerung (V2)

Dieses Dokument beschreibt, wie die 3D-Welt die generierte Steuerung des Projekts benutzt, was dabei gemessen wurde
und wo die Grenzen liegen. Die Begriffe und Annahmen (A1 bis A8, Regeln 1 bis 3) stammen aus `docs/assumptions.md`
im Projekt-Repository.

## Aufbau im Monorepo

Das Repository enthält im Wurzelverzeichnis die Modelle (`models/`), den mit itemis CREATE generierten Code der
Mission Control (MC) und der Safety Control (SC) (`generated/`), die Funktion `arbitrate()` (`simulation/controllers.py`)
und die Kernsimulation (`simulation/runtime.py`). Die 3D-Welt liegt daneben im Unterverzeichnis `demo/`. Sie liest
`generated/` und `simulation/` nur, ändert dort nichts und kopiert keine Logik daraus.

Die 3D-Welt (`demo/`) ist die Umgebung der Steuerung: Gelände, Fahrzeugphysik, Fahrer, Akku, Abstand,
Heartbeat und Antrieb. Sie trifft keine Entscheidung, die der Steuerung gehört.

```
Browser (3D-Welt)                            Vite-Server             Python (Wurzelverzeichnis des Repos)
──────────────────────────                   ──────────────          ─────────────────────────────────────────
Physik, 120 Schritte pro Sekunde
Sensoren: Akku, Abstand
Heartbeat-Quelle              ── POST /api/controller ──▶  demo/adapter/controller_bridge.py
                                                           generated/mission_controller.py   MissionControl.step()
                                                           generated/safety_controller.py    SafetyControl.step(), tick()
Antrieb: MANUAL / RETURN / STOP ◀── Befehl ──              simulation/controllers.py         arbitrate()
                                                           Protokoll: demo/logs/missions/<Sitzung>.jsonl
```

`demo/adapter/controller_bridge.py` ist ein dauerhaft laufender Python-Prozess. Der Vite-Server startet ihn und
leitet jede Anfrage als eine JSON-Zeile an ihn weiter. Die Brücke importiert den generierten Code und `arbitrate()`
direkt aus dem Wurzelverzeichnis des Repositories. Für jede neue Mission legt sie frische Objekte `MissionControl()`
und `SafetyControl()` an, also im Einschaltzustand.

## Ein Zyklus

Die Zeit zählt die Physik, nicht die Uhr des Rechners. Die Physik rechnet in festen Schritten von 1/120 s. Nach
jeweils 120 Schritten, also nach einer Sekunde Simulationszeit, läuft ein Zyklus wie in `docs/interfaces.md`:

1. Messen: Der Browser bestimmt Akkustand und Abstand aus der Physik und legt fest, ob in dieser Sekunde ein
   Heartbeat kommt.
2. Rechnen: Die Brücke ruft `MissionControl.step(Akku, Abstand)` und `SafetyControl.step(Heartbeat)` auf, danach
   `arbitrate()`.
3. Protokoll: Die Brücke schreibt die Felder aus `docs/interfaces.md` und die genauen physikalischen Werte in die
   Protokolldatei. `watchdog_counter` steht dort wie in der Kernsimulation mit dem Wert vor dem SC-Schritt.
4. Ausführen: Der Befehl gilt bis zum nächsten Zyklus.
5. Weiterzählen: Die Brücke ruft `SafetyControl.tick()` auf.

Während die Steuerung rechnet, hält die Physik an. Der Zyklus verbraucht also keine Simulationszeit (A7), und kein
Befehl wirkt über seine Sekunde hinaus. Bei normaler Geschwindigkeit dauert eine Sekunde Simulationszeit eine
Sekunde echte Zeit. Die Integrationstests lassen die Physik viermal so schnell laufen. Am Ablauf pro Sekunde
Simulationszeit ändert das nichts.

`adapter/test_bridge.py` prüft, dass die Brücke für die Messwerte der Szenarien S1 bis S13 in jeder Sekunde
dieselben Werte liefert wie die Kernsimulation (`simulation/runtime.py`).

## Verwendete Version der Steuerung

Die Brücke liest die generierten Dateien direkt aus `generated/` und meldet der Bedienoberfläche den aktuellen
Git-Commit sowie die SHA-256-Prüfsummen der generierten Dateien (`generated/mission_controller.py` und
`generated/safety_controller.py`). Die Parameter (`AREA_LIMIT` 4, `BATTERY_RESERVE` 1, `WATCHDOG_TIMEOUT` 3,
`BATTERY_MAX` 100, `HEARTBEAT_PERIOD` 1 s) kommen aus dem generierten Code und wurden nicht geändert.

Die unten beschriebenen Messfahrten wurden ursprünglich mit Commit `f32e6c335c7befdb366564d9b2251ba616fbc823`
durchgeführt (`generated/mission_controller.py`: `f38b7981e94628c67056ee2c8556681f66e1297d6fe6e8a32acdb75047eacaca`,
`generated/safety_controller.py`: `3a62e3f84ea18b519db447271f58a3cadae3f4f34cc77cb08260203f0d18ea08`).

## Sensoren

**Akku (A1, A2).** Ein Wegzähler summiert die waagerecht gefahrene Strecke. Er zählt erst ab 5 cm Abstand zum
letzten gezählten Punkt, damit das Wippen der Federung im Stand nichts verbraucht. Der gemessene Akkustand ist
`abrunden(Startwert − Strecke / 40 m)`, nie kleiner als 0. Der Startwert ist 100 und lässt sich pro Mission
einstellen. Bei leerem Akku gibt der Motor keine Kraft mehr.

**Abstand (A2).** Die Basiszone ist ein Kreis mit 15 m Radius um die Landefähre, in der 3D-Welt als blauer Ring
zu sehen. Der Abstand ist die Luftlinie bis zum Rand dieses Kreises in Wegeinheiten zu 40 m, aufgerundet. Dabei
zählen 2 m Haltweg mit: gemessen wird `aufrunden((Luftlinie + 2 m) / 40 m)`. Das ist der in `docs/assumptions.md`
vorgesehene Ausweg, damit der Weg bis zum Stillstand in der Zone in A5 Platz hat. Abstand 0 meldet der Sensor nur,
wenn der Rover in der Zone steht (langsamer als 0,1 m/s). Fährt er in der Zone, meldet er 1.

**Heartbeat.** In Sekunde 0 kommt keiner, danach einer pro Sekunde. Der Bediener kann ihn mit der Taste B oder der
Schaltfläche unterbrechen und wieder einschalten. Ob ein fehlender Heartbeat zur Notabschaltung führt, entscheidet
nur die SC.

## Antrieb

- `MANUAL`: Die Eingaben des Fahrers gehen unverändert an das Fahrzeug.
- `STOP`: Motor aus, volle Bremse, Räder gerade (A4).
- `RETURN`: Eine einfache Rückfahrregel (`src/Mission/ReturnRule.js`) übernimmt. Sie bremst voll und schlägt dabei
  die Räder schon zur Basis hin ein. Unter 1,5 m/s wendet sie mit vollem Einschlag und etwa 1 m/s. Steht der Rover
  fast, gibt sie mehr Gas, damit er auch am Hang wendet. Zeigt der Rover fast genau von der Basis weg, behält sie die
  einmal gewählte Seite bei. Zeigt er auf weniger als 8° genau zur Basis, fährt sie geradeaus hin, weit draußen mit
  4 m/s, kurz vor der Zone langsamer. In der Zone bremst sie voll, bis der Rover steht.

Die Rückfahrregel ist Teil der Umgebung wie der Fahrer. Sie beendet keine Rückfahrt und kennt keinen Zustand der
Steuerung. Die Mission endet, wenn die MC den gemessenen Abstand 0 sieht.

## Kommunikation und Ausfall der Verbindung

Der Browser wartet höchstens 1 s auf die Antwort zu einem Zyklus. Kommt keine, kommt eine Fehlermeldung oder ist
die Brücke abgestürzt, bekommt der Antrieb sofort `STOP`. Die Mission ist dann beendet, und die Oberfläche sagt:
„Integration fail-safe, not a controller decision“. Weiter geht es nur mit einer neuen Mission.

Dieses Verhalten gehört nicht zum verifizierten System. Das Modell setzt voraus, dass die Steuerung nie ausfällt.
Der Fail-safe ist eine Vorsichtsmaßnahme der Anbindung. Er ist bewusst getrennt von der Notabschaltung durch die SC:
Die Oberfläche zeigt `EMERGENCY_STOP` nur, wenn die SC diesen Zustand meldet.

## Vorführung

Start: in `demo/` `npm install`, dann `npm run dev` und http://localhost:5173 öffnen. In die leuchtende Scheibe um
den Rover klicken (oder Enter drücken), dann startet die Mission mit vollem Akku.

Rückfahrt zeigen, zwei Möglichkeiten:

- Am Gebietsrand: mit Vollgas (W und Shift) von der Basis wegfahren. Bei Abstand 4 beginnt die Rückfahrt.
- Bei knappem Akku: unter „Operator“ bei „Start battery“ einen kleinen Wert wie 8 eintragen, „New mission“ wählen
  (oder N drücken) und wegfahren. Wird der Spielraum aus Akku und Abstand zu klein, beginnt die Rückfahrt.

In beiden Fällen nennt die Statuszeile den Grund. Der Rover bremst, wendet, fährt zurück und hält im Ring. Die MC
wechselt dann nach `COMPLETED`.

Notabschaltung zeigen: während der Fahrt B drücken. Nach einem fehlenden Heartbeat passiert noch nichts, nach dem
zweiten in Folge wechselt die SC nach `EMERGENCY_STOP` und der Rover bremst bis zum Stillstand. Erneutes Drücken
von B schaltet den Heartbeat wieder ein. Die SC bleibt trotzdem in `EMERGENCY_STOP`. Erst N startet eine neue
Mission.

## Geprüfte Annahmen

`test/integration/drive.js` enthält Fahrten nach Plan. Sie laufen im Browser mit der echten Physik und der echten
Steuerung. Nur der Fahrer ist durch ein Skript ersetzt. `adapter/check_runs.py` prüft danach jedes Protokoll gegen
A1 bis A8, die drei Regeln, R7 und R12.

Gefahren wurde am 4. Dezember 2026 mit dem Stand dieses Repositorys und dem Projekt-Commit oben:

- `idle`: steht mit Fahrerlaubnis
- `edge`, `downhill`: mit Vollgas und Boost bis zum Gebietsrand, auch bergab
- `edgeCurve`: wie `edge`, aber in der letzten Sekunde vor dem Rand mit vollem Einschlag
- `energy`, `energyTurning`: mit kleinem Akku, bis die Energiegrenze die Rückfahrt auslöst, einmal geradeaus und
  einmal in enger Kurve
- `slope`: kriecht am etwa 20° steilen Hang östlich der Basis über den Gebietsrand, sodass die Rückfahrt im
  Schritttempo und bergauf beginnt
- `toward`: zurück zur Basis, quer durch die Basiszone neben der Landefähre und wieder hinaus, dann Halt darin
- `heartbeatManual`, `heartbeatSingle`, `heartbeatReturn`: Heartbeat während der Fahrt unterbrochen, einzeln
  ausgelassen, während der Rückfahrt unterbrochen
- `link`: die Verbindung zur Brücke bricht ab
- `random1` bis `random12`: Zufallsfahrer mit Gas, Bremse, Rückwärtsgang, Lenkung und Boost, Start-Akku 6 bis 30

Dazu kamen zwei Missionen von Hand: eine mit Tastatur, Heartbeat-Taste und neuer Mission per N, eine, bei der der
Python-Prozess der Brücke beendet wurde. Zusammen sind das 26 Protokolle mit 2301 Zyklen und 5,6 km Fahrt. 25 davon
erfüllen alle Prüfungen. Die Ausnahme ist `random10` (Regel 3, siehe unten).

**A1, A2.** In jedem Zyklus passen Akkustand und Abstand genau zur gemessenen Strecke und Lage. Im Stand ändert
sich der Akku nie. Abstand 0 kam nur im Stand in der Basiszone vor. Bei `toward` meldete der Sensor beim Durchfahren
der Zone 1 und erst im Stand 0. Dass der Rover bei leerem Akku nicht fährt, ist im Antrieb umgesetzt
(`src/Mission/Actuator.js`), aber nicht getestet: In keiner Fahrt wurde der Akku leer, weil die Steuerung vorher
umkehrt.

**A3.** Der längste Nachlauf war 33,7 m bei 7,4 m/s (von 40 m erlaubt). Gemessen wurden 22 Nachläufe, 19 bis zur
Ausrichtung auf die Basis und 3 bis zum Stillstand. In einer Sekunde fuhr der Rover höchstens 7,5 m. Bevor der
Motor bei Höchstgeschwindigkeit ganz abgeschaltet wurde, war das anders: In zwei Fahrten mit Boost erreichte der
Rover 8,7 m/s, und der Nachlauf betrug 40,6 m und 41,7 m. Das verletzte A3. Seit der Korrektur in
`src/Physics/PhysicsVehicle.js` ist die Höchstgeschwindigkeit 7,5 m/s. Die Wegeinheit von 40 m, die
`docs/assumptions.md` als vorläufig bezeichnet, hat sich damit bestätigt. Sie bleibt unverändert.

**A4.** Nach `STOP` stand der Rover in allen Fällen und fuhr nicht wieder an, auch nicht, als der Heartbeat
zurückkam.

**A5.** Von 18 Rückwegen war der längste 97 % des Erlaubten. Am wenigsten Spielraum blieb mit 3,2 m. Der Weg vom
Rand der Basiszone bis zum Stillstand war 0,11 m bis 0,23 m lang. Die 2 m Haltweg im Abstand reichen also gut.

**A6, A7.** Jede Mission begann im Stand in der Basiszone. Jeder Zyklus kam genau nach 120 Physikschritten.
Bei normaler Geschwindigkeit lag zwischen zwei Zyklen 1,0 s echte Zeit. Einmal hielt die Darstellung des Browsers
für 4,4 s an, in früheren Läufen auch für 7 s und 18 s. Die Ursache ist nicht geklärt. Die Simulationszeit blieb
dabei stehen, der Ablauf pro Sekunde war derselbe.

**A8, R7, R12.** Jeder Rückweg, den keine Notabschaltung unterbrach, kam in der Basiszone an. Vor einer Korrektur
der Rückfahrregel war das einmal anders: In einer Zufallsfahrt begann die Rückfahrt fast im Stand an einem steilen
Hang, mit dem Rover genau von der Basis weg. Die Regel wendete mit zu wenig Gas, und bei genau 180° wechselte die
Lenkrichtung ständig. Der Rover kam 200 s lang nicht vom Fleck. Seitdem behält die Regel die gewählte Seite und gibt
im Stand mehr Gas (siehe Antrieb). Die Fahrt `slope` stellt diese Lage nach. Der Abstand war nie
größer als 4. Der Akku war nach Missionsbeginn nie kleiner als der Abstand, und bei der Ankunft blieben mindestens
2 Energieeinheiten.

**Regel 1 und 2** galten in allen Fahrten.

**Regel 3.** In 17 von 18 Rückwegen galt sie ganz. In `random10` sank auf dem Rückweg der Abstand um 4, der Akku nur
um 2. Bei der Ankunft lag der Abstand also 2 vor dem Akku. Erlaubt ist 1, und so steht es auch im UPPAAL-Modell
(`lead` im Automaten `Rover` mit dem Wertebereich −1 bis 1). Für die Steuerung ist das die günstige Richtung: Der
Spielraum aus Akku und Abstand wird größer, nicht kleiner. Der Lauf liegt aber außerhalb der Umgebung, für die die
Verifikation gilt.

Die Ursache liegt nicht im Fahrverhalten, sondern im Runden. Zu Beginn des Rückwegs war der Rover 119,4 m von der
Basiszone entfernt. Mit den 2 m Haltweg meldet der Sensor dafür Abstand 4. Der tatsächliche Weg war mit 119,6 m aber
nur knapp 3 Wegeinheiten lang. Der Akku stand zu Beginn bei 9,99 und wurde als 9 gemessen. Er sank deshalb nur um 2.
Damit Regel 3 sicher gilt, müsste der Weg in der Zone bis zum Stillstand mindestens so lang sein wie der Haltweg, der
beim Abstand mitgezählt wird. Damit A5 sicher gilt, darf er höchstens so lang sein. Beides zugleich lässt sich mit
einem echten Bremsweg nicht garantieren. Ein kleinerer Haltweg im Abstand macht den Fall seltener, verkleinert aber
den Spielraum für A5. A5 ist für den Akku wichtiger, deshalb bleibt der Haltweg bei 2 m.

Eine Lösung braucht eine Entscheidung im Projekt. Ein Vorschlag: Regel 3 erlaubt bei der Ankunft, dass der Abstand
dem Akku um bis zu 2 vorauseilt. Im Modell hieße das in `homing_ok` für den Schritt nach Abstand 0 eine Untergrenze
von −2 statt −1, mit dem Wertebereich von `lead` entsprechend erweitert. Danach müssten die Abfragen in
`verification/lunar_rover.q` neu geprüft werden, vor allem R10, R12 und die Fortschrittsannahme A8. Ebenso
`docs/assumptions.md`, die Prüfung in `adapter/check_runs.py` und die Kernsimulation, falls sie Regel 3 nachbildet.
Geändert wurde im Projekt nichts.

## Was die 3D-Welt festlegt

Das Projekt nennt für diese Werte keine Zahlen. Wir haben sie für die 3D-Welt gewählt:

- Basiszone: Kreis mit 15 m Radius um die Landefähre. Der Startpunkt liegt darin (A6), die Landefähre ganz.
- Haltweg im Abstand: 2 m, siehe oben.
- Höchstgeschwindigkeit: 4 m/s, mit Boost 7,5 m/s. Diese Werte gab es schon. Neu ist, dass der Motor bei
  diesen Werten wirklich keine Kraft mehr gibt. Vorher wurde die Kraft nur sanft kleiner, und der Rover erreichte
  mit Boost bis zu 8,7 m/s (siehe A3 oben).
- Im Gebiet (bis 195 m um die Basis) gibt es keine festen Felsen, damit die Rückfahrt geradeaus gelingt. Steine
  unter 30 cm sind nur zu sehen und haben keinen Einfluss auf die Physik.
- Das automatische Aufrichten und das Zurücksetzen zur Basis während der Fahrt gibt es nicht mehr. Beides würde den
  Rover versetzen, ohne dass er fährt. Kippt der Rover um, sagt ein Hinweis, dass nur eine neue Mission hilft.

## Grenzen

- Die Tests zeigen nur, dass die Annahmen in den gemessenen Fahrten eingehalten wurden. Ein Beweis für jede
  mögliche Fahrt ist das nicht. Die Physik ist nicht Teil des verifizierten Modells.
- Der Akku ist ein Rechenwert nach A1. Steigung und Last spielen keine Rolle.
- Steile Kraterwände außerhalb des Gebiets wurden nicht getestet. Dort kann der Rover umkippen.
- Gamepad und ExpressLRS-Fernsteuerung sind im Code vorhanden und unverändert, mit dieser Fassung aber nicht an
  echter Hardware getestet. Getestet sind die Tastatur und die Fahrten nach Plan. Heartbeat (B) und neue Mission (N)
  liegen nur auf der Tastatur und auf Schaltflächen, nicht auf dem Gamepad.
- Pausiert der Browser die Darstellung, zum Beispiel in einem Hintergrund-Tab, pausiert die Simulation mit. Der
  Rover fährt dann nicht ohne Befehl weiter, aber eine Sekunde Simulationszeit dauert länger als eine Sekunde.
- Die Brücke braucht Python sowie `generated/` und `simulation/` im Wurzelverzeichnis des Repositories. Ohne sie
  startet keine Mission.
