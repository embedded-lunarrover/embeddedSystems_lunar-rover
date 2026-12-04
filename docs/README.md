# Dokumentation: Mondrover-Steuerung

In diesem Projekt entwickeln wir die Steuerungssoftware für einen Mondrover. Ein Mensch steuert den Rover frei rund um seine Mondbasis – unsere Software läuft dabei jede Sekunde im Hintergrund mit und greift ein, sobald es kritisch wird:

1. **Sicher zurück zur Basis:** Jede Sekunde prüft die Steuerung Akkustand und Abstand zur Basis. Wird der Akku für den Rückweg knapp oder erreicht der Rover den Rand des erlaubten Gebiets, entzieht sie dem Fahrer die Kontrolle und fährt den Rover automatisch zur Basis zurück – so bleibt bei der Ankunft immer noch eine kleine Akkureserve übrig.
2. **Notstopp bei Sensorausfall:** Solange das Sensorsystem funktioniert, schickt es jede Sekunde ein kurzes „Ich lebe noch“-Signal (Heartbeat). Ohne das erste Signal fährt der Rover gar nicht erst los. Ein einzelner Aussetzer wird verkraftet – bleibt das Signal aber 3 Sekunden lang aus, stoppt die Steuerung den Rover für den Rest der Fahrt. Dieser Notstopp hat immer Vorrang vor allem anderen.

![Überblick über die beiden Hauptaufgaben der Mondrover-Steuerung](images/rover_ueberblick.jpg)

> **Schnelleinstieg für Teammitglieder (~30 Minuten):**
> - **Für den schnellen Überblick reichen die Text- und Beispielteile:** In Kapitel 1 bis zur *Systemgrenze*, in Kapitel 2 die Architektur & Statecharts, in Kapitel 3 die Ergebnistabelle (`E1–E8`) + die zwei Bug-Beispiele, ganz Kapitel 4 und in Kapitel 5 die `S1`-Tabelle, der `3 s`-Grenzfall und der Praxistest (`3 → 4 s`).
> - **Nur zum Nachschlagen / für die Abgabe:** Die langen Tabellen (`R1–R12`, `S1–S13`, Zuordnungstabelle) und die UPPAAL-Formeln ganz am Ende von Kapitel 3 kannst du beim ersten Lesen ruhig überspringen.
> - **Direkt ausprobieren:** Mit `make simulate` im Projektordner lässt sich der Rover sofort lokal starten (alle 13 Szenarien laufen in wenigen Millisekunden durch und schreiben die Abläufe nach [`results/simulation.log`](../results/simulation.log)).

## Wie das Projekt aufgebaut ist (Modellgetriebene Entwicklung)

Statt den Programmcode direkt von Hand zu schreiben und auf gut Glück zu testen, gehen wir Schritt für Schritt nach der **modellgetriebenen Entwicklung** vor: Erst legen wir fest, was der Rover tun soll, dann zeichnen wir das Verhalten als Zustandsmodelle, prüfen diese mathematisch auf Fehler, lassen den Python-Code automatisch daraus erzeugen und testen ihn am Ende in einer Simulation.

Die Dokumentation folgt genau diesen fünf Schritten – am besten liest man die Kapitel der Reihe nach:

1. **[1. Use Case und Anforderungen](01_use_case_und_anforderungen.md)** – Worum geht es, was soll die Steuerung genau leisten und welche Annahmen gelten für die Umgebung?
2. **[2. Architektur und Verhaltensmodelle](02_architektur_und_modelle.md)** – Wie ist die Steuerung aufgebaut, welche Daten fließen hin und her und wie funktionieren die Zustandsautomaten?
3. **[3. Formale Verifikation](03_verifikation.md)** – Wie beweist das Werkzeug UPPAAL am Modell, dass der Rover keine verbotenen Zustände erreicht?
4. **[4. Codegenerierung](04_codegenerierung.md)** – Wie entsteht aus den Modellen automatisch der lauffähige Python-Code?
5. **[5. Simulation und Validierung](05_simulation_und_validierung.md)** – Wie verhält sich der erzeugte Code in konkreten Testszenarien und was passiert bei einer kleinen Änderung am Modell?
