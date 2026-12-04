# Codegenerierung (V2)

Die beiden Steuerungen laufen als Python-Code, den das Werkzeug **itemis CREATE 5.6.3** erzeugt. Dieser Code liegt in
[`generated/`](../generated) und wird nie von Hand geschrieben oder geändert. Soll sich das Verhalten ändern, ändert
man das Statechart und erzeugt den Code neu.

## Woher der Code kommt

```mermaid
flowchart LR
  XML["UPPAAL-Modell<br/>lunar_rover.xml<br/>(verifiziert, Stufe 03)"] -- "1:1 übertragen,<br/>per Test geprüft" --> YSC["Statecharts<br/>mission_controller.ysc<br/>safety_controller.ysc"]
  YSC -- "itemis CREATE<br/>lunar_rover.sgen" --> PY["generated/<br/>mission_controller.py<br/>safety_controller.py"]
  PY --> INT["von Hand:<br/>simulation/controllers.py"]
```

Das UPPAAL-Modell ist die verifizierte Quelle der Wahrheit ([verification.md](verification.md)). Seine beiden
Steuerungen sind als Statecharts in itemis CREATE übertragen, mit denselben Zuständen, Bedingungen und Aktionen
([models.md](models.md)). Aus den Statecharts erzeugt der offizielle Python-Generator von itemis CREATE
(`create::python`) je Steuerung eine Python-Klasse.

Gegenüber V1 hat sich nur die Missionssteuerung geändert. Sie liest Akkustand und Abstand statt Position und Akku,
rechnet den Energiebedarf selbst aus und wünscht `MANUAL` oder `RETURN` statt `FORWARD` oder `BACKWARD`. Für die
Sicherheitssteuerung erzeugt der Generator Byte für Byte denselben Code wie in V1.

## Erzeugte und handgeschriebene Dateien

| Datei | Herkunft |
|---|---|
| `models/itemis/mission_controller.ysc`, `safety_controller.ysc` | Statecharts mit 4 und 3 Zuständen, von Hand aus dem UPPAAL-Modell übertragen |
| `models/itemis/lunar_rover.sgen` | Generatormodell: beide Statecharts → Python in den Ordner `generated` |
| `models/itemis/.project` | Eclipse-Projekt `lunar_rover`; sein Ordner `generated` ist mit `<Repository>/generated` verknüpft |
| `generator/run_scc.py` | startet den Generator ohne GUI (`make generate`) |
| `generated/mission_controller.py`, `generated/safety_controller.py` | **erzeugt**, nie von Hand ändern |
| `simulation/controllers.py` | von Hand: verbindet den erzeugten Code mit der Umgebung und enthält die Arbitrierung |

Die Aufgabe erlaubt, Sensor- und Aktoranbindung, Simulationsumgebung und Laufzeitintegration von Hand zu schreiben.
`simulation/controllers.py` trifft aber keine Entscheidung der Steuerungen. Die Datei setzt die Messwerte, löst den
Schritt aus und liest die Ausgaben. Den Energiebedarf und die Rückfahrt berechnet allein der erzeugte Code.

## Wie die Generierung funktioniert

Die Übertragung vom UPPAAL-Automaten ins Statechart folgt festen Regeln:

- Jeder Zustand wird ein Zustand gleichen Namens, jede Kante eine Transition. Bedingungen und Aktionen bleiben
  gleich, nur die Schreibweise ändert sich (`and` → `&&`, `or` → `||`).
- Die Taktsignale `step` (rechnen) und `tick` (eine Sekunde ist vorbei) werden Eingangsereignisse.
- Die Konstanten `AREA_LIMIT`, `BATTERY_RESERVE`, `WATCHDOG_TIMEOUT`, `STOP`, `MANUAL` und `RETURN` haben dieselben
  Werte wie im UPPAAL-Modell.
- Akkustand, Abstand und Heartbeat sind Eingänge. Der Fahrwunsch, die Freigabe und der Watchdog-Zähler starten mit
  denselben Werten wie im Modell (`STOP`, `false`, `0`).

Die Einstellungen sind:

| Wo | Einstellung | Wirkung |
|---|---|---|
| Statechart | `@EventDriven` | Die Steuerung rechnet nur, wenn ein Ereignis (`step` oder `tick`) kommt. |
| Statechart | `@SuperSteps(no)` | Ein Ereignis löst höchstens einen Zustandswechsel aus. |
| `.sgen` | `DefaultTimer = false`, `RuntimeTemplate = false` | Keine Timer-Klasse und keine Vorlage für eine Laufzeitschleife; beides wird nicht gebraucht. |
| `.sgen` | `targetProject`, `targetFolder` | Ausgabe in den verknüpften Ordner `generated` |

### Zeit, Ereignisse und Nebenläufigkeit

Der erzeugte Code kennt keine Uhr und keine Timer. Eine Sekunde besteht
aus einem `step` und, nach dem Fahren, einem `tick` (Ablauf in [interfaces.md](interfaces.md)). Der Watchdog ist
ein Zähler, den jeder `tick` um 1 erhöht, wie im UPPAAL-Modell. Ein Ereignis wird in eine Warteschlange gelegt und
sofort vollständig abgearbeitet, bevor der Aufruf zurückkehrt. Es gibt keine Threads. Die Reihenfolge von
Missions- und Sicherheitssteuerung innerhalb einer Sekunde ist egal, weil keine die Ausgabe der anderen liest.

### Der Name `RETURN_VARIABLE`

`return` ist in Python ein Schlüsselwort. Der Generator hängt deshalb an
Namen, die einem Schlüsselwort entsprechen, `_variable` an und schreibt Konstanten groß. Aus der Konstante `RETURN`
wird im erzeugten Code `RETURN_VARIABLE`. Das ist eine feste Regel des Generators (`Naming.xtend` im
Python-Generator von itemis CREATE), kein Fehler im Modell. Modell, Statechart und Dokumentation sprechen weiter von
`RETURN`. Nur `simulation/controllers.py` kennt den erzeugten Namen und übersetzt ihn zurück. Ein Test prüft, dass
dies der einzige Unterschied zwischen den Namen im Statechart und im erzeugten Code ist.

### Arbitrierung

Sie ist im Modell eine zustandslose Funktion und wird nicht erzeugt. itemis CREATE erzeugt nur
Code aus Statecharts. Ein eigenes Statechart für die Arbitrierung wäre eine dritte Steuerung, und eingebaut in eine
der beiden müsste diese die Ausgabe der anderen lesen ([architecture.md](architecture.md)). `arbitrate()` in
`simulation/controllers.py` ist deshalb von Hand geschrieben und entspricht der Funktion im UPPAAL-Modell: ohne
Freigabe `STOP`, sonst der Fahrwunsch. Die Notabschaltung hat damit Vorrang vor allem anderen. Ob der Rover
zurückfährt oder frei fährt, entscheidet die Missionssteuerung über ihren Zustand. Sie wünscht `RETURN` nur auf der
Rückfahrt und `MANUAL` nur in der Erkundung; beides zugleich gibt es nicht.

## Code erzeugen

In der GUI klickt man in itemis CREATE im Projekt `lunar_rover` mit der rechten Maustaste auf `lunar_rover.sgen`
und wählt Generate Code Artifacts. Der Code landet über den verknüpften Ordner direkt in `<Repository>/generated`.

Ohne GUI genügt `make generate`. Das ruft `generator/run_scc.py` auf, das denselben offiziellen Generator startet. Das
Skript umgeht nur einen Fehler des mitgelieferten macOS-Startskripts `scc`: Es stürzt ab, weil es auf einen
Launcher und eine x86_64-Java-Laufzeit verweist, die im arm64-Paket fehlen. Der Generator arbeitet in einem
temporären Ordner; ins Repository schreibt das Skript nur die beiden erzeugten Dateien. Liegt itemis CREATE nicht
unter `/Applications`, gibt man den Ort mit `ITEMIS_CREATE_APP` an.

Um das Projekt in einen Workspace aufzunehmen: File → Import… → General → Existing Projects into Workspace → Select
root directory: `<Repository>/models/itemis` → Finish. Dabei Copy projects into workspace nicht anhaken. Wurde das Projekt
ohne GUI aufgenommen (z. B. mit dem Headless-Import von CDT), einmal Project → Clean… für `lunar_rover`
ausführen. Vorher findet `lunar_rover.sgen` die Statecharts nicht („Could not resolve reference to model“).

## Erzeugten Code verwenden

`simulation/controllers.py` stellt je Steuerung ein Objekt bereit, das beim Anlegen im Einschaltzustand steht.
In jeder Sekunde:

1. `mission.step(battery, distance)` und `safety.step(heartbeat)`: je ein Schritt, Rückgabe sind Fahrwunsch und
   Freigabe.
2. `arbitrate(Fahrwunsch, Freigabe)` ergibt den Befehl an den Antrieb.
3. Nach dem Fahren `safety.tick()`: Der Watchdog zählt weiter. Die Missionssteuerung hat kein `tick`.

Den Zustand liest man mit `mission.state` und `safety.state`, z. B. `"EXPLORING"`. Die Umgebung und die Schleife
über die Sekunden gehören zur Kernsimulation (Stufe 05, [simulation.md](simulation.md)). Für die Modelländerung
nehmen beide Objekte auch eine neu erzeugte Klasse an.

## Prüfung

Die Tests in `tests/test_itemis_codegen.py` laufen mit `make test`. Sie prüfen Struktur und Verhalten. Ein Beweis,
dass der erzeugte Code korrekt ist, sind sie nicht.

- Jedes Statechart hat genau die Zustände, Transitionen, Konstanten und Startwerte seines UPPAAL-Automaten. Die
  erzeugte Klasse hat genau die Konstanten, Eingänge, Ausgaben und Ereignisse des Statecharts, bis auf
  `RETURN_VARIABLE`. Es gibt zwei Steuerungen mit zusammen sieben Zuständen.
- Die Missionssteuerung wird für jeden Zustand und jede Kombination aus Akkustand 0 bis 100 und Abstand 0 bis 5
  geprüft. Jeder Schritt muss denselben Folgezustand und Fahrwunsch ergeben wie im Modell. Dazu kommen die
  Grenzfälle aus [interfaces.md](interfaces.md), etwa Startakku 2 und 3, beide Gründe für die Rückfahrt einzeln und
  zusammen und die Rückfahrt ab der Basis. „Mission erfüllt“ muss bei jeder Eingabe bestehen bleiben.
- Bei der Sicherheitssteuerung kommt ein Heartbeat eine Sekunde vor dem Timeout, genau beim Timeout und eine Sekunde
  danach, jeweils im Fahrbetrieb und vor dem ersten Heartbeat.
- Wechseln beide Steuerungen in derselben Sekunde, muss der Befehl `STOP` sein. Die Arbitrierung muss für alle 6
  möglichen Eingaben dasselbe ergeben wie im Modell.
- S1 bis S13 aus [scenarios.md](scenarios.md) laufen mit derselben vereinfachten Umgebung wie der Machbarkeitstest
  aus Stufe 02 (`tests/test_codegen_feasibility.py`). Das ist noch nicht die Simulation aus Stufe 05.
- Über ganze Abläufe muss das Protokoll jeder Sekunde gleich dem der Steuerungen sein, die der Machbarkeitstest
  unabhängig davon direkt aus dem UPPAAL-Modell übersetzt. Das wird für alle 1024 Muster ausfallender Heartbeats in
  den Sekunden 1 bis 10 mit zehn Startakkus und zwei Fahrweisen geprüft, außerdem für 500 zufällige Abläufe, in denen
  Akkustand, Abstand und Heartbeat unabhängig voneinander gewählt werden.
- Ein neuer Lauf des Generators muss Byte für Byte den Inhalt von `generated/` ergeben. Ist itemis CREATE nicht
  installiert, wird dieser Test übersprungen.

Dass die Tests Fehler finden, wurde an einer Kopie des Repositorys ausprobiert. Acht absichtlich eingebaute Fehler
fielen alle auf, darunter eine Reserve von 0 statt 1, `>` statt `≥` am Gebietsrand, ein Timeout von 4 statt 3 und
eine Arbitrierung, die `RETURN` ohne Freigabe durchlässt.

## Ergebnisse

Stand 2026-12-04, macOS auf Apple Silicon, itemis CREATE 5.6.3 (Build 5.6.3.202607291250):

- `make generate`: Exit-Code 0, „MissionController done.“, „SafetyController done.“. Zwei Läufe ergeben Byte für
  Byte dieselben Dateien.
- `tests/test_itemis_codegen.py`: 82 von 82 Tests bestanden, einschließlich Reproduzierbarkeit.
- UPPAAL-Modell und Abfragen sind seit Stufe 03 unverändert; ihre SHA-256-Werte stimmen mit dem
  Verifikationsprotokoll überein. Die Ergebnisse aus [verification.md](verification.md) gelten also weiter.
- Die Generierung in der GUI wurde für V2 nicht erneut von Hand ausgeführt. In V1 ergab sie dieselben Dateien wie
  `make generate`; `.sgen` und `.project` sind seitdem unverändert.

## Grenzen

- Die Verifikation gilt für das UPPAAL-Modell. Für die Statecharts und den erzeugten Code stützt sie sich auf die
  strukturelle Gleichheit und die Tests oben. Bewiesen ist die Gleichheit nicht.
- Im UPPAAL-Modell haben Akkustand (0 bis 100), Abstand (0 bis 5) und Watchdog-Zähler (0 bis 3) feste
  Wertebereiche. Python-Ganzzahlen sind unbeschränkt. Die Bereiche muss die Umgebung einhalten; die Tests decken
  genau diese Bereiche ab.
- Die Arbitrierung wird nicht von itemis CREATE erzeugt (siehe oben).
- itemis CREATE läuft mit einer Testlizenz bis 2027-01-02. Ohne Lizenz lässt sich nicht neu erzeugen; der erzeugte
  Code läuft aber ohne itemis CREATE.
- Nach dem Erzeugen meldet der Lizenzmanager einen Fehler beim Beenden. Er betrifft weder die Ausgabe noch den
  Exit-Code.
