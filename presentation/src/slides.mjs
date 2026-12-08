/**
 * Lunar Rover: Slide Data (34 Slides · 18 Min. Talk + 2 Min. Live-Demo · 6 Presenters)
 *
 * Guiding principles:
 * - Maximum comprehensibility + minimum amount of text.
 * - Understandable without technical background; simple, natural German.
 * - One central message per slide; max 3 short supporting statements.
 * - Every concept introduced visually before it is used.
 * - Full academic completeness for HWR Berlin Embedded Systems MDE assignment.
 */

export const TEAM_LINE = 'Laura · Maksym · Erik · Yevhen · Ben · Alestair'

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
        subtitle: 'Sicher gesteuert: vom Modell bis zur Simulation',
        byline: TEAM_LINE,
    },

    // 02: Agenda (Timeline · 6 Presenters × 3 Min. = 18 Min. Talk + 2 Min. Live-Demo)
    {
        id: 2,
        theme: 'light',
        layout: 'agenda',
        title: 'Agenda',
        items: [
            { num: '01', presenter: 'Laura', avatar: 'laura', startMin: 0, title: 'Idee & Spielregeln', desc: 'Aufgabe, Grenze & +2-Regel' },
            { num: '02', presenter: 'Maksym', avatar: 'maksym', startMin: 3, title: 'Ablauf & Anforderungen', desc: 'Fahrt, Heartbeat & R1–R12' },
            { num: '03', presenter: 'Erik', avatar: 'erik', startMin: 6, title: 'Architektur & Modelle', desc: 'Aufbau, Statecharts & UPPAAL' },
            { num: '04', presenter: 'Yevhen', avatar: 'yevhen', startMin: 9, title: 'Verifikation', desc: '8 Beweise, Prüfuhr & 2 Fehler' },
            { num: '05', presenter: 'Ben', avatar: 'ben', startMin: 12, title: 'Code & Simulation', desc: 'Python-Code, Läufe & 13 Szenarien' },
            { num: '06', presenter: 'Alestair', avatar: 'alestair', startMin: 15, title: 'Änderung & Fazit', desc: 'Durchgängigkeit, 3 → 4 s & Fazit' },
        ],
        demo: {
            tag: '2 Min.',
            title: 'Live-Demo',
            desc: 'Interaktive<br>3D-Mondwelt',
        },
    },

    // 03: Section Divider — Teil 1 · Laura (3 Min. · Slides 01–06)
    {
        id: 3,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 1 · Laura · 3 Min.',
        avatar: 'laura',
        title: 'Idee & Spielregeln',
        subtitle: 'Aufgabe, Systemgrenze und +2-Regel',
    },

    // 04: Use Case Overview (Dark)
    {
        id: 4,
        theme: 'dark',
        layout: 'usecase-intro',
        title: 'Unsere Idee: Der Lunar Rover',
        subtitle: 'Ein Fahrer steuert frei — die Steuerung schützt vor Verlust.',
        cards: [
            {
                num: '01',
                title: 'Frei erkunden',
                text: 'Ein Fahrer lenkt den Rover um die Landebasis.',
            },
            {
                num: '02',
                title: 'Sicher zurückkehren',
                text: 'Bei wenig Akku oder am Rand kehrt er selbst um.',
            },
            {
                num: '03',
                title: 'Bei Störung stoppen',
                text: 'Fehlt das Sensorsignal, hält er sofort an.',
            },
        ],
    },

    // 05: System Boundary & Simple World Rules
    {
        id: 5,
        theme: 'light',
        layout: 'boundary',
        title: 'Systemgrenze & Spielregeln',
        leftTitle: 'Was wir steuern',
        scopeGroups: [
            {
                dot: 'in',
                title: 'Unsere Steuerung',
                items: ['Trifft jede Sekunde die Fahrentscheidung'],
            },
            {
                dot: 'env',
                title: 'Umgebung',
                items: ['Fahrer, Antrieb, Akku und Sensoren'],
            },
            {
                dot: 'out',
                title: 'Nicht betrachtet',
                items: ['Aufladen, Hindernisse, echte Hardware'],
            },
        ],
        rightTitle: 'Drei einfache Spielregeln',
        assumptions: [
            { key: '1 Sekunde', val: 'Fester Takt in ganzen Schritten' },
            { key: '1 Schritt', val: 'Kostet <strong>1 Akku</strong> · im Stand 0' },
            { key: 'Gebiet 0–4', val: 'Basis bei <strong>0</strong> · Grenze bei <strong>4</strong>' },
        ],
    },

    // 06: The "+2 Rule" & Start Battery Visual Comparison
    {
        id: 6,
        theme: 'light',
        layout: 'usecase-plus2',
        title: 'Warum der Rover rechtzeitig umkehrt',
    },

    // 07: Section Divider — Teil 2 · Maksym (3 Min. · Slides 07–10)
    {
        id: 7,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 2 · Maksym · 3 Min.',
        avatar: 'maksym',
        title: 'Ablauf & Anforderungen',
        subtitle: 'Typische Fahrt, 3-s-Heartbeat und 12 Regeln',
    },

    // 08: Typical Mission Walkthrough (Battery 6)
    {
        id: 8,
        theme: 'light',
        layout: 'mission-story',
        title: 'Typische Fahrt mit Startakku 6',
    },

    // 09: Heartbeat / 3-Second Timeout
    {
        id: 9,
        theme: 'light',
        layout: 'heartbeat',
        title: 'Sensorsignal: Der 3-Sekunden-Heartbeat',
        rules: [
            { text: 'Regelmäßiges Signal → <strong>Rover darf fahren</strong>', tone: 'sage' },
            { text: '3 Sekunden ohne Signal → <strong>Rover stoppt dauerhaft</strong>', tone: 'crimson' },
        ],
    },

    // 10: Twelve Testable Requirements (R1–R12)
    {
        id: 10,
        theme: 'light',
        layout: 'requirements',
        title: 'Zwölf prüfbare Anforderungen (R1–R12)',
        groups: [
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
                tone: 'progress',
                name: 'Fortschritt',
                ids: 'R10',
                rows: [
                    { num: 'R10', text: 'Mit Signalen und Fortschritt erreicht die Rückfahrt <strong>sicher die Basis</strong>.' },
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
        ],
    },

    // 11: Section Divider — Teil 3 · Erik (3 Min. · Slides 11–16)
    {
        id: 11,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 3 · Erik · 3 Min.',
        avatar: 'erik',
        title: 'Architektur & Modelle',
        subtitle: 'Aufbau, Statecharts und Prüfmodell',
    },

    // 12: Architecture & Priority Rule
    {
        id: 12,
        theme: 'light',
        layout: 'architecture',
        title: 'Systemarchitektur',
        cycleLine: '<strong>Jede Sekunde:</strong> Sensoren messen → getrennt entscheiden → Sicherheit prüft → Rover fährt',
    },

    // 13: Behavioral Models (Clean Statecharts Explanation)
    {
        id: 13,
        theme: 'light',
        layout: 'statecharts',
        title: 'Verhalten als Zustandsmodelle (Statecharts)',
        footnote: 'Erstellt in <strong>itemis CREATE</strong> · maximal ein Zustandswechsel pro Sekunde · kein Neustart nach Not-Halt',
    },

    // 14: Evidence — Real itemis CREATE Statecharts
    {
        id: 14,
        theme: 'light',
        layout: 'evidence-statecharts',
        title: 'Quelle: Statecharts in itemis CREATE',
        charts: [
            {
                key: 'scMission',
                name: 'MissionController',
                file: 'models/itemis/mission_controller.ysc',
                meta: '4 Zustände · IDLE → EXPLORING → RETURNING → COMPLETED',
                tone: 'cobalt',
            },
            {
                key: 'scSafety',
                name: 'SafetyController',
                file: 'models/itemis/safety_controller.ysc',
                meta: '3 Zustände · Watchdog-Timeout 3&nbsp;s · dauerhafter Not-Halt',
                tone: 'accent',
            },
        ],
        footnote: 'Original-Export aus <strong>itemis CREATE</strong> · unveränderte Modellquelle für die Codegenerierung',
    },

    // 15: UPPAAL Verification Model
    {
        id: 15,
        theme: 'light',
        layout: 'uppaal-overview',
        title: 'Prüfmodell in UPPAAL',
        subtitle: 'Prüft, ob unser Modell in allen erlaubten Situationen die Regeln einhält.',
        notes: [
            {
                accent: true,
                title: 'Ehrliche Umgebung',
                text: 'Erlaubt auch Fehler: Randüberschreitung und leerer Akku.',
            },
            {
                title: '1:1 wie im Statechart',
                text: 'Dieselbe Steuerlogik wie im Ausführungsmodell.',
            },
            {
                title: 'Klare Grenze',
                text: 'Beweis gilt fürs Modell — den Code prüfen Tests.',
            },
        ],
    },

    // 16: Evidence — Real UPPAAL Automata Templates (models/uppaal/lunar_rover.xml)
    {
        id: 16,
        theme: 'light',
        layout: 'evidence-screenshots',
        variant: 'quad-cols',
        title: 'Quelle: Automaten in UPPAAL',
        columns: [
            {
                shots: [
                    { key: 'uppaalClock', label: 'ClockAndHeartbeat · Umgebung (Takt, Heartbeats & Prüfuhr)', surface: 'light', flex: 36 },
                    { key: 'uppaalPhysics', label: 'RoverPhysics · Umgebung (Bewegung, Nachlauf & Grenzen)', surface: 'light', flex: 64 },
                ],
            },
            {
                shots: [
                    { key: 'uppaalMission', label: 'MissionController · Steuerung (4 Zustände · 1:1)', surface: 'light', flex: 36 },
                    { key: 'uppaalSafety', label: 'SafetyController · Steuerung (3 Zustände · Watchdog)', surface: 'light', flex: 64 },
                ],
            },
        ],
        footnote: 'Alle vier Automaten in <strong>models/uppaal/lunar_rover.xml</strong> · Originalansicht aus <strong>UPPAAL 5.0</strong>.',
    },

    // 17: Section Divider — Teil 4 · Yevhen (3 Min. · Slides 17–21)
    {
        id: 17,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 4 · Yevhen · 3 Min.',
        avatar: 'yevhen',
        title: 'Verifikation',
        subtitle: 'Beweise und Gegenbeispiele mit UPPAAL',
    },

    // 18: Formal Verification Results (Clean Split Dark / White)
    {
        id: 18,
        theme: 'split',
        layout: 'verification',
        stats: [
            {
                num: '8 / 8',
                label: 'Regeln bewiesen',
                sub: 'Vollständig in UPPAAL 5.0',
                tone: 'sage',
            },
            {
                num: '10 / 10',
                label: 'Auslöser erreichbar',
                sub: 'Fehler treten im Modell wirklich auf',
                tone: 'copper',
            },
        ],
        title: 'Was UPPAAL beweist',
        checks: [
            { title: 'Sicherheit', desc: 'Ohne Freigabe Stopp · im Gebiet · immer Akku-Reserve', ids: 'E2, E4, E5' },
            { title: '3-Sekunden-Frist', desc: 'Nach 3 s Not-Halt · 2 s Pause ohne Fehlalarm', ids: 'E6, E7' },
            { title: 'Fortschritt', desc: 'Rückfahrt erreicht sicher die Basis', ids: 'E3, E8' },
            { title: 'Kein Stillstand', desc: 'Das Gesamtsystem hängt sich nie auf', ids: 'E1' },
        ],
    },

    // 19: Evidence — Real UPPAAL Screenshot (UPPAAL 5.0 GUI)
    {
        id: 19,
        theme: 'light',
        layout: 'evidence-screenshots',
        variant: 'single',
        title: 'Quelle: UPPAAL-Verifikation (Live-Lauf)',
        shot: {
            key: 'uppaalGui1',
            label: 'UPPAAL 5.0 GUI · Verifier (E1–E8 ✓, N1 ✕ erwartet, P1–P5 ✓)',
            surface: 'light',
        },
        footnote: 'Echte Ausführung mit <strong>UPPAAL 5.0.0</strong> · <strong>8 / 8</strong> Beweise erfüllt · <strong>10 / 10</strong> Auslöser erreichbar · <strong>N1</strong> erwartet widerlegt.',
    },

    // 20: Why Our Proofs Are Trustworthy (Visual 2-Column)
    {
        id: 20,
        theme: 'light',
        layout: 'proof-depth',
        title: 'Warum wir den Beweisen vertrauen',
        cards: [
            {
                accent: 'copper',
                visual: 'clock',
                title: 'Unabhängige Prüfuhr',
                text: 'Die Umgebung misst die 3 Sekunden eigenständig.',
            },
            {
                accent: 'sage',
                visual: 'progress',
                title: 'Gegenprobe zur Rückkehr',
                text: 'Ohne Fortschrittsannahme findet UPPAAL sofort einen Stillstand.',
            },
        ],
    },

    // 21: Two Deliberate Bugs Caught by UPPAAL
    {
        id: 21,
        theme: 'light',
        layout: 'two-bugs',
        title: 'Gegenbeispiele',
        bugs: [
            {
                num: 'FEHLER 1',
                title: 'Sicherheitsprüfung entfernt',
                before: 'Kein Signal → Rover fährt trotzdem',
                after: 'Mit Vorrang → sofort Stopp',
                ids: 'E2, E6',
            },
            {
                num: 'FEHLER 2',
                title: 'Umkehr zu spät',
                before: 'Zu knapper Puffer → verlässt Gebiet · Akku 0',
                after: 'Mit +2-Regel → sicher mit Reserve 1',
                ids: 'E3–E5',
            },
        ],
    },

    // 22: Section Divider — Teil 5 · Ben (3 Min. · Slides 22–27)
    {
        id: 22,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 5 · Ben · 3 Min.',
        avatar: 'ben',
        title: 'Code & Simulation',
        subtitle: 'Vom Modell zum getesteten Python-Code',
    },

    // 23: Automatic Code Generation (Clean Explanation)
    {
        id: 23,
        theme: 'light',
        layout: 'codegen-v2',
        title: 'Automatische Codegenerierung',
        points: [
            {
                num: '01',
                title: 'Strikt getrennt',
                text: 'Generierter Code wird nie von Hand geändert.',
            },
            {
                num: '02',
                title: 'Fester Takt',
                text: 'Ein Programmschritt entspricht einer Sekunde.',
            },
            {
                num: '03',
                title: '82 Vergleichstests',
                text: 'Prüfen, ob Modell und Code gleich handeln.',
            },
        ],
    },

    // 24: Evidence — Real Generated Python Code & Comparison Tests Screenshots
    {
        id: 24,
        theme: 'light',
        layout: 'evidence-screenshots',
        variant: 'pair',
        title: 'Quelle: Generierter Code & Vergleichstests',
        shots: [
            { key: 'codeSafety', label: 'generated/safety_controller.py · itemis CREATE Output', surface: 'dark' },
            { key: 'codeTests', label: 'tests/test_itemis_codegen.py · 500 Vergleichsläufe & Byte-Identität', surface: 'dark' },
        ],
        footnote: 'Beide Dateien in <strong>generated/</strong> stammen direkt aus <strong>itemis CREATE</strong> · geprüft durch <strong>82 Tests</strong> ohne manuelle Änderungen.',
    },

    // 25: Simulation: Normal Run
    {
        id: 25,
        theme: 'light',
        layout: 'sim-normal',
        title: 'Simulation: Normalbetrieb',
        moments: [
            { t: '0–6 s', state: 'Freie Fahrt', detail: 'Fahrer lenkt den Rover frei.', tone: 'normal' },
            { t: '7 s', state: 'Übernahme', detail: 'Akku knapp → automatische Rückfahrt.', tone: 'copper' },
            { t: '10 s', state: 'Basis erreicht', detail: 'Sicherer Halt mit Reserve 2.', tone: 'sage' },
        ],
        footnote: '<strong>Echter Regelkreis:</strong> Fahrbefehle verändern Akku und Abstand direkt in der Umgebung.',
    },

    // 26: Fault Scenarios & Time Boundary (Clean Explanation)
    {
        id: 26,
        theme: 'light',
        layout: 'sim-faults',
        title: 'Störfälle und Zeitgrenze',
        faultCards: [
            {
                tag: 'STÖRFALL 1',
                title: 'Signalausfall auf Rückfahrt',
                text: 'Nach 3 s sofort Not-Halt. Spätere Signale werden ignoriert.',
            },
            {
                tag: 'STÖRFALL 2',
                title: 'Rand & Konfliktfall',
                text: 'Rückfahrt am Rand. Bei Zeitablauf gewinnt Stopp.',
            },
        ],
        boundaryTitle: 'Zeitgrenze: vor, an und nach 3 Sekunden',
        boundaryItems: [
            { time: '2 s', label: 'davor', result: 'Toleriert → fährt weiter', tone: 'sage' },
            { time: '3 s', label: 'Grenze', result: 'Zu spät → Not-Halt', tone: 'copper' },
            { time: '4 s', label: 'danach', result: 'Bereits Stopp → keine Wirkung', tone: 'crimson' },
        ],
        band: '<strong>13 / 13 Szenarien bestanden</strong> · jede Sekunde automatisch geprüft.',
    },

    // 27: Evidence — Real Simulation Screenshots (make simulate + per-second log)
    {
        id: 27,
        theme: 'light',
        layout: 'evidence-screenshots',
        variant: 'pair-wide',
        title: 'Quelle: Simulationslauf (S1–S13 & Protokoll)',
        shots: [
            { key: 'simTerminal', label: 'Terminal · make simulate → 13 / 13 PASS', surface: 'dark' },
            { key: 'simTrace', label: 'results/simulation.log · Sekundentakt-Protokoll (S12)', surface: 'dark' },
        ],
        footnote: 'Deterministischer Live-Lauf gegen <strong>generated/</strong> · protokolliert in <strong>results/simulation.log</strong> &amp; <strong>results/simulation.json</strong>.',
    },

    // 28: Section Divider — Teil 6 · Alestair (3 Min. Vortrag + 2 Min. Live-Demo · Slides 28–34)
    {
        id: 28,
        theme: 'dark',
        layout: 'divider',
        kicker: 'Teil 6 · Alestair · 3 Min.',
        avatar: 'alestair',
        title: 'Änderung & Fazit',
        subtitle: 'Durchgängige Kette, Test und Ausblick',
    },

    // 29: Visual Traceability Summary
    {
        id: 29,
        theme: 'light',
        layout: 'traceability-clean',
        title: 'Jede Regel ist durchgängig geprüft',
        groups: [
            {
                tone: 'func',
                ids: 'R1–R3, R11',
                name: 'Funktionalität',
                model: 'Missionssteuerung',
                uppaal: 'E2, E3',
                sim: 'Normalbetrieb & Startakku',
            },
            {
                tone: 'safety',
                ids: 'R4–R7, R12',
                name: 'Sicherheit',
                model: 'Vorrang & +2-Regel',
                uppaal: 'E2, E4, E5',
                sim: 'Rand, Reserve & Ausfälle',
            },
            {
                tone: 'timing',
                ids: 'R8–R9',
                name: 'Zeitverhalten',
                model: '3-Sekunden-Timer',
                uppaal: 'E6, E7',
                sim: 'Grenze 2 / 3 / 4 s',
            },
            {
                tone: 'progress',
                ids: 'R10',
                name: 'Fortschritt',
                model: 'Gesamtsystem',
                uppaal: 'E8',
                sim: 'Alle Rückfahrten',
            },
        ],
        band: '<strong>UPPAAL</strong> beweist am Modell · <strong>Tests & Simulation</strong> prüfen den erzeugten Code.',
    },

    // 30: End-to-End Model Change (3 s -> 4 s — Clean Explanation)
    {
        id: 30,
        theme: 'light',
        layout: 'model-change',
        title: 'Modelländerung: 3 s → 4 s',
        steps: [
            { num: '01', title: 'Modell', desc: '3 s → 4 s' },
            { num: '02', title: 'UPPAAL', desc: '8 / 8 erneut ✓' },
            { num: '03', title: 'Code', desc: '1 Zeile geändert' },
            { num: '04', title: 'Simulation', desc: '7 Tests ✓' },
        ],
        comparisons: [
            {
                label: 'Signal nach 3 s',
                before: 'Vorher: Not-Halt',
                after: 'Nachher: Fährt weiter ✓',
                tone: 'sage',
            },
            {
                label: 'Signal nach 4 s',
                before: 'Vorher: Stopp bei 3 s',
                after: 'Nachher: Not-Halt bei 4 s',
                tone: 'copper',
            },
        ],
        footnote: 'Geprüft in einer Kopie — unser 3-Sekunden-Stand bleibt unverändert.',
    },

    // 31: Evidence — Real Model Change Screenshot (results/model-change.log)
    {
        id: 31,
        theme: 'light',
        layout: 'evidence-screenshots',
        variant: 'single',
        title: 'Quelle: Modelländerung 3 s → 4 s (Diff & Lauf)',
        shot: {
            key: 'logModelChange',
            label: 'results/model-change.log · UPPAAL PASS & 1-Zeilen-Code-Diff (itemis CREATE)',
            surface: 'dark',
        },
        footnote: 'Vollautomatisch ausgeführt über <strong>make model-change-demo</strong> · <strong>mission_controller.py</strong> byte-identisch · Basisstand (3 s) unverändert.',
    },

    // 32: Summary (Split Dark / White)
    {
        id: 32,
        theme: 'split',
        layout: 'summary',
        statementLines: ['5 von 5', 'Phasen', 'fertig.'],
        progressCaption: 'Idee · Modell · Beweis · Code · Simulation',
        title: 'Fazit & Grenzen',
        stories: [
            {
                kind: 'achieved',
                title: 'Erreicht',
                text: 'Durchgängige Kette: 12 Regeln, 8 Beweise, erzeugter Code und 13 Szenarien.',
            },
            {
                kind: 'bonus',
                title: '3D-Mondwelt',
                text: 'Interaktive Demo mit demselben unveränderten Steuerungscode.',
            },
            {
                kind: 'limits',
                title: 'Grenzen',
                text: 'Einfaches 1-Sekunden-Modell unter Annahmen · keine echte Hardware.',
            },
        ],
    },

    // 33: Live Demo (Dark Minimal Stage)
    {
        id: 33,
        theme: 'dark',
        chrome: 'none',
        layout: 'demo',
        title: 'Live-Demo',
    },

    // 34: Closing / Q&A
    {
        id: 34,
        theme: 'dark',
        chrome: 'none',
        layout: 'closing',
        thanks: 'Vielen Dank.',
        question: 'Haben Sie Fragen?',
        team: TEAM_LINE,
    },
]
