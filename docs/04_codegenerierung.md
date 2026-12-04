# 4. Codegenerierung

In der modellgetriebenen Entwicklung tippen wir die Steuerungslogik nicht von Hand ab, sondern lassen sie automatisch aus unseren Statecharts erzeugen. Dafür verwenden wir den offiziellen Python-Generator von **itemis CREATE 5.6.3**.

Der erzeugte Code landet im Ordner [`generated/`](../generated) und wird **niemals von Hand bearbeitet** – soll sich etwas am Verhalten ändern, passen wir das Statechart an und erzeugen den Code neu.

```mermaid
flowchart LR
  M["Statecharts (.ysc)"] -- "make generate" --> G["itemis CREATE"] --> P["generated/*.py"] --> I["simulation/controllers.py"]
```

## Wie aus den Modellen Python-Code wird

Die Einstellungen für den Generator liegen in der Konfigurationsdatei [`models/itemis/lunar_rover.sgen`](../models/itemis/lunar_rover.sgen):

- **Generator & Zielordner:** `create::python` erzeugt aus beiden Statecharts (`MissionController` und `SafetyController`) Python-Dateien im Ordner `generated/` (über `targetProject = "lunar_rover"`, `targetFolder = "generated"` und die Eclipse-Projektdatei `.project` direkt mit dem Ordner `generated/` im Repository verknüpft).
- **Zusatzfeatures bewusst abgeschaltet:**
  - `DefaultTimer = false`: Schaltet die eingebaute Echtzeit-Uhr von itemis CREATE ab – unsere Simulation gibt den Sekundentakt selbst über `tick` vor.
  - `RuntimeTemplate = false`: Erzeugt keine vorgefertigte Hauptschleife, weil unsere eigene Simulationsschleife die Controller gezielt aufruft.
- **Statechart-Einstellungen (in beiden `.ysc`-Dateien):**
  - `@EventDriven`: Ein Automat rechnet nur dann, wenn wir ihn ausdrücklich mit einem Ereignis (`step` oder `tick`) aufrufen – nicht dauerhaft im Hintergrund.
  - `@SuperSteps(no)`: Verhindert, dass ein Automat innerhalb eines einzigen Aufrufs mehrere Zustandswechsel hintereinander durchläuft (pro Sekunde also höchstens einen Schritt – z. B. nicht in derselben Sekunde von `EXPLORING` über `RETURNING` direkt nach `COMPLETED`).

**Code neu erzeugen:**
- **Über die Kommandozeile (Standard):** `make generate` ruft über [`generator/run_scc.py`](../generator/run_scc.py) denselben offiziellen Generator ohne grafische Oberfläche auf *(das Hilfsskript umgeht lediglich einen bekannten Absturz des mitgelieferten macOS-Startskripts auf Apple Silicon)*. Zwei Durchläufe liefern Byte für Byte identische Dateien.
- **In der grafischen Oberfläche:** Rechtsklick auf `models/itemis/lunar_rover.sgen` in itemis CREATE → *Generate Code Artifacts*.

*Gut zu wissen fürs Team:* Eine itemis-CREATE-Lizenz braucht man **nur**, wenn man die Modelle ändert und Code neu generieren will. Der bereits erzeugte Code in `generated/` nutzt ausschließlich die Python-Standardbibliothek und läuft direkt auf jedem Rechner mit Python 3.

## Was ist generiert – und was ist handgeschrieben?

Generierte Steuerungslogik und handgeschriebener Rahmen-Code liegen sauber getrennt in verschiedenen Ordnern:

| Bereich | Dateien | Aufgabe |
|---|---|---|
| **Modelle & Generator-Config** | [`models/itemis/mission_controller.ysc`](../models/itemis/mission_controller.ysc), [`safety_controller.ysc`](../models/itemis/safety_controller.ysc), [`lunar_rover.sgen`](../models/itemis/lunar_rover.sgen) | Vorlagen für beide Steuerungen und Generator-Einstellungen |
| **Generierter Steuerungscode** *(nie von Hand ändern)* | [`generated/mission_controller.py`](../generated/mission_controller.py), [`generated/safety_controller.py`](../generated/safety_controller.py) | Automatisch erzeugte Python-Klassen mit der gesamten Zustands-, Energie- und Watchdog-Logik |
| **Generator-Starter** | [`generator/run_scc.py`](../generator/run_scc.py) | Startet den offiziellen itemis-CREATE-Generator per `make generate` |
| **Laufzeitintegration** *(handgeschrieben)* | [`simulation/controllers.py`](../simulation/controllers.py) | Bindet beide generierten Klassen sauber an die Umgebung an und enthält die Arbitrierung |
| **Simulationsumgebung** *(handgeschrieben)* | [`simulation/runtime.py`](../simulation/runtime.py), [`simulation/scenarios.py`](../simulation/scenarios.py) | Simuliert Rover, Sensoren, 1-Sekunden-Takt und Testszenarien (siehe [Kapitel 5](05_simulation_und_validierung.md)) |

**Klare Aufgabentrennung im Code:**
- Der handgeschriebene Code in [`simulation/controllers.py`](../simulation/controllers.py) trifft **keine** eigene Missions- oder Sicherheitsentscheidung. Er reicht nur Messwerte hinein, stößt den generierten Automaten an und liest das Ergebnis wieder ab.
- Einzige Logik im Integrationscode ist unsere dreizeilige Arbitrierungsfunktion – der „Not-Aus-Schalter“ aus Kapitel 2 (`if move_permitted: return mission_request else: return STOP`). Da sie keinen Zustand und kein Gedächtnis besitzt, wird sie nicht als eigenes Statechart modelliert.
- **Kleiner Sonderfall `RETURN_VARIABLE`:** Weil `return` in Python ein reserviertes Schlüsselwort ist, benennt itemis CREATE die Konstante `RETURN` im generierten Code automatisch in `RETURN_VARIABLE` um. Nur `simulation/controllers.py` kennt diesen Namen und übersetzt ihn sauber zurück, sodass überall sonst einheitlich `RETURN` steht.

## Wie der generierte Code zur Laufzeit tickt

In jeder simulierten Sekunde ruft die Laufzeitintegration genau drei Dinge auf: erst `mission.step(battery, distance)` und `safety.step(heartbeat)`, dann `arbitrate(...)` für den Antriebsbefehl und nach der Rover-Bewegung `safety.tick()`.

- **Modellzeit und Timer:** Der generierte Code hat weder eine Systemuhr noch Hintergrund-Timer. Eine Sekunde Modellzeit ist schlicht ein Durchlauf der Simulationsschleife (`step` → Umgebung bewegt sich → `tick`). Der Watchdog ist genau derselbe einfache Ganzzahl-Zähler wie im Modell.
- **Ereignisreihenfolge:** Jeder Aufruf (`step` oder `tick`) wird sofort und vollständig abgearbeitet, bevor die Funktion zurückkehrt. Pro Aufruf gibt es höchstens einen Zustandswechsel; unpassende Ereignisse verfallen sofort.
- **Nebenläufigkeit:** Alles läuft deterministisch nacheinander in einem einzigen Thread (keine parallelen Threads, die sich in die Quere kommen könnten). Weil Missions- und Sicherheitssteuerung keine Daten voneinander lesen, liefern sie in jeder Aufrufreihenfolge dasselbe Ergebnis.

## Woher wir wissen, dass Code und UPPAAL-Modell zusammenpassen

Die mathematische Verifikation in [Kapitel 3](03_verifikation.md) lief am UPPAAL-Modell, der Python-Code entsteht aber aus den itemis-CREATE-Statecharts. Ein Beweis am UPPAAL-Modell garantiert daher allein noch nicht, dass der generierte Code fehlerfrei ist.

Um diese Lücke zu schließen, vergleicht unsere automatische Testsuite [`tests/test_itemis_codegen.py`](../tests/test_itemis_codegen.py) (Teil von `make test`) Struktur und Verhalten automatisch:

1. **Strukturvergleich:** Prüft, dass beide Statecharts genau dieselben Zustände, Übergänge, Konstanten und Startwerte haben wie das UPPAAL-Modell – und dass die generierten Python-Klassen exakt dazu passen (bis auf `RETURN_VARIABLE`).
2. **Verhaltensvergleich:** Testet die erzeugte Missionssteuerung für alle Kombinationen aus Akku (`0–100`) und Abstand (`0–5`), prüft alle `1024` möglichen Heartbeat-Ausfallmuster über `10` Sekunden sowie `500` zufällige Eingabefolgen und Grenzfälle gegen eine kleine Referenz-Umsetzung, die direkt aus der UPPAAL-Datei eingelesen wird.
3. **Reproduzierbarkeit:** Prüft, dass ein frischer Generatorlauf Byte für Byte dieselben Dateien in `generated/` erzeugt.

Alle **82 Tests** dieser Suite bestehen. Tests ersetzen zwar keinen mathematischen Beweis für den Codegenerator selbst, sichern aber sehr zuverlässig ab, dass der laufende Python-Code dem verifizierten Modell entspricht. Einziger technischer Unterschied: Python begrenzt Ganzzahlen nicht automatisch wie UPPAAL – gültige Sensorwerte sicherzustellen bleibt Aufgabe der Umgebung.
