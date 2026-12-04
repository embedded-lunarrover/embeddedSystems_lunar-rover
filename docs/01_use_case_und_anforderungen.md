# 1. Use Case und Anforderungen

## Worum es geht: Mondrover mit überwachter freier Fahrt

### Problem und Nutzen

Ein Mondrover erkundet das Gebiet rund um seine Landebasis und wird dabei von einem Menschen frei gesteuert (Gas, Bremse und Lenkung). Ohne automatische Schutzfunktion gibt es zwei große Risiken:

1. **Akku leer oder zu weit weg:** Der Fahrer fährt zu weit von der Basis weg, verlässt das erlaubte Gebiet oder verbraucht so viel Energie, dass der Rover nicht mehr zurückkommt.
2. **Unbemerkter Sensorausfall:** Das Sensorsystem fällt aus und der Rover fährt blind ohne verlässliche Messwerte weiter.

Unsere eingebettete Steuerung löst genau diese beiden Probleme – sie läuft jede Sekunde im Hintergrund mit und greift automatisch ein, sobald es kritisch wird:

- **Energie- und Gebietsüberwachung:** Einmal pro Sekunde vergleicht die Steuerung Akkustand und Abstand zur Basis. Wird es für den Rückweg knapp oder ist der Gebietsrand erreicht, entzieht sie dem Fahrer die Kontrolle und fährt den Rover automatisch zur Basis zurück.
- **Sicherheitsüberwachung (Heartbeat):** Solange die Sensoren funktionieren, schicken sie jede Sekunde ein kurzes Lebenszeichen (*Heartbeat*, also ein „Ich lebe noch“-Signal). Ein einzelner Aussetzer wird verkraftet – bleibt das Signal aber **3 Sekunden lang** aus, stoppt die Steuerung den Rover dauerhaft.

![Vergleich: Risiken ohne Steuerung vs. Nutzen mit Steuerung](images/problem_und_nutzen.jpg)

### Wer und was beteiligt ist

- **Fahrer:** Steuert den Rover während der Erkundung frei. Er darf beliebige Eingaben machen – auch unvernünftige, die Akku oder Gebiet gefährden würden.
- **Basis:** Die Landefähre mit der Basiszone als Start- und Zielpunkt (passiv, ohne Ladefunktion).
- **Umgebung:** Fahrzeugphysik, Antrieb, Akku, Sensoren für Akku und Abstand sowie die Heartbeat-Quelle (inklusive möglicher Ausfälle).
- **Steuerung (unser System):** Besteht aus zwei unabhängigen Teilen – der **Missionssteuerung** (Start, Erkundung, automatische Rückfahrt, Missionsende) und der **Sicherheitssteuerung** (Heartbeat-Überwachung und Fahrfreigabe).

### Wie die Steuerung misst und rechnet (Grundidee)

Die Steuerung prüft **einmal pro Sekunde** (ab Sekunde `0`) nur zwei ganze Zahlen:

- **Abstand zur Basis** (`0` bis `4` *Wegeinheiten*): `0` heißt „steht an der Basis“, `1` bis `4` sind Schritte von der Basis weg. Weiter als `4` darf der Rover nicht fahren.
- **Akkustand** (`0` bis `100` *Energieeinheiten*): Jeder Schritt Fahrt kostet `1` Energieeinheit; im Stand verbraucht der Rover nichts.

**Warum kehrt der Rover bei `Akku ≤ Abstand + 2` um?**
Bei der Ankunft an der Basis soll immer mindestens **1 Energieeinheit Reserve** übrig bleiben. Fährt der Fahrer noch `1` Schritt weiter weg, wird es gleich doppelt enger: `1` Einheit wird verbraucht **und** der Rückweg wird `1` Schritt länger – man verliert also **`2` Einheiten Spielraum** auf einmal.

Deshalb gilt eine einfache Regel: Solange mehr als `Abstand + 2` im Akku ist, darf der Fahrer frei fahren. Sobald **`Akku ≤ Abstand + 2`** (oder **Abstand `4`**) erreicht ist, startet automatisch die Rückfahrt. An der Basis (Abstand `0`) beginnt eine Mission daher erst ab **Akku `3`**.

Am kleinsten Beispiel (Startakku `3`) sieht man direkt, wie knapp das aufgeht:

| Moment | Abstand | Akku | Was passiert? |
|---|---|---|---|
| Start an der Basis | `0` | `3` | `3 > 0 + 2` → Mission darf starten |
| 1 Schritt weggefahren\* | `1` | `2` | `2 ≤ 1 + 2` → **Rückfahrt startet sofort** |
| Zurück an der Basis | `0` | `1` | `1` Schritt zurück kostet `1` Akku → Ankunft mit genau **`1` Reserve** |

Mit Startakku `2` käme der Rover nach einem Schritt hin und zurück nur noch mit Akku `0` an – die Reserve wäre weg. Genau das verhindert die `+ 2`-Regel. *(\*Kurzes Bremsen und Wenden nach der letzten Sekunde freier Fahrt zählt dabei mit in diesen einen Schritt hinein.)*

### Typischer Ablauf an einem Beispiel (Startakku 6)

1. **Start (Sekunde 0):** Der Rover steht an der Basis (Abstand `0`) mit **6 Energieeinheiten**. Da mehr als `2` Einheiten vorhanden sind, startet die Mission. Der Antrieb bleibt aber gesperrt, bis der erste Heartbeat ankommt.
2. **Freie Erkundung:** In Sekunde `1` trifft der erste Heartbeat ein und gibt den Antrieb frei. Der Fahrer fährt `2` Schritte weg → jetzt steht der Rover bei **Abstand `2`** und **Akku `4`**.
3. **Automatische Rückfahrt:** Weil `Akku (4) = Abstand (2) + 2`, übernimmt die Steuerung selbstständig: Der Rover bremst, wendet und fährt geradeaus zurück. Fahrereingaben werden ab jetzt ignoriert.
4. **Ankunft:** An der Basis (Abstand `0`) hält der Rover an und meldet **„Mission erfüllt“** – mit **2 Energieeinheiten** Restladung (Reserve `≥ 1` eingehalten). Bei einem Heartbeat-Ausfall wird der Rover stattdessen dauerhaft gestoppt und **„Fehler erkannt“** gemeldet.

![Typischer Ablauf anhand des Beispiels mit Startakku 6](images/beispiel_ablauf.jpg)

## Systemgrenze: Was gehört dazu – und was nicht?

| Bereich | Bestandteile und Verantwortung |
|---|---|
| **Steuerung** *(was wir entwickeln)* | Entscheidung über Start, Erkundung, automatische Rückfahrt und Missionsende; sekündliche Prüfung von Akku, Abstand und Heartbeat; Notabschaltung bei 3 s Ausfall; endgültiger Befehl an den Antrieb unter Vorrang der Sicherheitssteuerung. |
| **Umgebung** *(wird simuliert)* | Fahrer und seine Eingaben; Fahrzeugphysik (Fahren, Bremsen, Wenden, Ausrollen); Antrieb, Akku und Energieverbrauch; Sensoren für Akku, Abstand und Heartbeat (inkl. Ausfällen); passive Basis. |
| **Bewusst nicht betrachtet** | Akku-Laden und Standverbrauch; automatischer Wiederanlauf nach einer Notabschaltung; manueller Missionsabbruch; detaillierte Physik (Gelände, Steigungen, Haftung) und Hindernisumfahrung; weitere Subsysteme (Funk zur Erde, Temperatur, Probenahme); andere Fehlerarten (z. B. falsche Sensorwerte, Antriebsausfall); Ausführung auf realer Roboterhardware. |

## Anforderungen an die Steuerung

Alle zwölf Anforderungen werden in **jeder einzelnen Sekunde** eines Laufs geprüft – schon ein einziger Verstoß zählt als nicht erfüllt. Ein neuer Antriebsbefehl gilt ab der jeweiligen Sekunde sofort.

| ID | Kategorie | Anforderung | Woran wir prüfen, ob sie erfüllt ist (Akzeptanzkriterium) |
|---|---|---|---|
| **R1** | Funktionalität | Mission startet nur bei Startakku `≥ 3`. | Ab Akku `3` beim Einschalten ist die Mission ab Sekunde `0` in der Erkundung. Bei `≤ 2` startet sie im gesamten Lauf nicht; der Rover bleibt unabhängig von Fahrereingaben an der Basis stehen. |
| **R2** | Funktionalität | Automatische Rückfahrt ab `Akku ≤ Abstand + 2` oder `Abstand ≥ 4`; danach wirken Fahrereingaben nicht mehr. | Der Wechsel in die Rückfahrt passiert genau in der ersten Sekunde, in der mindestens eine der beiden Bedingungen zutrifft (bei beiden zugleich genau einmal). Ab dann fordert die Missionssteuerung in jeder Sekunde die Rückfahrt an – der endgültige Befehl hängt weiter von der Fahrfreigabe ab. |
| **R3** | Funktionalität | Bei Ankunft an der Basis (Abstand `0`) hält der Rover an und fährt nicht wieder los. | Misst die Steuerung während der Rückfahrt Abstand `0`, meldet sie „Mission erfüllt“ und fordert den Halt an *(startet die Rückfahrt selbst noch bei Abstand `0`, greift der Halt im nächsten Sekundentakt)*. Danach bleibt der Rover bis Laufende stehen. |
| **R4** | Sicherheit | Sicherheitssteuerung hat immer Vorrang: Ohne Freigabe gilt stets `STOP`. | Beim Einschalten und in jeder Sekunde gilt: Keine Freigabe → `STOP` an den Antrieb (egal, was Mission oder Fahrer wollen). Mit Freigabe → genau der Wunsch der Missionssteuerung. |
| **R5** | Sicherheit | Vor dem ersten Heartbeat darf der Rover nicht losfahren. | Beim Einschalten fehlt die Freigabe; vor dem ersten angenommenen Heartbeat geht nur `STOP` an den Antrieb und der Rover bewegt sich nicht. Ab dem ersten Heartbeat besteht die Freigabe bis zu einer eventuellen Notabschaltung. |
| **R6** | Sicherheit | Nach einer Notabschaltung bleibt der Antrieb dauerhaft gesperrt. | Ab der Sekunde der Notabschaltung geht bis Laufende nur noch `STOP` an den Antrieb – auch wenn wieder Heartbeats ankommen oder der Fahrer steuert. Nach dem kurzen Ausrollen fährt der Rover nicht wieder an. |
| **R7** | Sicherheit | Der Rover verlässt das erlaubte Gebiet nicht. | In jeder Sekunde des Laufs ist der gemessene Abstand zur Basis höchstens `4` Wegeinheiten. |
| **R8** | Zeitverhalten, Sicherheit | Bleibt der Heartbeat genau `3` Sekunden aus, greift sofort die Notabschaltung. | Genau `3` Sekunden nach dem letzten gültigen Heartbeat (bzw. nach dem Einschalten) löst die Notabschaltung aus – nicht früher und nicht später. Ab dieser Sekunde geht `STOP` an den Antrieb. |
| **R9** | Zeitverhalten | Ein einzelner fehlender Heartbeat wird toleriert. | Ein Heartbeat nach `1` oder `2` Sekunden wird angenommen und startet die 3-s-Frist neu; ein Heartbeat nach genau `3` Sekunden kommt zu spät. Kommt der erste Heartbeat bis Sekunde `2` und jeder weitere nach höchstens `2` Sekunden, gibt es nie eine Notabschaltung. |
| **R10** | Fortschritt | Bei rechtzeitigen Heartbeats erreicht der Rover nach Beginn der Rückfahrt die Basis. | Kommen die Heartbeats rechtzeitig und bleibt der Rover auf dem Rückweg nicht dauerhaft stecken, meldet er nach endlich vielen Sekunden „Mission erfüllt“. |
| **R11** | Funktionalität, Sicherheit | Der Fahrer steuert genau dann frei, wenn Erkundung aktiv ist **und** die Freigabe besteht. | In jeder Sekunde geht der Befehl zur freien Fahrt genau dann an den Antrieb, wenn die Missionssteuerung in der Erkundung ist und die Sicherheitssteuerung freigegeben hat – sonst nie. |
| **R12** | Sicherheit | Nach dem Start reicht der Akku immer für den Rückweg plus `1` Reserve. | Sobald die Mission gestartet ist, ist der Akku unterwegs mindestens so groß wie der aktuelle Abstand und bei Stillstand in der Basiszone (Abstand `0`) mindestens `1` Energieeinheit. |

## Wichtige Stör- und Grenzfälle

Neben der normalen Fahrt muss die Steuerung fünf kritische Situationen sauber meistern:

1. **Anhaltender Heartbeat-Ausfall:** Der Heartbeat fällt unterwegs oder direkt nach dem Einschalten für mindestens `3` Sekunden aus. → Genau nach `3` Sekunden greift die Notabschaltung (`STOP`); selbst spätere Heartbeats schalten den Antrieb nicht wieder frei.
2. **Heartbeat rund um die 3-Sekunden-Grenze:**
   - **Nach `2` Sekunden (1 s davor):** Einzelner Aussetzer erlaubt → Signal angenommen, Frist startet neu.
   - **Nach genau `3` Sekunden (an der Grenze):** Sicherheit geht vor → Notabschaltung greift, das späte Signal wird ignoriert.
   - **Nach `4` Sekunden (1 s danach):** Rover steht bereits dauerhaft → keine Wirkung.
3. **Fahrer steuert gegen Energie- oder Gebietsgrenze:** Der Fahrer fährt durchgehend weg, bis `Akku ≤ Abstand + 2`, `Abstand = 4` oder beides zugleich eintritt. → Genau in dieser Sekunde übernimmt die Steuerung (bei beiden Gründen zugleich genau einmal) und bringt den Rover mit mindestens `1` Reserve sicher zurück.
4. **Knapper Startakku (`2` vs. `3`):** Mit `2` startet die Mission gar nicht (trotz Freigabe und Fahrereingaben). Mit `3` startet sie, lässt genau einen Schritt zu und holt den Rover sofort mit `1` Reserve zurück.
5. **Missionswechsel und Timeout in derselben Sekunde:** Laufen die `3` Sekunden genau dann ab, wenn die Rückfahrt startet oder der Rover an der Basis ankommt, gewinnt immer `STOP` (bei gleichzeitiger Ankunft werden „Mission erfüllt“ und die Notabschaltung beide sauber erfasst).

## Umgebungsannahmen

Die Anforderungen oben gelten für unsere **Steuerung**. Damit Gebietsgrenze, Akkureserve und Rückkehr wirklich eingehalten werden können, muss sich die **Umgebung** (Physik, Sensoren, Antrieb, Heartbeat-Quelle) an die folgenden Spielregeln halten.

### Feste Zahlenwerte des Systems

| Größe | Wert | Bedeutung |
|---|---|---|
| Wegeinheit | `1` Schritt (ganze Zahl) | So groß gewählt, dass 1 Sekunde Fahrt samt Bremsen und Wenden hineinpasst (die genaue Länge in Metern hängt vom Fahrzeug ab). |
| Gebietsgrenze | `4` Wegeinheiten | Maximal erlaubter Abstand zur Basis. |
| Maximale Akkukapazität | `100` Energieeinheiten | Volle Ladung; Startwert pro Lauf zwischen `0` und `100`. |
| Energiereserve bei Ankunft | `1` Energieeinheit | Mindestrestladung bei Ankunft an der Basis. |
| Energieverbrauch | `1` Energieeinheit / Wegeinheit | Gilt für gefahrene Strecke; im Stand kein Verbrauch. |
| Heartbeat-Takt | `1` Sekunde | Normalerweise sendet das Sensorsystem ab Sekunde `1` ein Signal pro Sekunde. |
| Heartbeat-Timeout | `3` Sekunden | Ein Aussetzer (`2` s Abstand) ist erlaubt; ab `3` s ohne Signal folgt Notstopp. |

### Annahmen über Fahrzeug, Sensoren und Umgebung

- **Energieverbrauch:** `1` Energieeinheit pro gefahrener Wegeinheit (waagerecht gemessen), im Stand `0`. Mit leerem Akku fährt der Rover nicht; der Akku wird nicht geladen.
- **Sensorik und sicheres Runden:** Die Sensoren liefern jede Sekunde ohne Verzögerung ganze Zahlen für Akku und Abstand (auch wenn Heartbeats ausfallen). Um sich nie zu verschätzen, wird immer **auf die sichere Seite gerundet**: der echte Akkuwert **abgerundet** (z. B. `3,8` → `3`) und der Abstand **aufgerundet** (z. B. `1,2` → `2`). Abstand `0` heißt daher eindeutig „steht still in der Basiszone“ – solange der Rover dort noch ausrollt, melden die Sensoren sicherheitshalber `1`.
- **Höchstgeschwindigkeit und Ausrollen (Brems-/Wendeweg):** In einer Sekunde fährt der Rover höchstens `1` Wegeinheit. Wechselt die Steuerung nach freier Fahrt auf Halten oder Rückfahrt, bremst oder wendet der Rover noch kurz aus. Die Annahme garantiert: Die letzte Sekunde freier Fahrt **zusammen mit** diesem Ausrollen, Bremsen und Wenden ergibt höchstens `1` Wegeinheit Wegstrecke (und höchstens `1` Energieeinheit Verbrauch) – egal, was der Fahrer drückt.
- **Bremsverhalten bei `STOP`:** Der Motor schaltet sofort ab und der Rover bremst voll bis zum Stillstand; war er schon auf dem Rückweg, rollt er geradeaus Richtung Basis aus.
- **Automatische Rückfahrt:** Der Rover richtet sich zur Basis aus, fährt geradeaus zurück und hält in der Basiszone an. Der gesamte Rückweg bis zum Stillstand ist nicht länger als der zu Beginn gemessene Abstand; feste Hindernisse auf dem Rückweg werden nicht betrachtet.
- **Ausgangslage & Takt:** Beim Einschalten (Sekunde `0`) steht der Rover unbewegt in der Basiszone (Abstand `0`). Die Steuerung rechnet einmal pro Sekunde ohne eigenen Zeitverbrauch und bleibt auch nach Missionsende oder Notabschaltung im Takt. Steuerung und Antrieb fallen nicht aus.
- **Fortschritt auf dem Rückweg (nur für R10):** Bremsen und Wenden dauern nicht ewig, und solange der Befehl zur Rückfahrt anliegt, verringert sich der Abstand nach endlich vielen Sekunden weiter (der Rover bleibt nicht endlos auf der Stelle stecken).
- **Fahrer, Heartbeat und Basis:** Über den Fahrer gibt es keine Annahmen – er darf jederzeit beliebige Eingaben machen (sie wirken nur bei freigegebener freier Fahrt). Die Heartbeat-Quelle sendet im Normalbetrieb ab Sekunde `1` genau ein Signal pro Sekunde (in Sekunde `0` noch keins); verfälschte Werte oder andere Fehlerarten werden nicht angenommen. Die Basis ist rein passiv.
