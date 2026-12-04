# 2. Architektur und Verhaltensmodelle

In [Kapitel 1](01_use_case_und_anforderungen.md) haben wir festgelegt, **was** der Rover tun soll. Jetzt schauen wir uns an, **wie** die Steuerung aufgebaut ist, wie ihre beiden Zustandsautomaten entscheiden und warum wir für die Prüfung später ein zweites Modell in UPPAAL verwenden.

## Wie die Steuerung aufgebaut ist

Die Steuerung besteht aus **zwei kleinen, voneinander getrennten Teilen**:

- **Missionssteuerung:** Schaut jede Sekunde auf Akku und Abstand und gibt ihren Fahrwunsch aus – freie Fahrt (`MANUAL`), automatische Rückfahrt (`RETURN`) oder Anhalten (`STOP`).
- **Sicherheitssteuerung:** Prüft jede Sekunde, ob ein Heartbeat ankommt (mit einem einfachen Sekundenzähler, dem *Watchdog*), und sagt nur **Ja** (Fahrt erlaubt) oder **Nein** (gesperrt).

Beide Teile reden absichtlich nicht miteinander. Direkt vor dem Antrieb sitzt deshalb eine winzige **Vorrang-Regel (Arbitrierung)** – am besten stellt man sie sich wie einen **Not-Aus-Schalter** vor:

- Sagt die Sicherheitssteuerung **Ja**, geht der Wunsch der Missionssteuerung an den Antrieb.
- Sagt die Sicherheitssteuerung **Nein**, geht immer **`STOP`** an den Antrieb – egal, was Missionssteuerung oder Fahrer wollen.

Der Vorteil dieser Trennung: Selbst wenn die Missionssteuerung einmal einen Fehler hätte, kann die Sicherheitssteuerung den Rover jederzeit stoppen. Die Eingaben des Fahrers gehen direkt an den Antrieb und wirken dort ausschließlich bei `MANUAL`.

```mermaid
flowchart LR
  USR["Fahrer"]
  subgraph ENV["Simulierte Umgebung"]
    SENS["Sensoren (Akku, Abstand, Heartbeat)"]
    DRV["Antrieb und Fahrzeugphysik"]
  end
  subgraph CTRL["Steuerung"]
    MC["Missionssteuerung"]
    SC["Sicherheitssteuerung (Watchdog)"]
    ARB{"Arbitrierung (Not-Aus-Vorrang)"}
  end

  USR -- "Gas, Bremse, Lenkung (nur bei MANUAL)" --> DRV
  SENS -- "Akkustand, Abstand" --> MC
  SENS -- "Heartbeat" --> SC
  MC -- "Fahrwunsch" --> ARB
  SC -- "Fahrfreigabe" --> ARB
  ARB -- "Befehl (STOP / MANUAL / RETURN)" --> DRV
  DRV -. "Rückwirkung auf Akku und Abstand" .-> SENS
```

### Schnittstellen (welche Daten fließen hin und her?)

Alle Eingänge werden einmal pro Sekunde gelesen; der berechnete Antriebsbefehl gilt bis zum nächsten Sekundentakt.

| Signal | Richtung | Wertebereich & Einheit | Startwert | Bedeutung |
|---|---|---|---|---|
| `battery` | Sensor → Missionssteuerung | Ganze Zahl `0..100` (Energieeinheiten) | Startakku | Aktueller Akkustand |
| `distance` | Sensor → Missionssteuerung | Ganze Zahl `≥ 0` (Wegeinheiten, erlaubt bis `4`) | `0` | Abstand zur Basis (`0` = stehend in der Basiszone) |
| `heartbeat` | Sensor → Sicherheitssteuerung | Wahrheitswert (`ja` / `nein` pro Sekunde) | `nein` | Lebenszeichen des Sensorsystems |
| `mission_request` | Missionssteuerung → Arbitrierung | `STOP`, `MANUAL`, `RETURN` | `STOP` | Fahrwunsch der Mission |
| `move_permitted` | Sicherheitssteuerung → Arbitrierung | Wahrheitswert (`true` / `false`) | `false` | Fahrfreigabe der Sicherheit |
| `actuator_command` | Arbitrierung → Antrieb | `STOP`, `MANUAL`, `RETURN` | `STOP` | Endgültiger Befehl an den Antrieb |
| `driver_input` | Fahrer → Antrieb | Fahreingabe (Gas, Bremse, Lenkung) | Ruhe | Wirkt nur bei `MANUAL` |

Zusätzlich werden für Logs und Tests die aktuellen Zustände beider Steuerungen sowie der Stand des Watchdog-Zählers (`0..3` Sekunden) mitgeschrieben; keine Komponente liest diese Werte aus.

## Wie die beiden Steuerungen entscheiden (Statecharts)

Die Logik beider Steuerungen ist als **Statechart** im Werkzeug **itemis CREATE** gezeichnet. Ein Statechart ist einfach ein Kästchen-und-Pfeile-Diagramm aus Zuständen und Übergängen – das Besondere daran: Aus genau diesen Zeichnungen erzeugt itemis CREATE später automatisch unseren Python-Code.

> **Kurz-Legende zum Lesen der Diagramme:**
> - **Schwarzer Punkt** = Startzustand beim Einschalten.
> - **Pfeilbeschriftung `Ereignis [Bedingung] / Aktion`:** Wenn das Ereignis eintritt (`step` = neue Sekunde prüfen, `tick` = eine Sekunde ist vorbei) **und** die Bedingung in `[...]` stimmt, wechselt der Automat den Zustand und führt die Aktion nach `/` aus. (`&&` heißt *und*, `||` heißt *oder*.)
> - **Feste Konstanten im Modell:** `AREA_LIMIT = 4`, `BATTERY_RESERVE = 1`, `WATCHDOG_TIMEOUT = 3`.

### Missionssteuerung (`MissionController`)

Modell: [`models/itemis/mission_controller.ysc`](../models/itemis/mission_controller.ysc)

![Statechart der Missionssteuerung in itemis CREATE](images/MissionController_itemis.png)

Die Missionssteuerung läuft wie eine einfache Einbahnstraße durch vier Zustände (ohne eigene Timer):

1. **`IDLE` (Startzustand, `STOP`):** Der Rover wartet beim Einschalten an der Basis.
   - *Übergang nach `EXPLORING`:* Beim nächsten `step`, wenn genug Akku vorhanden ist (`battery > distance + 2`, im Diagramm als `distance + BATTERY_RESERVE + 1` geschrieben) **und** der Rover im Gebiet steht (`distance < 4`). Der Fahrwunsch wechselt auf `MANUAL`. Ist der Akku zu niedrig (`≤ 2`), bleibt er dauerhaft in `IDLE`.
2. **`EXPLORING` (`MANUAL`):** Freie Erkundung durch den Fahrer.
   - *Übergang nach `RETURNING`:* Sobald bei einem `step` der Akku knapp wird (`battery <= distance + 2`) **oder** der Gebietsrand erreicht ist (`distance >= 4`). Der Fahrwunsch wechselt auf `RETURN`.
3. **`RETURNING` (`RETURN`):** Automatische Rückfahrt zur Basis.
   - *Übergang nach `COMPLETED`:* Sobald bei einem `step` der Abstand `0` gemessen wird. Der Fahrwunsch wechselt auf `STOP`.
4. **`COMPLETED` (Endzustand, `STOP`):** Mission erfüllt – kein Pfeil führt mehr heraus, der Rover bleibt stehen.

### Sicherheitssteuerung (`SafetyController`)

Modell: [`models/itemis/safety_controller.ysc`](../models/itemis/safety_controller.ysc)

![Statechart der Sicherheitssteuerung in itemis CREATE](images/SafetyController_itemis.png)

Die Sicherheitssteuerung hat drei Zustände und einen Zähler `watchdog_counter` (Startwert `0`), der die Sekunden seit dem letzten gültigen Heartbeat mitzählt. Die kleinen Ziffern **`1`, `2`, `3`** an den Pfeilen geben die **Prüfreihenfolge (Priorität)** an – itemis CREATE prüft erst Pfeil `1`, dann `2`, dann `3`:

1. **`INIT` (Startzustand, `move_permitted = false`):** Beim Einschalten ist der Antrieb gesperrt.
   - *Pfeil `1` (nach `OPERATIONAL`):* Kommt bei `step` ein Heartbeat an **und** der Zähler ist noch `< 3`, wird der Zähler auf `0` zurückgesetzt und die Fahrt freigegeben (`move_permitted = true`).
   - *Pfeil `2` (nach `EMERGENCY_STOP`):* Steht der Zähler bei `step` bereits auf `≥ 3` (also 3 Sekunden ohne Heartbeat), greift die Notabschaltung (`move_permitted = false`). Ein zu später Heartbeat genau bei Zähler `3` erfüllt Pfeil `1` nicht mehr, sodass Pfeil `2` gewinnt.
   - *Pfeil `3` (Schleife auf `INIT`):* Nach jeder abgelaufenen Sekunde erhöht `tick` den Zähler um `1`.
2. **`OPERATIONAL` (`move_permitted = true`):** Normalbetrieb mit Fahrfreigabe.
   - *Pfeil `1` (Schleife):* Jeder rechtzeitige Heartbeat (`watchdog_counter < 3`) setzt den Zähler wieder auf `0`.
   - *Pfeil `2` (nach `EMERGENCY_STOP`):* Erreicht der Zähler `3`, wird die Freigabe entzogen (`move_permitted = false`).
   - *Pfeil `3` (Schleife):* Jedes `tick` zählt den Watchdog um `1` hoch.
3. **`EMERGENCY_STOP` (Endzustand, `move_permitted = false`):** Dauerhafter Notstopp – es gibt keinen Pfeil mehr heraus, und selbst `tick` zählt nicht mehr weiter.

**Warum zwei getrennte, flache Automaten?**
Missions- und Sicherheitslogik arbeiten logisch parallel, bleiben als zwei separate Statecharts aber komplett entkoppelt. Bei vier und drei Zuständen wären verschachtelte Unterzustände (Hierarchie) nur unnötig kompliziert.

## Was genau in einer Sekunde passiert (Ablauf & Sonderfälle)

Jede Sekunde läuft derselbe kurze Vier-Schritte-Takt ab:

1. **Messen:** Akkustand, Abstand und Heartbeat der aktuellen Sekunde einlesen.
2. **Entscheiden (`step`):** Missions- und Sicherheitssteuerung machen unabhängig voneinander höchstens einen Zustandswechsel. Die Reihenfolge spielt keine Rolle, weil keine die Werte der anderen liest.
3. **Arbitrieren:** Ohne Freigabe geht `STOP` an den Antrieb, sonst der Wunsch der Missionssteuerung. Genau dieser Stand wird für die Sekunde protokolliert.
4. **Ausführen & Weiterzählen (`tick`):** Der Rover führt den Befehl eine Sekunde lang aus; danach zählt der Watchdog-Zähler um `1` weiter (außer im `EMERGENCY_STOP`).

**Regeln für Sonderfälle:**
- **Gleichzeitige Ereignisse & Prioritäten:** Sicherheit geht immer vor. Fällt ein Timeout mit dem Start der Rückfahrt oder der Ankunft zusammen, gewinnt `STOP` (bei gleichzeitiger Ankunft werden „Mission erfüllt“ und „Notabschaltung“ beide erfasst). Kommt ein Heartbeat genau nach `3` Sekunden, gewinnt der Timeout. Treffen Energiegrenze und Gebietsrand zugleich ein, wechselt die Missionssteuerung genau einmal in `RETURNING`.
- **Höchstens ein Wechsel pro Sekunde:** Da jeder Automat pro `step` nur einen Übergang macht, wechselt die Missionssteuerung bei einer Rückfahrt, die direkt an der Basis startet, erst in der nächsten Sekunde nach `COMPLETED`.
- **Nicht behandelte Ereignisse:** Eingaben, für die im aktuellen Zustand kein Pfeil gilt (z. B. Heartbeats im `EMERGENCY_STOP` oder Fahrereingaben außerhalb von `MANUAL`), werden einfach ignoriert – nichts wird zwischengespeichert oder nachgeholt.
- **Start, Fehler und Wiederanlauf:** Beim Einschalten (vor Sekunde `0`) ist alles sicher (`IDLE`, `INIT`, `STOP`). Einziger behandelter Fehler ist der 3-s-Heartbeat-Ausfall (`EMERGENCY_STOP`). Einen automatischen Wiederanlauf gibt es aus Sicherheitsgründen nicht – nach einem Notstopp muss ein neuer Lauf gestartet werden.

## Warum wir zusätzlich ein UPPAAL-Modell haben (Verifikationsmodell)

Die Statecharts in itemis CREATE erzeugen unseren Python-Code – sie können aber **nicht mathematisch beweisen**, dass der Rover in *allen* denkbaren Situationen sicher bleibt. Dafür gibt es **UPPAAL** ([`models/uppaal/lunar_rover.xml`](../models/uppaal/lunar_rover.xml)).

UPPAAL arbeitet mit sogenannten **Timed Automata** – das sind Zustandsautomaten mit eingebauten Stoppuhren (Uhren), mit denen ein Prüfer Millionen möglicher Abläufe automatisch durchrechnet (jeden Startakku von `0` bis `100`, jedes Heartbeat-Ausfallmuster und jede erlaubte Rover-Bewegung).

Damit UPPAAL das Gesamtsystem prüfen kann, brauchen wir dort nicht nur die zwei Steuerungen, sondern auch **zwei Automaten für die Umgebung** (bewusst getrennt in Takt/Heartbeat und Fahrzeugphysik, damit jedes Diagramm klein bleibt):

```mermaid
flowchart LR
  subgraph ENV["Umgebung in UPPAAL"]
    CH["ClockAndHeartbeat<br/>1-s-Takt, Startakku, Heartbeats<br/>+ Arbitrierung & Prüfuhr"]
    RP["RoverPhysics<br/>Bewegung, Ausrollen,<br/>Akkuverbrauch & Runden"]
  end
  subgraph CTRL["Steuerung in UPPAAL"]
    MC["MissionController<br/>4 Zustände (wie Statechart)"]
    SC["SafetyController<br/>3 Zustände (wie Statechart)"]
  end

  CH -- "step / tick" --> MC
  CH -- "step / tick" --> SC
  CH -- "tick" --> RP
  RP -- "Akku & Abstand" --> MC
  MC & SC -- "Fahrwunsch & Freigabe" --> CH
  CH -- "Antriebsbefehl" --> RP
```

Was die beiden Umgebungsautomaten tun – und warum das wichtig ist:

- **`ClockAndHeartbeat`:** Gibt den 1-Sekunden-Takt vor (`step` und `tick`), ruft die Arbitrierung auf, probiert beim Start jeden Akkustand (`0..100`) durch und darf jede Sekunde frei entscheiden, ob ein Heartbeat ankommt oder ausfällt. Außerdem läuft darin eine **unabhängige Prüfuhr** mit, die die Sekunden seit dem letzten rechtzeitigen Heartbeat misst, ohne die Sicherheitssteuerung zu kennen – so können wir in [Kapitel 3](03_verifikation.md) objektiv prüfen, ob die 3-s-Frist exakt stimmt.
- **`RoverPhysics`:** Bildet die Fahrphysik über vier Phasen ab (`STANDING`, `DRIVING`, `OVERRUN` fürs Ausrollen beim Bremsen/Wenden und `HOMING` für den Rückweg). In jeder Sekunde probiert UPPAAL jede Änderung von Akku und Abstand aus, die unsere Umgebungsannahmen aus Kapitel 1 erlauben – inklusive Ausrollen und getrenntem Auf-/Abrunden.
- **Keine „Schummel-Grenzen“:** In UPPAAL darf der Abstand bewusst bis `5` steigen (über das Limit `4` hinaus) und der Akku bis `0` fallen. Würde unsere Steuerung zu spät umkehren, könnte UPPAAL den Regelverstoß also wirklich finden.
- **Schalter für den Fortschritt:** Für Sicherheitsprüfungen darf alles schiefgehen (beliebige Heartbeat-Ausfälle, beliebig langes Stehenbleiben). Nur für die Frage „Kommt der Rover bei normalem Betrieb sicher an?“ kennt das Modell einen Normalbetrieb-Modus (`heartbeats_timely` und `progress_assumed`), in dem Heartbeats rechtzeitig kommen und der Rover auf dem Rückweg nicht endlos auf der Stelle stehen bleibt.

## Wie beide Modelle zusammenpassen (und wo die Grenzen liegen)

Zustände, Bedingungen und Ausgaben unserer beiden Steuerungen sind im UPPAAL-Modell und in den itemis-CREATE-Statecharts **eins zu eins identisch**:

| Element | Verifikationsmodell (UPPAAL) | Ausführungsmodell (itemis CREATE / Python) |
|---|---|---|
| Missionssteuerung | Automat `MissionController` | Statechart [`mission_controller.ysc`](../models/itemis/mission_controller.ysc) |
| Sicherheitssteuerung | Automat `SafetyController` | Statechart [`safety_controller.ysc`](../models/itemis/safety_controller.ysc) |
| Takt „Entscheiden“ | Synchronisationssignal `step` | Eingangsereignis `step` |
| Takt „1 Sekunde vorbei“ | Synchronisationssignal `tick` | Eingangsereignis `tick` (nur Sicherheitssteuerung) |
| Arbitrierung | Funktion `arbitrate()` (in `ClockAndHeartbeat`) | Handgeschriebene Funktion in [`simulation/controllers.py`](../simulation/controllers.py) |
| Umgebung & Störungen | `ClockAndHeartbeat` und `RoverPhysics` | Handgeschriebene Simulation in [`simulation/runtime.py`](../simulation/runtime.py) |

**Was vereinfacht (abstrahiert) wird:**
- **Keine 2D/3D-Physik:** Koordinaten, Lenkwinkel, Geschwindigkeit und Bremskurven sind auf ganzzahlige Änderungen von Akku und Abstand pro Sekunde reduziert.
- **Zeitmodell:** UPPAAL zählt die 1-Sekunden-Taktung mit echten Uhren (`step_clock`, `heartbeat_clock`). Die Statecharts selbst haben keine Uhr – eine Sekunde entspricht dort einfach der Aufruffolge `step` gefolgt von `tick`.
- **Begrenzte Zahlenbereiche:** Damit UPPAAL alle Zustände vollständig durchsuchen kann, sind die Variablen nach oben begrenzt (Akku `0..100`, Abstand `0..5`, Watchdog `0..3`).

**Grenzen der Aussagekraft:**
- **Annahmen gelten als Voraussetzung:** Alle Beweise aus UPPAAL gelten für ein echtes oder simuliertes Fahrzeug nur dann, wenn seine Physik die Umgebungsannahmen aus Kapitel 1 tatsächlich einhält.
- **UPPAAL prüft strenger als die Simulation:** Weil `RoverPhysics` jede ungünstige Kombination aus Ausrollen und Rundung durchprobiert, sind die Sicherheitsbeweise strenger als einzelne Simulationsläufe.
- **Zwei getrennte Modelle:** Ein Beweis am UPPAAL-Modell garantiert allein noch nicht, dass der aus itemis CREATE erzeugte Python-Code fehlerfrei ist. Diese Lücke schließen wir in [Kapitel 4](04_codegenerierung.md) und [Kapitel 5](05_simulation_und_validierung.md) mit automatischen Vergleichstests und Simulationen.
