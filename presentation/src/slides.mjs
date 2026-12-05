/**
 * Lunar Rover: Slide Data (25 Slides · 20 Minutes · 6 Presenters)
 *
 * Strict presentation discipline:
 * - Spoken-first: scannable headlines & visual anchors (~30–40 words per slide).
 * - Zero raw code, zero variable names, zero file paths, zero cryptic scenario IDs.
 * - Zero em-dashes or double-dash separators in visible copy.
 */

export const TEAM_LINE = 'Alestair · Erik · Ben · Yevhen · Laura · Maksym'

export const SLIDES = [
    // 01: Title
    {
        id: 1,
        theme: 'dark',
        chrome: 'none',
        layout: 'title',
        academicLine: 'Embedded Systems · HWR Berlin · WS 2026/27',
        titleMain: 'Lunar ',
        titleAccent: 'Rover',
        subtitle: 'Mondrover-Mission: modelliert, verifiziert und simuliert',
        byline: TEAM_LINE,
    },

    // 02: Agenda (Right after Title)
    {
        id: 2,
        theme: 'light',
        layout: 'agenda',
        title: 'Agenda',
        subtitle: '6 Abschnitte · 20 Minuten',
        items: [
            { num: '01', title: 'Mission & Idee', desc: 'Use Case, Motivation & MDE-Ansatz' },
            { num: '02', title: 'Regeln & Ablauf', desc: 'Anforderungen, Annahmen & Beispiel' },
            { num: '03', title: 'Modelle', desc: 'Architektur, Statecharts, UPPAAL' },
            { num: '04', title: 'Verifikation', desc: 'Beweise & 2 Gegenbeispiele' },
            { num: '05', title: 'Code & Simulation', desc: 'Generierung, Läufe, Abdeckung' },
            { num: '06', title: 'Änderung & Fazit', desc: 'Timeout 3→4 s, Stand & Demo' },
        ],
        overview: [
            { duration: 'ca. 18 Min.', label: 'Vortrag (6 Abschnitte)', weight: 18, tone: 'primary' },
            { duration: 'ca. 2 Min.', label: 'Live-Demo & Fragen', weight: 2, tone: 'accent' },
        ],
    },

    // 03: Use Case Overview (Dark)
    {
        id: 3,
        theme: 'dark',
        layout: 'usecase-intro',
        title: 'Unser Use Case: Der Lunar Rover',
        subtitle: 'Ein Mondrover erkundet die Umgebung rund um seine Landebasis: ferngesteuert, aber durch eigene Sicherheitsregeln abgesichert.',
        cards: [
            {
                num: '01',
                tag: 'RADIUS 0–4',
                title: 'Erkundung',
                text: 'Der Rover fährt frei im erlaubten Radius rund um die Basis (Abstand 0 bis 4).',
            },
            {
                num: '02',
                tag: 'AKKU & GRENZE',
                title: 'Sichere Rückkehr',
                text: 'Wird der Akku knapp oder der Gebietsrand erreicht, kehrt der Rover automatisch zur Basis zurück.',
            },
            {
                num: '03',
                tag: '3-S-HEARTBEAT',
                title: 'Not-Halt bei Ausfall',
                text: 'Bleibt das sekündliche Sensor-Signal (Heartbeat) 3 Sekunden aus, stoppt der Rover sofort und dauerhaft.',
            },
        ],
    },

    // 04: Context & Stakes (White)
    {
        id: 4,
        theme: 'light',
        layout: 'hook',
        title: 'Ein Mondrover ist kein Spielzeug',
        subtitle: 'Keine Werkstatt, keine zweite Chance. Jede Sicherheitsregel muss vor dem Start bewiesen sein.',
        pillars: [
            {
                num: '01',
                title: 'Keine Reparatur',
                text: 'Bleibt der Rover mit leerem Akku liegen, ist die Mission verloren.',
            },
            {
                num: '02',
                title: 'Kein Reset-Knopf',
                text: 'Fällt die Sensorik aus, darf der Rover nicht blind weiterfahren.',
            },
            {
                num: '03',
                title: 'Jeder Grenzfall zählt',
                text: 'Normales Ausprobieren findet selten alle kritischen Kombinationen.',
            },
        ],
    },

    // 05: Model-Driven Engineering Workflow (Clean Full-Width White)
    {
        id: 5,
        theme: 'light',
        layout: 'mde-clean',
        title: 'Modellgetriebene Entwicklung: Erst prüfen, dann erzeugen',
        subtitle: 'Unser durchgängiger Entwicklungsweg in fünf abgeschlossenen Schritten.',
        chain: [
            { num: '01', label: 'Anforderungen', desc: 'Use Case, Grenzen & Anforderungen klar festlegen.' },
            { num: '02', label: 'Modelle', desc: 'Verhalten als Statecharts & Timed Automata abbilden.' },
            { num: '03', label: 'Verifikation', desc: '8 Beweise und 2 Gegenbeispiele mathematisch prüfen.' },
            { num: '04', label: 'Code', desc: 'Steuerung automatisch aus dem Modell erzeugen.' },
            { num: '05', label: 'Simulation', desc: '13 Szenarien & Timeout-Änderung im Regelkreis testen.' },
        ],
    },

    // 06: Twelve Testable Requirements (R1–R12)
    {
        id: 6,
        theme: 'light',
        layout: 'requirements',
        title: 'Zwölf prüfbare Anforderungen (R1–R12)',
        subtitle: 'Klar messbare Kriterien, geprüft in jeder Sekunde.',
        groups: [
            {
                tone: 'func',
                name: 'Funktionalität',
                ids: 'R1–R3 · R11',
                rows: [
                    { num: 'R1', text: 'Start erst ab <strong>Akku 3</strong>.' },
                    { num: 'R2', text: 'Automatische Rückfahrt exakt ab <strong>Akku ≤ Abstand + 2</strong> oder <strong>Abstand ≥ 4</strong>.' },
                    { num: 'R3', text: 'Nach Rückkehr an der Basis (Abstand 0): <strong>Mission beenden</strong> und dauerhaft stoppen.' },
                    { num: 'R11', text: 'Fahrer steuert nur <strong>vor der Rückkehr</strong> und solange kein Sicherheits-Stopp aktiv ist.' },
                ],
            },
            {
                tone: 'safety',
                name: 'Sicherheit',
                ids: 'R4–R7 · R12',
                rows: [
                    { num: 'R4', text: '<strong>Sicherheits-Vorrang:</strong> Ein Sicherheits-Stopp überschreibt immer jeden Fahrwunsch.' },
                    { num: 'R5', text: 'Keine Fahrt vor dem <strong>1. Heartbeat</strong>.' },
                    { num: 'R6', text: 'Nach Not-Halt <strong>kein Neustart</strong>.' },
                    { num: 'R7', text: 'Gebiet nie verlassen (<strong>Abstand ≤ 4</strong>).' },
                    { num: 'R12', text: 'Akku reicht immer für Rückweg + <strong>1 Reserve</strong>.' },
                ],
            },
            {
                tone: 'timing',
                name: 'Zeitverhalten',
                ids: 'R8–R9',
                rows: [
                    { num: 'R8', text: 'Exakt nach <strong>3 s ohne Signal</strong> sofort Not-Halt.' },
                    { num: 'R9', text: '<strong>2 s Pause</strong> toleriert · genau bei <strong>3 s</strong> gewinnt Timeout.' },
                ],
            },
            {
                tone: 'progress',
                name: 'Fortschritt',
                ids: 'R10',
                rows: [
                    { num: 'R10', text: 'Mit Signalen und Fortschritt erreicht die Rückfahrt <strong>sicher die Basis</strong>.' },
                ],
            },
        ],
    },

    // 07: System Boundary & Environment Assumptions (White)
    {
        id: 7,
        theme: 'light',
        layout: 'boundary',
        title: 'Systemgrenze und Annahmen',
        subtitle: 'Annahmen gelten für die Umgebung. Anforderungen gelten für unsere Steuerung.',
        leftTitle: 'Systemgrenze',
        scopeGroups: [
            {
                dot: 'in',
                title: 'Unsere Steuerung',
                items: ['Missions- & Sicherheitssteuerung', 'Not-Aus-Vorrang vor dem Antrieb'],
            },
            {
                dot: 'env',
                title: 'Simulierte Umgebung',
                items: ['Fahrer, Antrieb, Akku, Sensoren & Signalausfälle'],
            },
            {
                dot: 'out',
                title: 'Bewusst ausgeklammert',
                items: ['Laden, Neustart nach Not-Halt, Hindernisse & echte Hardware'],
                muted: true,
            },
        ],
        rightTitle: 'Umgebungsannahmen',
        assumptions: [
            { key: 'Wertebereiche', val: 'Akku <strong>0–100 Einheiten</strong> · erlaubter Abstand <strong>0–4 Einheiten</strong>.' },
            { key: 'Takt & Verbrauch', val: 'Fester <strong>1-s-Takt</strong> · <strong>1 Energie pro Schritt</strong>, 0 Energie im Stillstand.' },
            { key: 'Sicheres Runden', val: 'Akku <strong>abgerundet</strong>, Abstand <strong>aufgerundet</strong>.' },
            { key: 'Bremsen & Wenden', val: 'Letzter Schritt inkl. Ausrollen höchstens <strong>1 Einheit</strong>.' },
            { key: 'Rückweg', val: 'Geradeaus zurück; bleibt nicht endlos stecken.' },
        ],
    },

    // 08: The "+2 Rule" (Dark — Non-Duplicated Two-Half Visual)
    {
        id: 8,
        theme: 'dark',
        layout: 'usecase-plus2',
        title: 'Die „+2“-Regel: Sicher zurück mit Reserve',
        subtitle: 'Ein Schritt weg kostet 1 Akku und verlängert den Rückweg um 1 Schritt. So bleibt immer mindestens 1 Reserve.',
    },

    // 09: Typical Mission Walkthrough (Battery 6, Dark)
    {
        id: 9,
        theme: 'dark',
        layout: 'mission-story',
        title: 'Typischer Ablauf: Start mit Akku 6',
        subtitle: 'Freie Fahrt, rechtzeitige Übernahme und sichere Ankunft mit Reserve.',
    },

    // 10: Edge Cases 1 & 2 — Heartbeat & 3-Second Boundary (Dark)
    {
        id: 10,
        theme: 'dark',
        layout: 'heartbeat',
        title: 'Stör- & Grenzfälle (1/2): Heartbeat & 3-s-Grenze',
        subtitle: 'Fall 1: Anhaltender Signalausfall (ab Start oder unterwegs) · Fall 2: Signal direkt an der 3-Sekunden-Grenze.',
    },

    // 11: Edge Cases 3, 4 & 5 — Limits, Tight Start Battery & Simultaneity (Dark 3-Card Layout)
    {
        id: 11,
        theme: 'dark',
        layout: 'usecase-intro',
        title: 'Stör- & Grenzfälle (2/2): Grenzen, Startakku & Gleichzeitigkeit',
        subtitle: 'Fälle 3 bis 5 sichern Gebiet, Energie und den Vorrang der Sicherheit bei gleichzeitigen Ereignissen ab.',
        cards: [
            {
                num: 'FALL 03',
                tag: 'FAHRER GEGEN GRENZEN',
                title: 'Energie, Gebiet oder beides zugleich',
                text: 'Lenkt der Fahrer weiter weg bis zur Akkugrenze (Akku ≤ Abstand + 2), bis zum Rand (Abstand 4) oder zu beidem in derselben Sekunde, übernimmt die Rückfahrt sofort und kehrt mit mindestens 1 Reserve zurück.',
            },
            {
                num: 'FALL 04',
                tag: 'KNAPPER STARTAKKU',
                title: 'Grenze zwischen Akku 2 und 3',
                text: 'Bei Startakku 2 startet die Mission trotz Signal und Fahrereingabe nie. Startakku 3 ist das Minimum: 1 Schritt weg, sofortige Rückfahrt und Ankunft mit exakt 1 Reserve.',
            },
            {
                num: 'FALL 05',
                tag: 'GLEICHZEITIGKEIT',
                title: 'Missionswechsel + Timeout zugleich',
                text: 'Treffen Rückkehr-Auslöser und 3-s-Timeout zusammen, gewinnt immer die Sicherheit (Stopp). Bei gleichzeitiger Ankunft an der Basis und Timeout werden beide sauber erfasst: dauerhafter Stopp.',
            },
        ],
    },

    // 12: Architecture & 1-Second Cycle (White)
    {
        id: 12,
        theme: 'light',
        layout: 'architecture',
        title: 'Zwei getrennte Controller & Not-Aus-Vorrang',
        subtitle: 'Mission und Sicherheit reden nicht miteinander. Direkt vor dem Antrieb entscheidet die Vorrang-Regel.',
        cycle: [
            { num: '1.', title: 'Messen', desc: 'Akku, Abstand & Heartbeat lesen.' },
            { num: '2.', title: 'Entscheiden', desc: 'Beide Controller schalten getrennt.' },
            { num: '3.', title: 'Vorrang prüfen', desc: 'Ohne Freigabe immer Stopp.' },
            { num: '4.', title: 'Ausführen', desc: '1 Sekunde fahren & Zeit zählen.' },
        ],
    },

    // 13: Behavioral Models (Dark)
    {
        id: 13,
        theme: 'dark',
        layout: 'statecharts',
        title: 'Verhalten als ausführbare Statecharts',
        subtitle: 'Zwei flache, parallele Automaten in itemis CREATE als direkte Vorlage für den Code.',
        leftNote: '<strong>Ablauf:</strong> Höchstens ein Zustandswechsel pro Sekunde · unpassende Signale verfallen.',
        rightNote: '<strong>Vorrang:</strong> Sicherheit schlägt Mission · nach Not-Halt kein automatischer Neustart.',
    },

    // 14: UPPAAL Verification Model (White + Band)
    {
        id: 14,
        theme: 'light',
        hasBand: true,
        layout: 'uppaal-overview',
        title: 'Prüfmodell in UPPAAL',
        subtitle: 'Timed Automata prüfen die Steuerung zusammen mit allen erlaubten Umgebungsabläufen.',
        notes: [
            {
                accent: true,
                title: 'Keine „Schummel-Grenzen“',
                text: 'Die Umgebung lässt Abstand <strong>5</strong> und Akku <strong>0</strong> zu. Fehler würden sofort auffallen.',
            },
            {
                title: '1:1 zu den Statecharts',
                text: 'Beide Steuerungen sind deckungsgleich; Physik ist auf ganze Schritte abstrahiert.',
            },
            {
                title: 'Klare Grenze',
                text: 'Beweise gelten für das Modell unter unseren Annahmen. Den Code sichern Tests ab.',
            },
        ],
        band: 'UPPAAL prüft <strong>jeden Startakku (0–100)</strong>, <strong>jedes Ausfallmuster</strong> und jede erlaubte Bewegung.',
    },

    // 15: Formal Verification Results (Split Dark / White)
    {
        id: 15,
        theme: 'split',
        layout: 'verification',
        stats: [
            {
                num: '8 / 8',
                label: 'Eigenschaften bewiesen',
                sub: 'Vollständig geprüft in UPPAAL 5.0, ohne Abbruch.',
                tone: 'sage',
            },
            {
                num: '10 / 10',
                label: 'Auslöser erreichbar',
                sub: 'Plausibilitätschecks zeigen: alle Grenzfälle treten real auf.',
                tone: 'copper',
            },
        ],
        title: 'Was UPPAAL mathematisch beweist',
        rows: [
            { id: 'E1', cat: 'Kein Stillstand', desc: 'System blockiert nie (Deadlock-Freiheit)', req: 'Alle' },
            { id: 'E2', cat: 'Not-Aus-Vorrang', desc: 'Ohne Freigabe immer Stopp · freie Fahrt nur erlaubt', req: 'R4–R6, R11' },
            { id: 'E3', cat: 'Missionsablauf', desc: 'Start ab Akku 3 · rechtzeitige Umkehr · Halt an Basis', req: 'R1–R3' },
            { id: 'E4–E5', cat: 'Gebiet & Reserve', desc: 'Nie über Rand 4 · immer Reserve ≥ 1 bei Ankunft', req: 'R7, R12' },
            { id: 'E6–E7', cat: '3-s-Zeitfrist', desc: 'Not-Halt exakt nach 3 s · kein Fehlalarm bei ≤ 2 s', req: 'R8–R9' },
            { id: 'E8', cat: 'Fortschritt', desc: 'Rückfahrt erreicht garantiert die Basis', req: 'R10' },
        ],
        note: 'Alle Prüfungen laufen am selben Gesamtmodell inklusive Umgebung und Störungen.',
    },

    // 16: Why Our Proofs Are Trustworthy (Dark)
    {
        id: 16,
        theme: 'dark',
        layout: 'proof-depth',
        title: 'Warum die Beweise wirklich tragen',
        subtitle: 'Zwei bewusste Absicherungen gegen Scheinerfolge.',
        cards: [
            {
                tag: 'ZEITFRIST · E6',
                title: 'Unabhängige Prüfuhr von außen',
                accent: 'copper',
                lead: 'Die Sicherheitssteuerung prüft sich nicht selbst. Die Umgebung misst die 3 Sekunden unabhängig mit.',
                bullets: [
                    '<strong>Nicht zu spät:</strong> Nach 3 s ohne Signal greift sofort Stopp.',
                    '<strong>Nicht zu früh:</strong> Ein einzelner Aussetzer löst nie Not-Halt aus.',
                ],
                footerTag: 'PLAUSIBILITÄT',
                footerText: 'Ein verspätetes Signal genau nach 3 Sekunden tritt im Modell real auf.',
            },
            {
                tag: 'FORTSCHRITT · E8',
                title: 'Gegenprobe beweist Notwendigkeit',
                accent: 'sage',
                lead: 'Die Rückkehr ist garantiert und nicht bloß irgendwie erreichbar.',
                bullets: [
                    '<strong>Mit Fortschrittsannahme:</strong> Rover erreicht die Basis zwangsläufig.',
                    '<strong>Ohne Annahme (Gegenprobe):</strong> UPPAAL findet sofort einen Endlos-Stillstand.',
                ],
                footerTag: 'GRENZFÄLLE',
                footerText: 'Ausrollen bis Rand 4 und Ankunft mit exakt 1 Reserve sind erreichbar.',
            },
        ],
    },

    // 17: Two Deliberate Bugs Caught by UPPAAL (White)
    {
        id: 17,
        theme: 'light',
        layout: 'two-bugs',
        title: 'Gegenbeispiele: Zwei absichtliche Bugs entlarvt',
        subtitle: 'Wir entfernen gezielt je eine Schutzbedingung. UPPAAL schlägt sofort an.',
        bugs: [
            {
                num: 'BUG 1 · SICHERHEITSVORRANG',
                title: 'Not-Aus-Prüfung entfernt',
                cause: 'Der Fahrwunsch geht ungeprüft direkt an den Antrieb.',
                violated: 'Verletzt E2 & E6',
                steps: [
                    '<strong>Sekunde 0:</strong> Fährt los, obwohl noch kein Heartbeat da ist.',
                    '<strong>Sekunde 3:</strong> Sicherheit schaltet auf Not-Halt, der Antrieb fährt trotzdem weiter.',
                ],
                fix: '<strong>Korrektur:</strong> Vorrang-Prüfung wieder aktiv → alle 8 Beweise grün.',
            },
            {
                num: 'BUG 2 · UMKEHRREGEL',
                title: 'Umkehr-Puffer um 1 zu knapp',
                cause: 'Rückfahrt startet erst eine Sekunde zu spät (ohne Ausroll-Puffer).',
                violated: 'Verletzt E3, E4 & E5',
                steps: [
                    '<strong>Gebietsverstoß:</strong> Rover überschreitet Rand 4 und erreicht Abstand 5.',
                    '<strong>Akku leer:</strong> Mit Startakku 3 landet der Rover bei Akku 0 ohne Reserve.',
                ],
                fix: '<strong>Korrektur:</strong> „+2“-Regel und Rand 4 wieder aktiv → alle 8 Beweise grün.',
            },
        ],
    },

    // 18: Automatic Code Generation & Model-to-Code Bridge (Dark)
    {
        id: 18,
        theme: 'dark',
        layout: 'codegen-v2',
        title: 'Automatische Codegenerierung',
        subtitle: 'itemis CREATE erzeugt beide Python-Controller direkt aus den Statecharts.',
        points: [
            {
                num: '01',
                title: 'Nie von Hand geändert',
                text: 'Generierte Steuerung und handgeschriebene Umgebung sind strikt getrennt.',
            },
            {
                num: '02',
                title: 'Deterministischer Takt',
                text: 'Keine versteckten Echtzeit-Timer. Ein Schleifendurchlauf entspricht exakt einer Sekunde.',
            },
            {
                num: '03',
                title: 'Brücke Modell ↔ Code',
                text: '<strong>217 automatische Tests</strong> prüfen Gleichheit zwischen UPPAAL und Python.',
            },
        ],
    },

    // 19: Core Simulation: Closed Loop & Normal Run (Dark)
    {
        id: 19,
        theme: 'dark',
        layout: 'sim-normal',
        title: 'Simulation im Regelkreis: Normalbetrieb',
        subtitle: 'Der erzeugte Code steuert den Rover aktiv in einer deterministischen 1-s-Umgebung.',
        moments: [
            { t: 'Sek. 0', state: 'Wartet auf 1. Signal', detail: 'Startakku 10 · Antrieb bleibt auf Stopp', tone: 'muted' },
            { t: 'Sek. 1–6', state: 'Freie Fahrt', detail: 'Fahrer fährt weg, hält an, lenkt kurz zurück', tone: 'normal' },
            { t: 'Sek. 7', state: 'Automatische Übernahme', detail: 'Akku 5 bei Abstand 3 (5 ≤ 3 + 2) → Rückfahrt', tone: 'copper' },
            { t: 'Sek. 10', state: 'Mission erfüllt', detail: 'Basis erreicht mit Reserve 2 · dauerhaft Stopp', tone: 'sage' },
        ],
        footnoteLeft: '<strong>Geschlossener Regelkreis:</strong> Befehle verändern Akku und Abstand für die nächste Sekunde.',
        footnoteRight: '<strong>Ehrlicher Test:</strong> Die Umgebung begrenzt den Abstand nicht künstlich.',
    },

    // 20: Fault Scenarios, 3-Variant Time Boundary & 13/13 Summary (White + Dark Band)
    {
        id: 20,
        theme: 'light',
        hasBand: true,
        layout: 'sim-faults',
        title: 'Störfälle, Zeitgrenze & alle 13 Szenarien',
        subtitle: 'Alle Pflichtszenarien laufen reproduzierbar mit automatischen Prüfregeln.',
        faultCards: [
            {
                tag: 'STÖRFALL 1 · SIGNALAUSFALL',
                title: 'Heartbeat-Ausfall auf Rückfahrt',
                text: 'Exakt <strong>3 s</strong> nach dem letzten Signal greift der Not-Halt. Spätere Signale schalten den Rover nicht wieder frei.',
                status: 'BESTANDEN',
            },
            {
                tag: 'STÖRFALL 2 · GRENZEN & VORRANG',
                title: 'Fahrer gegen Rand & Gleichzeitigkeit',
                text: 'Bei Energie- oder Gebietsgrenze übernimmt die Rückfahrt sofort. Trifft zugleich ein Timeout ein, gewinnt immer <strong>Stopp</strong>.',
                status: 'BESTANDEN',
            },
        ],
        boundaryTitle: 'Zeitlicher Grenzfall: Signal vor, genau an und nach 3 Sekunden',
        boundaryRows: [
            { variant: '1&nbsp;s davor (2&nbsp;s Pause)', what: '1 Signal fehlt, nächstes rechtzeitig', result: 'Toleriert → Mission erfolgreich abgeschlossen', tone: 'sage' },
            { variant: 'Genau an Grenze (3&nbsp;s)', what: '2 fehlen, 3. kommt genau bei 3&nbsp;s', result: 'Zu spät → sofort Not-Halt, Signal verworfen', tone: 'copper' },
            { variant: '1&nbsp;s danach (4&nbsp;s)', what: 'Signal erst eine Sekunde nach Ablauf', result: 'Rover steht bereits → keine Wirkung', tone: 'crimson' },
        ],
        band: '<strong>Gesamtergebnis:</strong> Alle <strong>13 Simulationsszenarien bestanden</strong>. Jede einzelne Sekunde wird automatisch geprüft.',
    },

    // 21: Visual Traceability Summary (4 Categories)
    {
        id: 21,
        theme: 'light',
        hasBand: true,
        layout: 'traceability-clean',
        title: 'Nachvollziehbarkeit: Von R1–R12 bis zur Simulation',
        subtitle: 'Jede Anforderung ist durchgängig modelliert, formal geprüft, generiert und simuliert.',
        groups: [
            {
                tone: 'func',
                ids: 'R1–R3 · R11',
                name: 'Funktionalität',
                model: 'Missionssteuerung',
                uppaal: 'E2 · E3',
                code: 'Generierte Mission + Vorrang',
                sim: 'Normalbetrieb, knapper Startakku, Übernahme',
            },
            {
                tone: 'safety',
                ids: 'R4–R7 · R12',
                name: 'Sicherheit',
                model: 'Sicherheit, Vorrang & „+2“-Regel',
                uppaal: 'E2 · E4 · E5 + 2 Bugs',
                code: 'Generierte Steuerung + Vorrang',
                sim: 'Alle 13 Läufe, Rand 4, Reserve, Ausfälle',
            },
            {
                tone: 'timing',
                ids: 'R8–R9',
                name: 'Zeitverhalten',
                model: 'Watchdog (3-s-Grenze)',
                uppaal: 'E6 · E7 + Prüfuhr',
                code: 'Generierte Sicherheit (1-s-Takt)',
                sim: 'Zeitgrenze: 2 s · 3 s · 4 s',
            },
            {
                tone: 'progress',
                ids: 'R10',
                name: 'Fortschritt',
                model: 'Gesamtsystem (Normalbetrieb)',
                uppaal: 'E8 + Gegenprobe',
                code: 'Beide generierten Controller',
                sim: 'Alle regulären Rückfahrten erfolgreich',
            },
        ],
        band: '<strong>Aufgabenteilung:</strong> UPPAAL beweist <strong>alle Abläufe am Modell</strong> (inkl. Deadlock-Freiheit E1). Simulation und Tests prüfen den <strong>erzeugten Code</strong>.',
    },

    // 22: End-to-End Model Change (Dark)
    {
        id: 22,
        theme: 'dark',
        layout: 'model-change',
        title: 'Praxistest: Timeout von 3 s auf 4 s ändern',
        subtitle: 'Eine einzige Änderung im Modell durchläuft die gesamte Kette automatisch.',
        steps: [
            { num: '01', title: 'Modell ändern', desc: 'Timeout im Modell von <strong>3 auf 4 s</strong> erhöht' },
            { num: '02', title: 'Neu verifizieren', desc: 'Alle <strong>8 Beweise</strong> & 10 Checks erneut grün' },
            { num: '03', title: 'Neu generieren', desc: 'Genau <strong>eine geänderte Zeile</strong> im Code' },
            { num: '04', title: 'Neu simulieren', desc: 'Unbetroffene identisch · <strong>7 exakt wie erwartet</strong>' },
        ],
        tableRows: [
            { label: 'Signal nach 3 Sekunden', before: 'Zu spät → Not-Halt', after: 'Nun akzeptiert → Mission erfüllt!', tone: 'sage' },
            { label: 'Ausfall auf Rückfahrt', before: 'Not-Halt unterwegs', after: 'Erreicht noch rechtzeitig die Basis', tone: 'sage' },
            { label: 'Signal nach 4 Sekunden', before: 'Not-Halt bei 3 s', after: 'Neue Grenze → Not-Halt bei 4 s', tone: 'copper' },
        ],
        footnote: 'Vollautomatischer Durchlauf in einer temporären Kopie. Der Basisstand (3 s) bleibt unverändert.',
    },

    // 23: Summary (Split Dark / White)
    {
        id: 23,
        theme: 'split',
        layout: 'summary',
        statementLines: ['5 von 5', 'Schritten', 'fertig.'],
        progressDone: 5,
        progressTotal: 5,
        progressLabel: 'Projektphasen abgeschlossen',
        progressCaption: '01 Req · 02 Modell · 03 UPPAAL · 04 Code · 05 Sim',
        title: 'Fazit & Grenzen',
        stories: [
            {
                kind: 'achieved',
                title: 'Vollständig umgesetzt',
                tag: 'Stufen 01–05',
                tagTone: 'done',
                text: '12 Anforderungen, 8 formale Beweise, 2 Gegenbeispiel-Bugs, automatischer Code, 13 Szenarien & 3→4-s-Änderung.',
            },
            {
                kind: 'bonus',
                title: 'Interaktive 3D-Mondwelt',
                tag: 'Bonus · Live',
                tagTone: 'open',
                text: 'Freiwillige 3D-Umgebung mit demselben unveränderten Steuerungscode. Gleich live in Aktion.',
            },
            {
                kind: 'limits',
                title: 'Ehrliche Grenzen',
                tag: 'Modell & Code',
                tagTone: 'limit',
                text: 'Diskretes 1-s-Modell unter Annahmen; Code-Gleichheit durch Tests gestützt; keine echte Roboterhardware.',
            },
        ],
    },

    // 24: Live Demo (Dark Minimal Stage, right before Q&A/Closing)
    {
        id: 24,
        theme: 'dark',
        chrome: 'none',
        layout: 'demo',
        kicker: 'Live-Vorführung',
        title: 'Live-Demo',
        subtitle: 'Unsere generierte Steuerung live in Aktion.',
        commands: [
            {
                cmd: '3D-Mondwelt',
                desc: 'Freie Fahrt bis zur automatischen Rückkehr sowie Heartbeat-Ausfall bis zum dauerhaften Not-Halt.',
                accent: true,
            },
            {
                cmd: 'Verifikation & Simulation',
                desc: 'Auf Wunsch direkter Blick in UPPAAL-Prüfläufe, Szenarien und automatische Tests.',
            },
        ],
    },

    // 25: Closing / Q&A
    {
        id: 25,
        theme: 'dark',
        chrome: 'none',
        layout: 'closing',
        thanks: 'Vielen Dank.',
        question: 'Haben Sie Fragen?',
        team: TEAM_LINE,
    },
]
