# Codegenerierung (V1)

Hier steht, wie aus den Steuerungen Python-Code wird. Werkzeug ist **itemis CREATE 5.6.3** mit seinem offiziellen
Python-Generator (`create::python`). Der erzeugte Code liegt in [`generated/`](../generated) und wird nie von Hand
geändert. Ändert sich das Verhalten, ändert man das Statechart und erzeugt den Code neu.

## Kette

```mermaid
flowchart LR
  XML["UPPAAL-Modell<br/>lunar_rover.xml<br/>(verifiziert, Stufe 03)"] -- "1:1 übertragen,<br/>per Test geprüft" --> YSC["Statecharts<br/>mission_controller.ysc<br/>safety_controller.ysc"]
  YSC --> SGEN["Generatormodell<br/>lunar_rover.sgen"]
  SGEN -- "itemis CREATE<br/>create::python" --> PY["generated/<br/>mission_controller.py<br/>safety_controller.py"]
```

Das UPPAAL-Modell bleibt die verifizierte Quelle der Wahrheit. Die Statecharts sind seine Übertragung in das
Werkzeug, das den Code erzeugt. Dass beide gleich sind, prüft `tests/test_itemis_codegen.py` (siehe unten).

## Dateien

| Datei | Rolle |
|---|---|
| `models/itemis/.project` | Eclipse-Projekt `lunar_rover` für itemis CREATE. Der Ordner `generated` im Projekt ist mit `<Repository>/generated` verknüpft. |
| `models/itemis/mission_controller.ysc` | Statechart `MissionController` (MC), 4 Zustände |
| `models/itemis/safety_controller.ysc` | Statechart `SafetyController` (SC), 3 Zustände |
| `models/itemis/lunar_rover.sgen` | Generatormodell: beide Statecharts → Python in den Ordner `generated` |
| `generator/run_scc.py` | startet den offiziellen Generator ohne GUI (`make generate`) |
| `generated/*.py` | erzeugter Code, nie von Hand ändern |

## Vom UPPAAL-Automaten zum Statechart

| UPPAAL ([`lunar_rover.xml`](../models/uppaal/lunar_rover.xml)) | itemis CREATE |
|---|---|
| Template `MissionController`, `SafetyController` | gleichnamiges Statechart mit einer Region |
| Location, Startlocation | Zustand gleichen Namens, Startpunkt mit Pfeil auf den Startzustand |
| Kante `guard / sync? / assignment` | Transition `Ereignis [Bedingung] / Aktion` |
| Kanal `step?` (Steuerungen rechnen), `tick?` (eine Sekunde ist vergangen) | Eingangsereignisse `in event step`, `in event tick` |
| `and`, `or`, Zuweisungen mit `,` | `&&`, `\|\|`, Zuweisungen mit `;` |
| Konstanten (`BATTERY_LOW`, `TARGET_POSITION`, `BASE_POSITION`, `WATCHDOG_TIMEOUT`, `STOP`, `FORWARD`, `BACKWARD`) | `const` mit gleichem Wert |
| Ausgaben `mission_request`, `move_permitted` und Watchdog `watchdog_counter` | `var` mit gleichem Startwert (`STOP`, `false`, `0`) |
| Eingänge `position`, `battery`, `heartbeat` | `var` ohne Startwert; die Umgebung setzt sie vor jedem Schritt |
| Eine Steuerung wechselt pro Schritt höchstens einmal | `@EventDriven`, `@SuperSteps(no)`: Ein Ereignis löst genau einen Schritt mit höchstens einem Wechsel aus |

Jede UPPAAL-Kante ist genau eine Transition mit denselben Bedingungen und Aktionen. Es gibt keine zusätzlichen
Zustände, Transitionen oder Steuerungen. Die Bedingungen der Kanten eines Zustands schließen sich gegenseitig aus.
Die Reihenfolge, in der itemis CREATE sie prüft (die Zahlen an den Pfeilen), ändert also nichts.

**Arbitrierung.** Sie bleibt, was sie im Modell ist: die zustandslose Funktion `arbitrate()` ohne eigenen Zustand
([architecture.md](architecture.md)). itemis CREATE erzeugt Code nur aus Statecharts. Ein eigenes Statechart für die
Arbitrierung wäre eine dritte Steuerung, und in MC oder SC eingebaut müsste eine Steuerung die Ausgabe der anderen
lesen. Beides widerspricht der Architektur. Die Arbitrierung wird deshalb nicht von itemis CREATE erzeugt. In Python
gehört sie zur handgeschriebenen Laufzeitintegration ([`simulation/runtime.py`](../simulation/runtime.py), Stufe 05). Das passt zur Aufgabe: Generiert werden muss die wesentliche
zustandsbasierte Steuerungslogik, und handgeschriebener Code darf die Aktoranbindung und die Laufzeitintegration
übernehmen. Die Arbitrierung hat keinen Zustand; ihr Verhalten ist mit UPPAAL verifiziert (E2) und über alle 6
Eingangskombinationen getestet (`tests/test_simulation.py`).

## Code erzeugen

**In der GUI (ein Klick):** In itemis CREATE im Projekt `lunar_rover` auf `lunar_rover.sgen` rechtsklicken →
**Generate Code Artifacts**. Der Code landet über den verknüpften Ordner direkt in `<Repository>/generated`.

**Ohne GUI:** `make generate` (ruft `generator/run_scc.py` auf). Das Skript startet denselben offiziellen Generator.
Es umgeht nur einen Fehler des mitgelieferten macOS-Startskripts `scc` (Absturz, weil es auf einen Launcher und eine
x86_64-Java-Laufzeit verweist, die im arm64-Paket fehlen). Der Generator arbeitet in einem temporären Ordner. Ins
Repository schreibt das Skript nur die erzeugten Dateien. Liegt itemis CREATE nicht unter `/Applications`, gibt man
den Ort mit `ITEMIS_CREATE_APP` an.

**Projekt in einen Workspace aufnehmen:** File → Import… → General → Existing Projects into Workspace → Select root
directory: `<Repository>/models/itemis` → **Copy projects into workspace nicht anhaken** → Finish. Wurde das Projekt ohne
GUI registriert (z. B. mit dem Headless-Import von CDT, der dabei das automatische Bauen abschaltet), einmal
**Project → Clean…** für `lunar_rover` ausführen. Erst dieser Build nimmt die Statecharts in den Index auf, über den
`lunar_rover.sgen` sie findet; vorher meldet „Generate Code Artifacts“ „Could not resolve reference to model“.

## Generierten Code verwenden

Je Steuerung ein Objekt. `enter()` setzt den Einschaltzustand. In jeder Sekunde (Ablauf aus
[interfaces.md](interfaces.md)):

1. Messwerte setzen: `mc.position`, `mc.battery`, `sc.heartbeat`.
2. `mc.raise_step()`, `sc.raise_step()`: je ein Schritt.
3. Ausgaben lesen: `mc.mission_request`, `sc.move_permitted`; daraus `arbitrate()` den Befehl.
4. Nach dem Fahren `sc.raise_tick()`: Der Watchdog zählt weiter. Die MC hat kein `tick`.

Zustände fragt man mit `is_state_active(...)` ab, z. B. `SafetyController.State.main_region_emergency_stop`. Der
Code braucht nur die Python-Standardbibliothek.

## Prüfung

`tests/test_itemis_codegen.py` (Teil von `make test`):

| Prüfung | Was sie zeigt |
|---|---|
| Struktur | Zustände, Startzustand und Transitionen (Ereignis, Bedingung, Aktion) jedes Statecharts sind genau die des UPPAAL-Templates. Konstanten und Startwerte stimmen mit dem UPPAAL-Modell überein. |
| Konfiguration | `.sgen`, Eclipse-Projekt und verknüpfter Ordner passen zusammen; in `generated/` liegt nur Generatorausgabe. |
| Szenarien | Der erzeugte Code reproduziert mit dem Ablauf aus [interfaces.md](interfaces.md) die Ereignisse und Endzustände von S1 bis S11 ([scenarios.md](scenarios.md)). |
| Gleichheit mit dem Modell | Für jedes Muster ausfallender Heartbeats in den Sekunden 1 bis 10 (1024 Muster) und die Startakkus 0, 6, 7, 9, 11, 12, 100 ist das Protokoll jeder Sekunde (Zustände, `watchdog_counter`, Position, Akku, Fahrwunsch, Freigabe, Befehl) gleich dem der aus UPPAAL übersetzten Steuerungen. |
| Reproduzierbarkeit | Ein neuer Lauf des Generators ergibt Byte für Byte den Inhalt von `generated/`. Wird übersprungen, wenn itemis CREATE nicht installiert ist. |

Dass die Tests Fehler finden, wurde einmalig von Hand ausprobiert. Eine geänderte Watchdog-Grenze, eine
geänderte Umkehrbedingung im erzeugten Code und eine geänderte Bedingung im Statechart fielen jeweils auf.

## Ergebnisse

Stand 2026-12-03, macOS auf Apple Silicon, itemis CREATE 5.6.3 (Build 5.6.3.202607291250):

- `make generate`: Exit-Code 0, „MissionController done.“, „SafetyController done.“, etwa 3 s. Zweimal
  hintereinander erzeugt ergibt Byte für Byte dieselben Dateien.
- GUI (von Hand geprüft): Beide Statecharts öffnen sich in itemis CREATE und wurden als Diagramme durchgesehen.
  „Generate Code Artifacts“ auf `lunar_rover.sgen` erzeugt beide Steuerungen. Dafür war nach dem
  Headless-Import einmal **Project → Clean…** nötig (siehe „Projekt in einen Workspace aufnehmen“).
- Die Ausgabe der GUI ist gleich der von `make generate` (Reproduzierbarkeitstest grün nach dem GUI-Lauf).
- `make test`: 58 von 58 Tests bestanden, davon 30 in `tests/test_itemis_codegen.py`.
- Die Umsetzung mit itemis CREATE wurde am 2026-12-03 abgenommen.

## Grenzen

- Die Verifikation aus Stufe 03 gilt für das UPPAAL-Modell. Für die Statecharts stützt sie sich auf die
  strukturelle Gleichheit und die Tests oben. Die Gleichheit des Verhaltens ist nur für begrenzte Abläufe
  (Sekunden 0 bis 14, gewählte Startakkus) getestet, nicht bewiesen.
- In UPPAAL haben `position`, `battery` und `watchdog_counter` Wertebereiche. Python-Ganzzahlen sind unbeschränkt. Die
  Bereiche hält die Laufzeitintegration ein, und UPPAAL hat gezeigt, dass das Modell sie nie verlässt.
- Die Arbitrierung wird nicht von itemis CREATE erzeugt (siehe oben).
- itemis CREATE läuft mit einer Testlizenz bis 2027-01-02. Ohne Lizenz lässt sich nicht neu erzeugen; der
  erzeugte Code läuft aber ohne itemis CREATE.
- Nach dem Erzeugen meldet der Lizenzmanager eine `NullPointerException`. Sie betrifft weder die Ausgabe noch den
  Exit-Code.
