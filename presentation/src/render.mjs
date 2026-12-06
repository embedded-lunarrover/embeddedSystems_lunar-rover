/**
 * Lunar Rover — Clean Editorial & Engineering Slide Renderer
 *
 * Designed for maximum comprehensibility and minimum text:
 * - Calm gallery-white canvas (#faf9f6) paired with matte deep charcoal (#0b0c11) anchors.
 * - Clean, airy diagrams with large legible typography and minimal labels.
 * - Zero cluttered tables, zero decorative AI chrome, zero text walls.
 */

// ---------------------------------------------------------------------------
// Shared Structural Helpers
// ---------------------------------------------------------------------------

function slideHead(slide, { compact = false, split = false } = {}) {
    const cls = [
        'head',
        compact ? 'head--compact' : '',
        split ? 'head--split' : '',
    ].filter(Boolean).join(' ')
    return `
        <header class="${cls}">
            ${slide.title ? `<h1 class="head__title">${slide.title}</h1>` : ''}
            ${slide.subtitle ? `<p class="head__sub">${slide.subtitle}</p>` : ''}
        </header>
    `
}

function roverGlyph(x, y, { scale = 1, flip = false } = {}) {
    const transform = flip
        ? `translate(${x}, ${y}) scale(${-scale}, ${scale})`
        : `translate(${x}, ${y}) scale(${scale})`
    return `
        <g transform="${transform}">
            <line x1="12" y1="-11" x2="12" y2="-25" stroke="#14161a" stroke-width="2"/>
            <rect x="7" y="-30" width="11" height="6" fill="#14161a"/>
            <rect x="15" y="-28.5" width="3" height="3" fill="#c84b1e"/>
            <line x1="-20" y1="-15" x2="3" y2="-15" stroke="#6c707a" stroke-width="1.8"/>
            <polygon points="-24,-12 16,-12 22,-4 -24,-4" fill="#14161a"/>
            <rect x="-22" y="-9.5" width="32" height="2.8" fill="#c84b1e"/>
            <circle cx="-15" cy="2" r="5" fill="#faf9f6" stroke="#14161a" stroke-width="2.2"/>
            <circle cx="0" cy="2" r="5" fill="#faf9f6" stroke="#14161a" stroke-width="2.2"/>
            <circle cx="15" cy="2" r="5" fill="#faf9f6" stroke="#14161a" stroke-width="2.2"/>
        </g>
    `
}

// ---------------------------------------------------------------------------
// Visual Diagrams (Minimal Labels, Large Legible Type)
// ---------------------------------------------------------------------------

function plus2DiagramSVG() {
    return `
        <svg viewBox="0 0 1728 690" width="100%" height="auto" role="img" aria-label="Warum jeder Schritt 2 Spielraum kostet und Vergleich Akku 3 gegen 2">
            <!-- TOP: EQUATION -->
            <text x="0" y="30" font-family="DM Sans, sans-serif" font-weight="700" font-size="19" fill="#c84b1e">PRO SCHRITT WEG VON DER BASIS</text>

            <text x="0" y="114" font-family="DM Sans, sans-serif" font-weight="700" font-size="48" fill="#c84b1e">Akku −1</text>
            <text x="238" y="110" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="300" font-size="48" fill="#989ca6">+</text>
            <text x="286" y="114" font-family="DM Sans, sans-serif" font-weight="700" font-size="48" fill="#23538a">Rückweg +1</text>
            <text x="614" y="110" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="300" font-size="48" fill="#989ca6">=</text>
            <text x="662" y="114" font-family="DM Sans, sans-serif" font-weight="700" font-size="48" fill="#14161a">−2 Spielraum</text>

            <!-- Rule summary block -->
            <rect x="1044" y="34" width="684" height="140" rx="4" fill="#f0efe9"/>
            <text x="1088" y="96" font-family="DM Sans, sans-serif" font-weight="700" font-size="34" fill="#14161a">Akku ≤ Abstand + 2</text>
            <text x="1088" y="140" font-family="DM Sans, sans-serif" font-size="24" fill="#3c4048">
                → sofort umkehren (<tspan font-weight="700" fill="#1d6b46">mind. 1 Reserve</tspan>)
            </text>

            <line x1="0" y1="234" x2="1728" y2="234" stroke="rgba(20,22,26,0.14)" stroke-width="1"/>

            <!-- BOTTOM: COMPARISON -->
            <text x="0" y="296" font-family="DM Sans, sans-serif" font-weight="700" font-size="19" fill="#6c707a">BEISPIEL: START MIT AKKU 3 ODER 2</text>

            <!-- Row 1: Startakku 3 -->
            <g transform="translate(0, 356)">
                <text x="0" y="42" font-family="DM Sans, sans-serif" font-weight="700" font-size="34" fill="#14161a">Akku 3</text>
                <text x="0" y="78" font-family="DM Sans, sans-serif" font-weight="600" font-size="22" fill="#1d6b46">fährt los</text>

                <line x1="360" y1="48" x2="930" y2="48" stroke="#c84b1e" stroke-width="3.2"/>
                <line x1="930" y1="48" x2="1500" y2="48" stroke="#1d6b46" stroke-width="3.2"/>

                <circle cx="360" cy="48" r="10" fill="#ffffff" stroke="#14161a" stroke-width="2.8"/>
                <text x="360" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#14161a">Basis</text>
                <text x="360" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">Akku 3</text>

                <text x="645" y="34" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="24" fill="#c84b1e">→</text>

                <circle cx="930" cy="48" r="10" fill="#c84b1e"/>
                <text x="930" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#c84b1e">1 Schritt weg</text>
                <text x="930" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#14161a">Akku 2</text>

                <text x="1215" y="34" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="24" fill="#1d6b46">→</text>

                <circle cx="1500" cy="48" r="12" fill="#1d6b46"/>
                <text x="1500" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="26" fill="#1d6b46">1 Reserve ✓</text>
                <text x="1500" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">zurück an Basis</text>
            </g>

            <line x1="0" y1="498" x2="1728" y2="498" stroke="rgba(20,22,26,0.08)" stroke-width="1"/>

            <!-- Row 2: Startakku 2 -->
            <g transform="translate(0, 546)">
                <text x="0" y="42" font-family="DM Sans, sans-serif" font-weight="700" font-size="34" fill="#14161a">Akku 2</text>
                <text x="0" y="78" font-family="DM Sans, sans-serif" font-weight="600" font-size="22" fill="#b52c26">bleibt stehen</text>

                <line x1="360" y1="48" x2="930" y2="48" stroke="rgba(200,75,30,0.5)" stroke-width="2.6" stroke-dasharray="7 6"/>
                <line x1="930" y1="48" x2="1500" y2="48" stroke="#b52c26" stroke-width="2.6" stroke-dasharray="7 6"/>

                <circle cx="360" cy="48" r="10" fill="#ffffff" stroke="#14161a" stroke-width="2.8"/>
                <text x="360" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#14161a">Basis</text>
                <text x="360" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">Akku 2</text>

                <text x="645" y="34" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="24" fill="#6c707a">→</text>

                <circle cx="930" cy="48" r="10" fill="#ffffff" stroke="#c84b1e" stroke-width="2.6"/>
                <text x="930" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#c84b1e">1 Schritt weg</text>
                <text x="930" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">Akku 1</text>

                <text x="1215" y="34" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="24" fill="#b52c26">→</text>

                <circle cx="1500" cy="48" r="12" fill="#ffffff" stroke="#b52c26" stroke-width="2.6" stroke-dasharray="4 3"/>
                <text x="1500" y="16" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="26" fill="#b52c26">0 Reserve ✕</text>
                <text x="1500" y="92" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="20" fill="#6c707a">zu knapp</text>
            </g>
        </svg>
    `
}

function missionStorySVG() {
    const x0 = 220
    const dx = 260
    const yBase = 486
    const dy = 114
    const tx = (t) => x0 + t * dx
    const fy = (d) => yBase - d * dy
    const xEnd = tx(5) + 190

    const steps = [
        { t: 0, d: 0, b: 6, color: '#6c707a' },
        { t: 1, d: 0, b: 6, color: '#c84b1e' },
        { t: 2, d: 1, b: 5, color: '#c84b1e' },
        { t: 3, d: 2, b: 4, color: '#23538a' },
        { t: 4, d: 1, b: 3, color: '#23538a' },
        { t: 5, d: 0, b: 2, color: '#1d6b46' },
    ]

    return `
        <svg viewBox="0 0 1728 670" width="100%" height="auto" role="img" aria-label="Typische Fahrt mit Startakku 6">
            <!-- Phase headers -->
            <line x1="${tx(0)}" y1="48" x2="${tx(1) - 16}" y2="48" stroke="#989ca6" stroke-width="2.8"/>
            <text x="${(tx(0) + tx(1)) / 2 - 8}" y="30" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#6c707a">WARTET</text>

            <line x1="${tx(1)}" y1="48" x2="${tx(3) - 16}" y2="48" stroke="#c84b1e" stroke-width="2.8"/>
            <text x="${(tx(1) + tx(3)) / 2 - 8}" y="30" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#c84b1e">FREIE FAHRT</text>

            <line x1="${tx(3)}" y1="48" x2="${tx(5) - 16}" y2="48" stroke="#23538a" stroke-width="2.8"/>
            <text x="${(tx(3) + tx(5)) / 2 - 8}" y="30" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#23538a">RÜCKFAHRT</text>

            <line x1="${tx(5)}" y1="48" x2="${xEnd}" y2="48" stroke="#1d6b46" stroke-width="2.8"/>
            <text x="${(tx(5) + xEnd) / 2}" y="30" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#1d6b46">FERTIG</text>

            <!-- Horizontal distance grid -->
            ${[0, 1, 2, 3].map((d) => `
                <line x1="${x0}" y1="${fy(d)}" x2="${xEnd}" y2="${fy(d)}"
                      stroke="${d === 0 ? 'rgba(20,22,26,0.34)' : 'rgba(20,22,26,0.08)'}"
                      stroke-width="${d === 0 ? 1.8 : 1}"/>
                <text x="${x0 - 26}" y="${fy(d) + 7}" text-anchor="end"
                      font-family="DM Sans, sans-serif" font-size="21"
                      fill="${d === 0 ? '#14161a' : '#6c707a'}" font-weight="${d === 0 ? 700 : 400}">
                    ${d === 0 ? 'Basis (0)' : `Abstand ${d}`}
                </text>
            `).join('')}

            <!-- Vertical time markers -->
            ${steps.map((s) => `
                <line x1="${tx(s.t)}" y1="${fy(3)}" x2="${tx(s.t)}" y2="${yBase + 10}"
                      stroke="${s.t === 3 || s.t === 5 ? 'rgba(20,22,26,0.18)' : 'rgba(20,22,26,0.07)'}"
                      stroke-width="1" stroke-dasharray="4 5"/>
                <text x="${tx(s.t)}" y="${yBase + 46}" text-anchor="middle"
                      font-family="IBM Plex Mono, monospace" font-size="20" font-weight="600"
                      fill="${s.t === 3 ? '#23538a' : s.t === 5 ? '#1d6b46' : '#14161a'}">${s.t} s</text>
                <text x="${tx(s.t)}" y="${yBase + 78}" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-size="19" fill="#6c707a">Akku ${s.b}</text>
            `).join('')}

            <!-- Trajectory polylines -->
            <line x1="${tx(0)}" y1="${fy(0)}" x2="${tx(1)}" y2="${fy(0)}" stroke="#989ca6" stroke-width="5"/>
            <polyline points="${tx(1)},${fy(0)} ${tx(2)},${fy(1)} ${tx(3)},${fy(2)}" fill="none" stroke="#c84b1e" stroke-width="5.2"/>
            <polyline points="${tx(3)},${fy(2)} ${tx(4)},${fy(1)} ${tx(5)},${fy(0)}" fill="none" stroke="#23538a" stroke-width="5.2"/>
            <line x1="${tx(5)}" y1="${fy(0)}" x2="${xEnd}" y2="${fy(0)}" stroke="#1d6b46" stroke-width="5"/>

            <!-- Rover icons -->
            ${roverGlyph(tx(2) - 12, fy(1) - 48, { scale: 1.12, flip: false })}
            ${roverGlyph(tx(4) + 12, fy(1) - 48, { scale: 1.12, flip: true })}

            <!-- Data points -->
            ${steps.map((s) => `
                <circle cx="${tx(s.t)}" cy="${fy(s.d)}" r="${s.t === 3 || s.t === 5 ? 11 : 8}"
                        fill="${s.color}" stroke="#faf9f6" stroke-width="3"/>
            `).join('')}

            <!-- Peak takeover callout -->
            <line x1="${tx(3)}" y1="${fy(2) - 18}" x2="${tx(3)}" y2="${fy(2) - 54}" stroke="#23538a" stroke-width="1.8"/>
            <text x="${tx(3)}" y="${fy(2) - 96}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="26" fill="#23538a">
                4 ≤ 2 + 2
            </text>
            <text x="${tx(3)}" y="${fy(2) - 64}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="21" fill="#3c4048">
                Steuerung übernimmt
            </text>

            <!-- 3 clean bottom moments -->
            <text x="${tx(0)}" y="${yBase + 138}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="21" font-weight="700" fill="#3c4048">
                Wartet auf Signal
            </text>
            <text x="${tx(1)}" y="${yBase + 138}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="21" font-weight="700" fill="#c84b1e">
                Signal da → Start
            </text>
            <text x="${tx(5)}" y="${yBase + 138}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="21" font-weight="700" fill="#1d6b46">
                Basis erreicht · Reserve 2
            </text>
        </svg>
    `
}

function heartbeatTimelineSVG() {
    // Ultra-clean 2-track contrast timeline: 2 s allowed vs 3 s emergency stop
    const ticks = [0, 1, 2, 3, 4]
    const x0 = 430
    const dx = 232
    const tx = (t) => x0 + t * dx

    const rows = [
        {
            y: 168,
            title: 'Kurzer Aussetzer',
            sub: '2 Sekunden Pause',
            outcome: 'Fährt weiter',
            outcomeSub: 'Toleriert',
            tone: '#1d6b46',
            nodes: [
                { t: 0, kind: 'hb', label: 'Signal' },
                { t: 1, kind: 'miss', label: 'fehlt' },
                { t: 2, kind: 'hb', label: 'Signal ✓' },
                { t: 3, kind: 'hb', label: '' },
                { t: 4, kind: 'hb', label: '' },
            ],
            gap: { from: 0, to: 2, color: '#1d6b46' },
        },
        {
            y: 392,
            title: 'Zu lange ohne Signal',
            sub: '3 Sekunden erreicht',
            outcome: 'Not-Halt',
            outcomeSub: 'dauerhaft · kein Neustart',
            tone: '#b52c26',
            nodes: [
                { t: 0, kind: 'hb', label: 'Signal' },
                { t: 1, kind: 'miss', label: 'fehlt' },
                { t: 2, kind: 'miss', label: 'fehlt' },
                { t: 3, kind: 'stop', label: 'Stopp!' },
                { t: 4, kind: 'ignored', label: 'ignoriert' },
            ],
            gap: { from: 0, to: 3, color: '#b52c26' },
        },
    ]

    return `
        <svg viewBox="0 0 1728 492" width="100%" height="auto" role="img" aria-label="Vergleich: 2 Sekunden Pause erlaubt gegenüber 3 Sekunden Not-Halt">
            <!-- Time axis -->
            ${ticks.map((t) => `
                <text x="${tx(t)}" y="34" text-anchor="middle"
                      font-family="IBM Plex Mono, monospace" font-weight="${t === 3 ? 700 : 500}" font-size="20"
                      fill="${t === 3 ? '#c84b1e' : '#6c707a'}">${t === 0 ? '0 s' : `+${t} s`}</text>
                <line x1="${tx(t)}" y1="54" x2="${tx(t)}" y2="466"
                      stroke="${t === 3 ? '#c84b1e' : 'rgba(20,22,26,0.08)'}"
                      stroke-width="${t === 3 ? 2.2 : 1}" stroke-dasharray="${t === 3 ? '7 5' : '4 6'}"/>
            `).join('')}

            <!-- 3-second boundary label -->
            <text x="${tx(3)}" y="486" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#c84b1e">
                Grenze: 3 Sekunden
            </text>

            ${rows.map((r, idx) => `
                <g>
                    ${idx > 0 ? `<line x1="0" y1="${r.y - 112}" x2="1728" y2="${r.y - 112}" stroke="rgba(20,22,26,0.1)" stroke-width="1"/>` : ''}

                    <!-- Left case title -->
                    <text x="0" y="${r.y - 6}" font-family="DM Sans, sans-serif" font-weight="700" font-size="31" fill="#14161a">${r.title}</text>
                    <text x="0" y="${r.y + 30}" font-family="DM Sans, sans-serif" font-weight="600" font-size="20" fill="${r.tone}">${r.sub}</text>

                    <!-- Track -->
                    <line x1="${tx(0)}" y1="${r.y}" x2="${tx(4)}" y2="${r.y}" stroke="rgba(20,22,26,0.18)" stroke-width="2.6"/>
                    <line x1="${tx(r.gap.from)}" y1="${r.y}" x2="${tx(r.gap.to)}" y2="${r.y}" stroke="${r.gap.color}" stroke-width="4.5"/>

                    <!-- Event nodes -->
                    ${r.nodes.map((n) => {
                        const cx = tx(n.t)
                        const isHb = n.kind === 'hb'
                        const isMiss = n.kind === 'miss'
                        const isStop = n.kind === 'stop'
                        const fill = isHb ? '#1d6b46' : isStop ? '#b52c26' : '#faf9f6'
                        const stroke = isHb ? '#1d6b46' : isStop ? '#b52c26' : isMiss ? '#6c707a' : '#989ca6'
                        const lblColor = isHb ? '#1d6b46' : isStop ? '#b52c26' : '#6c707a'
                        return `
                            <g>
                                <circle cx="${cx}" cy="${r.y}" r="${isStop ? 15 : 11}"
                                        fill="${fill}" stroke="${stroke}" stroke-width="2.8"
                                        ${isMiss ? 'stroke-dasharray="4 3"' : ''}/>
                                ${isStop ? `<line x1="${cx - 6}" y1="${r.y - 6}" x2="${cx + 6}" y2="${r.y + 6}" stroke="#ffffff" stroke-width="2.8"/><line x1="${cx + 6}" y1="${r.y - 6}" x2="${cx - 6}" y2="${r.y + 6}" stroke="#ffffff" stroke-width="2.8"/>` : ''}
                                ${isStop ? `<rect x="${cx - 42}" y="${r.y - 49}" width="84" height="27" rx="3" fill="#faf9f6"/>` : ''}
                                ${n.label ? `<text x="${cx}" y="${r.y - 28}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="${isStop || isHb ? 700 : 400}" font-size="19" fill="${lblColor}">${n.label}</text>` : ''}
                            </g>
                        `
                    }).join('')}

                    <!-- Right outcome -->
                    <text x="1440" y="${r.y - 2}" font-family="DM Sans, sans-serif" font-weight="700" font-size="32" fill="${r.tone}">${r.outcome}</text>
                    <text x="1440" y="${r.y + 32}" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">${r.outcomeSub}</text>
                </g>
            `).join('')}
        </svg>
    `
}

function requirementsOverviewSVG() {
    // Clean proportional donut graphic of all 12 real requirements (5 + 4 + 2 + 1)
    const cx = 205
    const cy = 176
    const r = 128
    const C = 2 * Math.PI * r // 804.25
    const gap = 8
    const segments = [
        { name: 'Sicherheit', count: 5, ids: 'R4–R7 · R12', color: '#c84b1e' },
        { name: 'Funktionalität', count: 4, ids: 'R1–R3 · R11', color: '#14161a' },
        { name: 'Zeitverhalten', count: 2, ids: 'R8–R9', color: '#23538a' },
        { name: 'Fortschritt', count: 1, ids: 'R10', color: '#1d6b46' },
    ]
    const total = segments.reduce((acc, s) => acc + s.count, 0)
    const usable = C - gap * segments.length

    let offset = 0
    const arcs = segments.map((s) => {
        const len = (s.count / total) * usable
        const dashOffset = -offset
        offset += len + gap
        return `
            <circle cx="${cx}" cy="${cy}" r="${r}"
                    fill="none" stroke="${s.color}" stroke-width="26"
                    stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
                    stroke-dashoffset="${dashOffset.toFixed(2)}"
                    transform="rotate(-90 ${cx} ${cy})"/>
        `
    }).join('')

    const legend = segments.map((s, idx) => {
        const y = 376 + idx * 46
        return `
            <g>
                <rect x="20" y="${y - 16}" width="12" height="12" rx="2" fill="${s.color}"/>
                <text x="46" y="${y - 4}" font-family="DM Sans, sans-serif" font-weight="700" font-size="21" fill="#14161a">${s.name}</text>
                <text x="252" y="${y - 4}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="18" fill="${s.color}">${s.count}</text>
                <text x="390" y="${y - 4}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="16" fill="#6c707a">${s.ids}</text>
                ${idx < segments.length - 1 ? `<line x1="20" y1="${y + 14}" x2="390" y2="${y + 14}" stroke="rgba(20,22,26,0.09)" stroke-width="1"/>` : ''}
            </g>
        `
    }).join('')

    return `
        <svg viewBox="0 0 410 546" width="100%" height="auto" role="img" aria-label="Aufteilung der 12 Anforderungen: 5 Sicherheit, 4 Funktionalität, 2 Zeitverhalten, 1 Fortschritt">
            ${arcs}
            <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="82" letter-spacing="-2" fill="#14161a">12</text>
            <text x="${cx}" y="${cy + 46}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="500" font-size="19" fill="#6c707a">Anforderungen</text>
            ${legend}
        </svg>
    `
}

function architectureSVG() {
    // Simple, unmistakable 3-message architecture diagram
    return `
        <svg viewBox="0 0 1728 560" width="100%" height="auto" role="img" aria-label="Systemarchitektur: Missionssteuerung, Sicherheitssteuerung und Vorrang-Regel">
            <defs>
                <marker id="ar-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#14161a"/>
                </marker>
                <marker id="ar-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c84b1e"/>
                </marker>
                <marker id="ar-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#6c707a"/>
                </marker>
            </defs>

            <!-- LEFT: SENSOREN & FAHRER -->
            <rect x="0" y="34" width="310" height="390" rx="5" fill="#f0efe9"/>
            <text x="26" y="72" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#6c707a">EINGABEN</text>

            <rect x="26" y="102" width="258" height="114" rx="4" fill="#ffffff" stroke="#14161a" stroke-width="1.6"/>
            <text x="50" y="150" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#14161a">Akku &amp; Abstand</text>
            <text x="50" y="186" font-family="DM Sans, sans-serif" font-size="18.5" fill="#6c707a">+ Fahrerwunsch</text>

            <rect x="26" y="268" width="258" height="114" rx="4" fill="#ffffff" stroke="#c84b1e" stroke-width="2"/>
            <text x="50" y="316" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#14161a">Heartbeat</text>
            <text x="50" y="352" font-family="DM Sans, sans-serif" font-size="18.5" font-weight="600" fill="#c84b1e">1× pro Sekunde</text>

            <!-- CENTER: STEUERUNG -->
            <rect x="444" y="24" width="820" height="416" rx="5" fill="#f0efe9" stroke="rgba(20,22,26,0.28)" stroke-width="1.5" stroke-dasharray="6 5"/>
            <text x="476" y="64" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#14161a">STEUERUNG · ZWEI GETRENNTE TEILE</text>

            <!-- Missionssteuerung -->
            <rect x="476" y="96" width="420" height="136" rx="4" fill="#ffffff" stroke="#14161a" stroke-width="1.8"/>
            <text x="506" y="150" font-family="DM Sans, sans-serif" font-weight="700" font-size="28" fill="#14161a">Missionssteuerung</text>
            <text x="506" y="192" font-family="DM Sans, sans-serif" font-weight="600" font-size="22" fill="#23538a">Wohin fährt der Rover?</text>

            <!-- Sicherheitssteuerung -->
            <rect x="476" y="268" width="420" height="136" rx="4" fill="#ffffff" stroke="#c84b1e" stroke-width="2"/>
            <text x="506" y="322" font-family="DM Sans, sans-serif" font-weight="700" font-size="28" fill="#14161a">Sicherheitssteuerung</text>
            <text x="506" y="364" font-family="DM Sans, sans-serif" font-weight="600" font-size="22" fill="#c84b1e">Darf der Rover fahren?</text>

            <!-- Priority Gate -->
            <rect x="990" y="138" width="242" height="224" rx="4" fill="#fbf2ed" stroke="#c84b1e" stroke-width="2.4"/>
            <text x="1111" y="198" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Vorrang-Regel</text>
            <line x1="1024" y1="224" x2="1198" y2="224" stroke="rgba(200,75,30,0.25)" stroke-width="1.2"/>
            <text x="1111" y="270" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#c84b1e">Sicherheit hat</text>
            <text x="1111" y="302" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#c84b1e">immer Vorrang</text>
            <text x="1111" y="340" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="17" fill="#3c4048">Ohne Freigabe → Stopp</text>

            <!-- RIGHT: ROVER -->
            <rect x="1394" y="96" width="334" height="308" rx="5" fill="#ffffff" stroke="#14161a" stroke-width="1.8"/>
            ${roverGlyph(1561, 224, { scale: 1.75, flip: false })}
            <text x="1561" y="304" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="28" fill="#14161a">Rover-Antrieb</text>
            <text x="1561" y="344" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="19" fill="#3c4048">Fährt · Kehrt um · Stoppt</text>

            <!-- ARROWS -->
            <line x1="284" y1="159" x2="466" y2="159" stroke="#14161a" stroke-width="2.2" marker-end="url(#ar-ink)"/>
            <line x1="284" y1="325" x2="466" y2="325" stroke="#c84b1e" stroke-width="2.4" marker-end="url(#ar-accent)"/>

            <path d="M 896 164 L 944 164 L 944 214 L 980 214" fill="none" stroke="#14161a" stroke-width="2" marker-end="url(#ar-ink)"/>
            <text x="942" y="148" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="17" font-weight="600" fill="#14161a">Wunsch</text>

            <path d="M 896 336 L 944 336 L 944 286 L 980 286" fill="none" stroke="#c84b1e" stroke-width="2.4" marker-end="url(#ar-accent)"/>
            <text x="942" y="366" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="17" font-weight="700" fill="#c84b1e">Freigabe</text>

            <line x1="1232" y1="250" x2="1384" y2="250" stroke="#14161a" stroke-width="2.6" marker-end="url(#ar-ink)"/>
            <text x="1310" y="232" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="19" font-weight="700" fill="#14161a">Befehl</text>

            <!-- Feedback loop -->
            <path d="M 1561 404 L 1561 524 L 155 524 L 155 434" fill="none" stroke="#6c707a" stroke-width="2" stroke-dasharray="7 5" marker-end="url(#ar-muted)"/>
            <rect x="652" y="504" width="444" height="36" fill="#faf9f6"/>
            <text x="874" y="529" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="19" font-weight="500" fill="#3c4048">
                Rückwirkung: neuer Abstand &amp; Akku
            </text>
        </svg>
    `
}

function statechartsSVG() {
    // Simplified, spacious dual statecharts — legible from the back of a lecture hall
    return `
        <svg viewBox="0 0 1728 600" width="100%" height="auto" role="img" aria-label="Zustandsmodelle für Missionssteuerung und Sicherheitssteuerung">
            <defs>
                <marker id="sc-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#14161a"/>
                </marker>
                <marker id="sc-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#1d6b46"/>
                </marker>
                <marker id="sc-crimson" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#b52c26"/>
                </marker>
                <marker id="sc-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c84b1e"/>
                </marker>
            </defs>

            <!-- LEFT: MISSIONSSTEUERUNG -->
            <g>
                <text x="0" y="34" font-family="DM Sans, sans-serif" font-weight="700" font-size="28" fill="#14161a">Missionssteuerung</text>
                <text x="804" y="34" text-anchor="end" font-family="DM Sans, sans-serif" font-size="19" fill="#6c707a">4 Zustände</text>

                <!-- Start dot -->
                <circle cx="14" cy="176" r="8.5" fill="#14161a"/>
                <line x1="22" y1="176" x2="72" y2="176" stroke="#14161a" stroke-width="2" marker-end="url(#sc-ink)"/>

                <!-- Bereit -->
                <rect x="82" y="132" width="212" height="88" rx="10" fill="#ffffff" stroke="#14161a" stroke-width="2"/>
                <text x="188" y="185" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Bereit</text>

                <!-- Bereit -> Freie Fahrt -->
                <line x1="294" y1="176" x2="554" y2="176" stroke="#14161a" stroke-width="2.2" marker-end="url(#sc-ink)"/>
                <text x="424" y="152" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="20" fill="#14161a">Akku ≥ 3</text>

                <!-- Freie Fahrt -->
                <rect x="564" y="132" width="240" height="88" rx="10" fill="#ffffff" stroke="#c84b1e" stroke-width="2.2"/>
                <text x="684" y="185" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#c84b1e">Freie Fahrt</text>

                <!-- Freie Fahrt -> Rückfahrt -->
                <line x1="684" y1="220" x2="684" y2="436" stroke="#c84b1e" stroke-width="2.2" marker-end="url(#sc-accent)"/>
                <text x="658" y="324" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="600" font-size="20" fill="#14161a">Akku knapp</text>
                <text x="658" y="354" text-anchor="end" font-family="DM Sans, sans-serif" font-size="19" fill="#c84b1e">oder Rand 4</text>

                <!-- Rückfahrt -->
                <rect x="564" y="446" width="240" height="88" rx="10" fill="#ffffff" stroke="#23538a" stroke-width="2.2"/>
                <text x="684" y="499" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#23538a">Rückfahrt</text>

                <!-- Rückfahrt -> Fertig -->
                <line x1="564" y1="490" x2="314" y2="490" stroke="#1d6b46" stroke-width="2.2" marker-end="url(#sc-sage)"/>
                <text x="439" y="466" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="20" fill="#1d6b46">Basis erreicht</text>

                <!-- Fertig (terminal) -->
                <rect x="76" y="438" width="226" height="104" rx="14" fill="none" stroke="#1d6b46" stroke-width="1.5"/>
                <rect x="83" y="445" width="212" height="90" rx="10" fill="#ffffff" stroke="#1d6b46" stroke-width="2.2"/>
                <text x="189" y="499" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#1d6b46">Fertig</text>
            </g>

            <!-- Subtle vertical divider -->
            <line x1="864" y1="16" x2="864" y2="572" stroke="rgba(20,22,26,0.12)" stroke-width="1"/>

            <!-- RIGHT: SICHERHEITSSTEUERUNG -->
            <g>
                <text x="920" y="34" font-family="DM Sans, sans-serif" font-weight="700" font-size="28" fill="#14161a">Sicherheitssteuerung</text>
                <text x="1728" y="34" text-anchor="end" font-family="DM Sans, sans-serif" font-size="19" fill="#6c707a">3 Zustände</text>

                <!-- Start dot -->
                <circle cx="934" cy="218" r="8.5" fill="#14161a"/>
                <line x1="942" y1="218" x2="984" y2="218" stroke="#14161a" stroke-width="2" marker-end="url(#sc-ink)"/>

                <!-- Gesperrt -->
                <rect x="994" y="174" width="224" height="88" rx="10" fill="#ffffff" stroke="#14161a" stroke-width="2"/>
                <text x="1106" y="227" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Gesperrt</text>

                <!-- Gesperrt -> Freigegeben -->
                <line x1="1218" y1="218" x2="1454" y2="218" stroke="#1d6b46" stroke-width="2.2" marker-end="url(#sc-sage)"/>
                <text x="1336" y="194" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="20" fill="#1d6b46">1. Signal</text>

                <!-- Freigegeben -->
                <rect x="1464" y="174" width="256" height="88" rx="10" fill="#ffffff" stroke="#1d6b46" stroke-width="2.2"/>
                <text x="1592" y="227" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#1d6b46">Freigegeben</text>

                <!-- Self-loop: Signal -> Reset -->
                <path d="M 1536 174 C 1536 106, 1648 106, 1648 164" fill="none" stroke="#1d6b46" stroke-width="2" marker-end="url(#sc-sage)"/>
                <text x="1592" y="102" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="18.5" font-weight="600" fill="#1d6b46">Signal → Timer 0</text>

                <!-- Gesperrt -> Not-Halt -->
                <path d="M 1106 262 L 1106 490 L 1202 490" fill="none" stroke="#b52c26" stroke-width="2.2" marker-end="url(#sc-crimson)"/>
                <text x="1084" y="388" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="700" font-size="19.5" fill="#b52c26">3 s ohne Signal</text>

                <!-- Freigegeben -> Not-Halt -->
                <path d="M 1592 262 L 1592 490 L 1498 490" fill="none" stroke="#b52c26" stroke-width="2.2" marker-end="url(#sc-crimson)"/>
                <text x="1568" y="388" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="700" font-size="19.5" fill="#b52c26">3 s ohne Signal</text>

                <!-- Not-Halt (terminal) -->
                <rect x="1210" y="438" width="278" height="104" rx="14" fill="none" stroke="#b52c26" stroke-width="1.5"/>
                <rect x="1217" y="445" width="264" height="90" rx="10" fill="#fdf2f1" stroke="#b52c26" stroke-width="2.4"/>
                <text x="1349" y="499" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#b52c26">Not-Halt</text>
                <text x="1349" y="572" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="18" fill="#6c707a">dauerhaft · kein Ausgang</text>
            </g>
        </svg>
    `
}

function uppaalNetworkSVG() {
    // Clean, minimal 2x2 verification model overview
    return `
        <svg viewBox="0 0 1030 500" width="100%" height="auto" role="img" aria-label="Zusammenspiel von Umgebung und Steuerung im UPPAAL-Prüfmodell">
            <defs>
                <marker id="up-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#14161a"/>
                </marker>
                <marker id="up-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c84b1e"/>
                </marker>
            </defs>

            <!-- LEFT: UMGEBUNG -->
            <rect x="0" y="10" width="420" height="480" rx="5" fill="#f0efe9"/>
            <text x="28" y="50" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#6c707a">UMGEBUNG IM MODELL</text>

            <rect x="28" y="84" width="364" height="164" rx="4" fill="#ffffff" stroke="#14161a" stroke-width="1.6"/>
            <text x="54" y="142" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Takt &amp; Ausfälle</text>
            <text x="54" y="184" font-family="DM Sans, sans-serif" font-size="19" fill="#3c4048">Alle Startakkus &amp; Ausfallmuster</text>
            <text x="54" y="218" font-family="DM Sans, sans-serif" font-size="18.5" font-weight="600" fill="#c84b1e">+ unabhängige 3-s-Prüfuhr</text>

            <rect x="28" y="286" width="364" height="164" rx="4" fill="#ffffff" stroke="#23538a" stroke-width="1.6"/>
            <text x="54" y="344" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Fahrzeug-Physik</text>
            <text x="54" y="386" font-family="DM Sans, sans-serif" font-size="19" fill="#3c4048">Fahren, Bremsen &amp; Rückweg</text>
            <text x="54" y="420" font-family="DM Sans, sans-serif" font-size="18.5" font-weight="600" fill="#23538a">Abstand bis 5 &amp; Akku bis 0</text>

            <!-- RIGHT: STEUERUNG -->
            <rect x="610" y="10" width="420" height="480" rx="5" fill="#ebeef2"/>
            <text x="638" y="50" font-family="DM Sans, sans-serif" font-weight="700" font-size="17" letter-spacing="0.8" fill="#23538a">STEUERUNG · 1:1</text>

            <rect x="638" y="84" width="364" height="164" rx="4" fill="#ffffff" stroke="#23538a" stroke-width="1.8"/>
            <text x="664" y="150" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Missionssteuerung</text>
            <text x="664" y="194" font-family="DM Sans, sans-serif" font-size="19" fill="#23538a">Wohin fährt der Rover?</text>

            <rect x="638" y="286" width="364" height="164" rx="4" fill="#ffffff" stroke="#c84b1e" stroke-width="1.8"/>
            <text x="664" y="352" font-family="DM Sans, sans-serif" font-weight="700" font-size="25" fill="#14161a">Sicherheitssteuerung</text>
            <text x="664" y="396" font-family="DM Sans, sans-serif" font-size="19" fill="#c84b1e">Darf der Rover fahren?</text>

            <!-- Clean bidirectional arrows -->
            <line x1="420" y1="194" x2="600" y2="194" stroke="#c84b1e" stroke-width="2.4" marker-end="url(#up-accent)"/>
            <text x="515" y="176" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="18" font-weight="700" fill="#c84b1e">1-s-Takt &amp; Werte</text>

            <line x1="610" y1="322" x2="430" y2="322" stroke="#14161a" stroke-width="2.4" marker-end="url(#up-ink)"/>
            <text x="515" y="304" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="18" font-weight="700" fill="#14161a">Fahrbefehl</text>
        </svg>
    `
}

function proofClockSVG() {
    return `
        <svg viewBox="0 0 760 220" width="100%" height="auto" role="img" aria-label="Unabhängige Prüfuhr misst 3 Sekunden parallel zur Steuerung">
            <rect x="0" y="12" width="320" height="196" rx="5" fill="#ffffff" stroke="#14161a" stroke-width="1.6"/>
            <text x="160" y="64" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#14161a">Sicherheitssteuerung</text>
            <circle cx="160" cy="134" r="42" fill="#f0efe9" stroke="#14161a" stroke-width="2.2"/>
            <line x1="160" y1="134" x2="160" y2="106" stroke="#14161a" stroke-width="2.6" stroke-linecap="round"/>
            <line x1="160" y1="134" x2="184" y2="134" stroke="#c84b1e" stroke-width="2.6" stroke-linecap="round"/>

            <text x="380" y="118" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="26" fill="#c84b1e">3 s</text>
            <text x="380" y="148" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="17" fill="#6c707a">getrennt</text>

            <rect x="440" y="12" width="320" height="196" rx="5" fill="#fbf2ed" stroke="#c84b1e" stroke-width="2"/>
            <text x="600" y="64" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#c84b1e">Prüfuhr (Umgebung)</text>
            <circle cx="600" cy="134" r="42" fill="#ffffff" stroke="#c84b1e" stroke-width="2.2"/>
            <line x1="600" y1="134" x2="600" y2="106" stroke="#c84b1e" stroke-width="2.6" stroke-linecap="round"/>
            <line x1="600" y1="134" x2="624" y2="134" stroke="#14161a" stroke-width="2.6" stroke-linecap="round"/>
        </svg>
    `
}

function proofProgressSVG() {
    return `
        <svg viewBox="0 0 760 220" width="100%" height="auto" role="img" aria-label="Gegenprobe: mit Annahme sicher zur Basis, ohne Annahme Stillstand">
            <defs>
                <marker id="pp-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#1d6b46"/>
                </marker>
                <marker id="pp-crimson" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#b52c26"/>
                </marker>
            </defs>

            <!-- Row 1: With assumption -->
            <rect x="0" y="16" width="760" height="84" rx="5" fill="#ffffff" stroke="#1d6b46" stroke-width="1.8"/>
            <text x="28" y="66" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#14161a">Mit Fahrbewegung</text>
            <line x1="274" y1="58" x2="520" y2="58" stroke="#1d6b46" stroke-width="3" marker-end="url(#pp-sage)"/>
            <text x="556" y="66" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#1d6b46">Basis erreicht ✓</text>

            <!-- Row 2: Without assumption -->
            <rect x="0" y="120" width="760" height="84" rx="5" fill="#fdf2f1" stroke="#b52c26" stroke-width="1.8"/>
            <text x="28" y="170" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#14161a">Ohne Annahme</text>
            <line x1="274" y1="162" x2="520" y2="162" stroke="#b52c26" stroke-width="3" stroke-dasharray="7 6" marker-end="url(#pp-crimson)"/>
            <text x="556" y="170" font-family="DM Sans, sans-serif" font-weight="700" font-size="24" fill="#b52c26">Stillstand ✕</text>
        </svg>
    `
}

function codegenPipelineSVG() {
    // Ultra-clean 3-step pipeline: Statechart -> Automatisch erzeugter Python-Code + Umgebung
    return `
        <svg viewBox="0 0 1728 240" width="100%" height="auto" role="img" aria-label="Statechart wird automatisch zu Python-Code und mit der Umgebung verbunden">
            <defs>
                <marker id="cg-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#1d6b46"/>
                </marker>
            </defs>

            <!-- Stage 1: Statechart -->
            <rect x="0" y="34" width="440" height="172" rx="5" fill="#fbf2ed" stroke="#c84b1e" stroke-width="2.2"/>
            <text x="34" y="82" font-family="DM Sans, sans-serif" font-weight="700" font-size="16" letter-spacing="0.8" fill="#c84b1e">MODELL · ITEMIS CREATE</text>
            <text x="34" y="138" font-family="DM Sans, sans-serif" font-weight="700" font-size="40" fill="#14161a">Statechart</text>
            <text x="34" y="180" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">Mission &amp; Sicherheit</text>

            <!-- Arrow -->
            <text x="580" y="96" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="19" fill="#1d6b46">automatisch</text>
            <line x1="458" y1="120" x2="698" y2="120" stroke="#1d6b46" stroke-width="3.2" marker-end="url(#cg-sage)"/>
            <text x="580" y="156" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="18" fill="#6c707a">Codegenerator</text>

            <!-- Stage 2: Python-Code -->
            <rect x="720" y="34" width="520" height="172" rx="5" fill="#ffffff" stroke="#1d6b46" stroke-width="2.2"/>
            <text x="754" y="82" font-family="DM Sans, sans-serif" font-weight="700" font-size="16" letter-spacing="0.8" fill="#1d6b46">AUTOMATISCH ERZEUGT</text>
            <text x="754" y="138" font-family="DM Sans, sans-serif" font-weight="700" font-size="40" fill="#14161a">Python-Code</text>
            <text x="754" y="180" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">nie von Hand verändert</text>

            <!-- Plus -->
            <text x="1294" y="138" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="300" font-size="52" fill="#989ca6">+</text>

            <!-- Stage 3: Umgebung -->
            <rect x="1348" y="34" width="380" height="172" rx="5" fill="#f0efe9" stroke="#6c707a" stroke-width="1.6" stroke-dasharray="7 5"/>
            <text x="1382" y="82" font-family="DM Sans, sans-serif" font-weight="700" font-size="16" letter-spacing="0.8" fill="#6c707a">HANDGESCHRIEBEN</text>
            <text x="1382" y="138" font-family="DM Sans, sans-serif" font-weight="700" font-size="38" fill="#14161a">Umgebung</text>
            <text x="1382" y="180" font-family="DM Sans, sans-serif" font-size="20" fill="#3c4048">Vorrang-Regel &amp; Simulation</text>
        </svg>
    `
}

function simNormalChartSVG() {
    const x0 = 76
    const dx = 82
    const y0 = 436
    const yTop = 94
    const tx = (t) => x0 + t * dx
    const vy = (v) => y0 - (v / 10) * (y0 - yTop)

    const distPts = [0, 0, 1, 2, 2, 1, 2, 3, 2, 1, 0]
    const batPts = [10, 10, 9, 8, 8, 7, 6, 5, 4, 3, 2]

    const distLine = distPts.map((v, t) => `${tx(t)},${vy(v)}`).join(' ')
    const batLine = batPts.map((v, t) => `${tx(t)},${vy(v)}`).join(' ')

    return `
        <svg viewBox="0 0 1070 520" width="100%" height="auto" role="img" aria-label="Verlauf von Abstand und Akku im Normalbetrieb">
            <!-- Legend -->
            <line x1="${x0}" y1="32" x2="${x0 + 38}" y2="32" stroke="#c84b1e" stroke-width="4"/>
            <text x="${x0 + 50}" y="39" font-family="DM Sans, sans-serif" font-weight="700" font-size="20" fill="#14161a">Abstand zur Basis</text>

            <line x1="${x0 + 280}" y1="32" x2="${x0 + 318}" y2="32" stroke="#23538a" stroke-width="3.6" stroke-dasharray="8 5"/>
            <text x="${x0 + 330}" y="39" font-family="DM Sans, sans-serif" font-weight="700" font-size="20" fill="#23538a">Akkustand</text>

            <!-- Autonomous return zone -->
            <rect x="${tx(7)}" y="${yTop}" width="${tx(10) - tx(7)}" height="${y0 - yTop}" fill="rgba(35,83,138,0.07)"/>

            <!-- Horizontal gridlines -->
            ${[0, 2, 4, 6, 8, 10].map((v) => `
                <line x1="${x0}" y1="${vy(v)}" x2="${tx(10) + 6}" y2="${vy(v)}"
                      stroke="${v === 0 ? 'rgba(20,22,26,0.34)' : 'rgba(20,22,26,0.08)'}" stroke-width="${v === 0 ? 1.6 : 1}"/>
                <text x="${x0 - 18}" y="${vy(v) + 6}" text-anchor="end"
                      font-family="IBM Plex Mono, monospace" font-size="17" fill="#6c707a">${v}</text>
            `).join('')}

            <!-- Takeover line -->
            <line x1="${tx(7)}" y1="${yTop - 6}" x2="${tx(7)}" y2="${y0}" stroke="#c84b1e" stroke-width="2" stroke-dasharray="6 4"/>

            <!-- Time ticks -->
            ${distPts.map((_, t) => `
                <text x="${tx(t)}" y="${y0 + 38}" text-anchor="middle"
                      font-family="IBM Plex Mono, monospace" font-size="17" font-weight="${t === 7 || t === 10 ? 700 : 400}"
                      fill="${t === 7 ? '#c84b1e' : t === 10 ? '#1d6b46' : '#3c4048'}">${t} s</text>
            `).join('')}

            <!-- Phase labels underneath -->
            <text x="${(tx(1) + tx(6)) / 2}" y="${y0 + 78}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="18" fill="#6c707a">
                Fahrer steuert frei
            </text>
            <text x="${(tx(7) + tx(10)) / 2}" y="${y0 + 78}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#23538a">
                Rückfahrt aktiv
            </text>

            <!-- Battery series -->
            <polyline points="${batLine}" fill="none" stroke="#23538a" stroke-width="3.4" stroke-dasharray="8 5"/>
            ${batPts.map((v, t) => `<circle cx="${tx(t)}" cy="${vy(v)}" r="5" fill="#faf9f6" stroke="#23538a" stroke-width="2.4"/>`).join('')}

            <!-- Distance series -->
            <polyline points="${distLine}" fill="none" stroke="#c84b1e" stroke-width="4.2"/>
            ${distPts.map((v, t) => `<circle cx="${tx(t)}" cy="${vy(v)}" r="${t === 7 || t === 10 ? 8.5 : 5.5}" fill="${t === 10 ? '#1d6b46' : '#c84b1e'}" stroke="#faf9f6" stroke-width="2.4"/>`).join('')}

            <!-- Takeover callout -->
            <text x="${tx(7) - 16}" y="${yTop + 6}" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="700" font-size="22" fill="#c84b1e">7 s: 5 ≤ 3 + 2</text>
            <text x="${tx(7) - 16}" y="${yTop + 34}" text-anchor="end" font-family="DM Sans, sans-serif" font-size="18" fill="#3c4048">Übernahme</text>

            <!-- End labels -->
            <text x="${tx(10) + 22}" y="${vy(2) + 7}" text-anchor="start" font-family="DM Sans, sans-serif" font-weight="700" font-size="21" fill="#23538a">
                Reserve 2
            </text>
            <text x="${tx(10) + 22}" y="${vy(0) + 7}" text-anchor="start" font-family="DM Sans, sans-serif" font-weight="700" font-size="21" fill="#1d6b46">
                Basis ✓
            </text>
        </svg>
    `
}

// ---------------------------------------------------------------------------
// Per-Layout Markup Builders
// ---------------------------------------------------------------------------

function renderTitle(slide, assets) {
    return `
        <div class="hero">
            <img class="hero__bg" src="${assets.hero}" alt="Lunar Rover auf Mondlandschaft">
            <div class="hero__lockup">
                <p class="hero__academic">${slide.academicLine}</p>
                <h1 class="hero__title">${slide.titleMain}<em>${slide.titleAccent}</em></h1>
                <p class="hero__subtitle">${slide.subtitle}</p>
                <p class="hero__byline">${slide.byline}</p>
            </div>
        </div>
    `
}

function renderAgenda(slide, assets) {
    const startX = 44
    const stepX = 238
    const demoX = startX + slide.items.length * stepX // 1472px
    const railVortragW = demoX - startX // 1428px

    const nodes = slide.items.map((item, idx) => {
        const src = item.avatar && assets.avatars ? assets.avatars[item.avatar] : ''
        const isTop = idx % 2 === 0
        const x = startX + idx * stepX
        const tickLabel = item.startMin !== undefined ? `${item.startMin} Min.` : ''
        return `
            <li class="agenda-tl__node ${isTop ? 'is-top' : 'is-bottom'}" style="left: ${x}px;">
                <span class="agenda-tl__dot" aria-hidden="true"></span>
                <span class="agenda-tl__stem" aria-hidden="true"></span>
                ${tickLabel ? `<span class="agenda-tl__node-tick ${idx === 0 ? 'is-first' : ''}">${tickLabel}</span>` : ''}
                <div class="agenda-tl__card">
                    ${src ? `<img class="agenda-tl__avatar" src="${src}" alt="${item.presenter || item.title}">` : ''}
                    <div class="agenda-tl__body">
                        <div class="agenda-tl__meta">
                            <span class="agenda-tl__num">${item.num}</span>
                            ${item.presenter ? `<span class="agenda-tl__presenter">${item.presenter}</span>` : ''}
                        </div>
                        <h2 class="agenda-tl__title">${item.title}</h2>
                        <p class="agenda-tl__desc">${item.desc}</p>
                    </div>
                </div>
            </li>
        `
    }).join('')

    const demoNode = slide.demo ? `
        <li class="agenda-tl__node is-top is-demo" style="left: ${demoX}px;">
            <span class="agenda-tl__dot agenda-tl__dot--demo" aria-hidden="true"></span>
            <span class="agenda-tl__stem agenda-tl__stem--demo" aria-hidden="true"></span>
            <div class="agenda-tl__card agenda-tl__card--demo">
                <div class="agenda-tl__demo-badge" aria-hidden="true">
                    <svg viewBox="0 0 32 32" width="32" height="32">
                        <polygon points="11.5,6.5 26.5,16 11.5,25.5" fill="#faf9f6"/>
                    </svg>
                </div>
                <div class="agenda-tl__body">
                    <div class="agenda-tl__meta">
                        <span class="agenda-tl__num">${slide.demo.tag}</span>
                    </div>
                    <h2 class="agenda-tl__title">${slide.demo.title}</h2>
                    <p class="agenda-tl__desc">${slide.demo.desc}</p>
                </div>
            </div>
        </li>
    ` : ''

    const summary = (slide.overview || []).map((o, idx) => `
        ${idx > 0 ? '<span class="agenda-summary__sep" aria-hidden="true"></span>' : ''}
        <div class="agenda-summary__item ${o.tone === 'accent' ? 'is-accent' : ''}">
            <strong class="agenda-summary__dur">${o.duration}</strong>
            <span class="agenda-summary__lbl">${o.label}</span>
        </div>
    `).join('')

    const vortragMin = slide.overview?.[0]?.minutes ?? 18
    const demoMin = slide.overview?.[1]?.minutes ?? 2
    const totalMin = vortragMin + demoMin

    return `
        <div class="page">
            <header class="head head--compact agenda-head">
                <div>
                    <h1 class="head__title">${slide.title}</h1>
                    ${slide.subtitle ? `<p class="head__sub">${slide.subtitle}</p>` : ''}
                </div>
                ${summary ? `<div class="agenda-summary">${summary}</div>` : ''}
            </header>

            <div class="agenda-tl">
                <div class="agenda-tl__rail agenda-tl__rail--vortrag" style="left: ${startX}px; width: ${railVortragW}px;" aria-hidden="true"></div>
                <div class="agenda-tl__rail agenda-tl__rail--demo" style="left: ${demoX}px; width: ${1716 - demoX}px;" aria-hidden="true"></div>
                <svg class="agenda-tl__arrow" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
                    <path d="M 1 1 L 13 7 L 1 13 z" fill="#c84b1e"/>
                </svg>

                <span class="agenda-tl__tick agenda-tl__tick--split" style="left: ${demoX}px;">${vortragMin} Min.</span>
                <span class="agenda-tl__tick agenda-tl__tick--end">${totalMin} Min.</span>

                <ol class="agenda-tl__list">
                    ${nodes}
                    ${demoNode}
                </ol>
            </div>
        </div>
    `
}

function renderDivider(slide, assets) {
    const src = slide.avatar && assets.avatars ? assets.avatars[slide.avatar] : ''
    return `
        <div class="divider">
            ${src ? `<div class="divider__avatar-wrap"><img class="divider__avatar" src="${src}" alt="${slide.kicker}"></div>` : ''}
            <p class="divider__kicker">${slide.kicker}</p>
            <h1 class="divider__title">${slide.title}</h1>
            ${slide.subtitle ? `<p class="divider__subtitle">${slide.subtitle}</p>` : ''}
        </div>
    `
}

function renderUseCaseIntro(slide, assets) {
    const items = slide.cards.map((c) => `
        <article class="usecase__item">
            <div class="usecase__item-head">
                <span class="usecase__num">${c.num}</span>
                <h2 class="usecase__title">${c.title}</h2>
            </div>
            <p class="usecase__text">${c.text}</p>
        </article>
    `).join('')

    return `
        <div class="usecase">
            <div class="usecase__visual">
                <img class="usecase__img" src="${assets.track}" alt="Landebasis, Rover und Gebietsgrenze auf der Mondoberfläche">
                <header class="usecase__head">
                    <h1 class="head__title">${slide.title}</h1>
                    ${slide.subtitle ? `<p class="head__sub">${slide.subtitle}</p>` : ''}
                </header>
            </div>
            <div class="usecase__points">${items}</div>
        </div>
    `
}

function renderBoundary(slide) {
    const core = slide.scopeGroups.find((g) => g.dot === 'in') || slide.scopeGroups[0]
    const env = slide.scopeGroups.find((g) => g.dot === 'env') || slide.scopeGroups[1]
    const out = slide.scopeGroups.find((g) => g.dot === 'out') || slide.scopeGroups[2]

    const assumptions = slide.assumptions.map((a) => `
        <li class="spec-list__row">
            <span class="spec-list__key">${a.key}</span>
            <p class="spec-list__val">${a.val}</p>
        </li>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="boundary-grid">
                <section>
                    <h2 class="col-heading col-heading--accent">${slide.leftTitle}</h2>
                    <div class="scope-diagram">
                        <div class="scope-env">
                            <div class="scope-core">
                                <h3 class="scope-box__title">${core.title}</h3>
                                <ul class="scope-box__list">
                                    ${core.items.map((it) => `<li>${it}</li>`).join('')}
                                </ul>
                            </div>
                            <div class="scope-env__meta">
                                <h3 class="scope-box__title">${env.title}</h3>
                                <ul class="scope-box__list">
                                    ${env.items.map((it) => `<li>${it}</li>`).join('')}
                                </ul>
                            </div>
                        </div>
                        <div class="scope-out">
                            <h3 class="scope-box__title">${out.title}</h3>
                            <ul class="scope-box__list">
                                ${out.items.map((it) => `<li>${it}</li>`).join('')}
                            </ul>
                        </div>
                    </div>
                </section>
                <section>
                    <h2 class="col-heading">${slide.rightTitle}</h2>
                    <ul class="spec-list">${assumptions}</ul>
                </section>
            </div>
        </div>
    `
}

function renderUseCasePlus2(slide) {
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="plus2-layout">${plus2DiagramSVG()}</div>
        </div>
    `
}

function renderMissionStory(slide) {
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="chart-stage">${missionStorySVG()}</div>
        </div>
    `
}

function renderHeartbeat(slide) {
    const rules = (slide.rules || []).map((r) => `
        <div class="hb-rule hb-rule--${r.tone}">${r.text}</div>
    `).join('')

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="hb-rules">${rules}</div>
            <div class="chart-stage">${heartbeatTimelineSVG()}</div>
        </div>
    `
}

function renderRequirements(slide) {
    const groups = slide.groups.map((g) => `
        <section class="req-group req-group--${g.tone}">
            <div class="req-group__head">
                <h2 class="req-group__name">${g.name}</h2>
                <span class="req-group__ids">${g.ids}</span>
            </div>
            <ol class="req-rows">
                ${g.rows.map((r) => `
                    <li class="req-row">
                        <span class="req-row__num">${r.num}</span>
                        <p class="req-row__text">${r.text}</p>
                    </li>
                `).join('')}
            </ol>
        </section>
    `).join('')

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="req-layout">
                <aside class="req-visual">${requirementsOverviewSVG()}</aside>
                <div class="req-grid">${groups}</div>
            </div>
        </div>
    `
}

function renderArchitecture(slide) {
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="arch-stage">${architectureSVG()}</div>
            ${slide.cycleLine ? `<div class="takeaway"><span>${slide.cycleLine}</span></div>` : ''}
        </div>
    `
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
}

function renderStatecharts(slide) {
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="sc-stage">${statechartsSVG()}</div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderEvidenceStatecharts(slide, assets) {
    const rows = (slide.charts || []).map((c) => {
        const src = assets && assets[c.key] ? assets[c.key] : ''
        return `
            <div class="sc-real-row sc-real-row--${c.tone}">
                <div class="sc-real-meta">
                    <h2 class="sc-real-meta__name">${c.name}</h2>
                    <p class="sc-real-meta__file">${c.file}</p>
                    <p class="sc-real-meta__desc">${c.meta}</p>
                </div>
                <div class="sc-real-frame">
                    ${src ? `<img class="sc-real-img sc-real-img--${c.key}" src="${src}" alt="${c.name} Statechart aus itemis CREATE">` : ''}
                </div>
            </div>
        `
    }).join('')

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="sc-real-stack">${rows}</div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderEvidenceScreenshots(slide, assets) {
    if (slide.variant === 'uppaal') {
        const topCards = (slide.topShots || []).map((s) => `
            <figure class="ev-shot ev-shot--${s.surface || 'dark'}">
                <figcaption class="ev-shot__cap">${escapeHtml(s.label)}</figcaption>
                <div class="ev-shot__body">
                    <img class="ev-shot__img" src="${assets[s.key] || ''}" alt="${escapeHtml(s.label)}">
                </div>
            </figure>
        `).join('')

        const b = slide.bottomShot
        const bottomCard = b ? `
            <figure class="ev-shot ev-shot--${b.surface || 'light'} ev-shot--wide">
                <figcaption class="ev-shot__cap">${escapeHtml(b.label)}</figcaption>
                <div class="ev-shot__body">
                    <img class="ev-shot__img" src="${assets[b.key] || ''}" alt="${escapeHtml(b.label)}">
                </div>
            </figure>
        ` : ''

        return `
            <div class="page page--tight">
                ${slideHead(slide, { compact: true })}
                <div class="ev-shots-uppaal">
                    <div class="ev-shots-top">${topCards}</div>
                    ${bottomCard}
                </div>
                ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
            </div>
        `
    }

    if (slide.variant === 'quad-cols') {
        const renderCard = (s) => `
            <figure class="ev-shot ev-shot--${s.surface || 'light'}"${s.flex ? ` style="flex: ${s.flex} 1 0;"` : ''}>
                <figcaption class="ev-shot__cap">${escapeHtml(s.label)}</figcaption>
                <div class="ev-shot__body">
                    <img class="ev-shot__img" src="${assets[s.key] || ''}" alt="${escapeHtml(s.label)}">
                </div>
            </figure>
        `
        const cols = (slide.columns || []).map((col) => `
            <div class="ev-shots-col">
                ${(col.shots || []).map(renderCard).join('')}
            </div>
        `).join('')

        return `
            <div class="page page--tight">
                ${slideHead(slide, { compact: true })}
                <div class="ev-shots-quad-cols">
                    ${cols}
                </div>
                ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
            </div>
        `
    }

    if (slide.variant === 'pair' || slide.variant === 'pair-wide') {
        const cards = (slide.shots || []).map((s) => `
            <figure class="ev-shot ev-shot--${s.surface || 'dark'}">
                <figcaption class="ev-shot__cap">${escapeHtml(s.label)}</figcaption>
                <div class="ev-shot__body">
                    <img class="ev-shot__img" src="${assets[s.key] || ''}" alt="${escapeHtml(s.label)}">
                </div>
            </figure>
        `).join('')

        return `
            <div class="page page--tight">
                ${slideHead(slide, { compact: true })}
                <div class="ev-shots-pair ${slide.variant === 'pair-wide' ? 'ev-shots-pair--wide' : ''}">
                    ${cards}
                </div>
                ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
            </div>
        `
    }

    const s = slide.shot
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="ev-shots-single">
                <figure class="ev-shot ev-shot--${s.surface || 'dark'} ev-shot--hero">
                    <figcaption class="ev-shot__cap">${escapeHtml(s.label)}</figcaption>
                    <div class="ev-shot__body">
                        <img class="ev-shot__img" src="${assets[s.key] || ''}" alt="${escapeHtml(s.label)}">
                    </div>
                </figure>
            </div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderEvidenceTerminal(slide) {
    const meta = (slide.metaLines || []).map((m) => `<div class="ev-term__meta">${escapeHtml(m)}</div>`).join('')
    const cols = slide.columns ? `
        <div class="ev-term__cols">
            ${slide.columns.map((col) => `
                <div class="ev-term__col">
                    <div class="ev-term__heading">${escapeHtml(col.heading)}</div>
                    ${col.lines.map((l) => `<div class="ev-term__line is-${l.tone}">${escapeHtml(l.text)}</div>`).join('')}
                </div>
            `).join('')}
        </div>
    ` : ''
    const list = slide.singleList ? `
        <div class="ev-term__list">
            ${slide.singleList.map((l) => `<div class="ev-term__line is-${l.tone}">${escapeHtml(l.text)}</div>`).join('')}
        </div>
    ` : ''

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="ev-term">
                <div class="ev-term__bar">
                    <span class="ev-term__file">${escapeHtml(slide.file)}</span>
                    <span class="ev-term__badge">${escapeHtml(slide.badge)}</span>
                </div>
                <div class="ev-term__cmd">$ ${escapeHtml(slide.cmd)}</div>
                <div class="ev-term__meta-group">${meta}</div>
                ${cols}
                ${list}
            </div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderEvidenceCodegen(slide) {
    const c = slide.codeCard
    const t = slide.testCard
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="ev-split">
                <div class="ev-card">
                    <div class="ev-term__bar">
                        <span class="ev-term__file">${escapeHtml(c.file)}</span>
                        <span class="ev-term__tag">${escapeHtml(c.badge)}</span>
                    </div>
                    <pre class="ev-code__pre">${c.lines.map((l) => escapeHtml(l)).join('\n')}</pre>
                </div>
                <div class="ev-card">
                    <div class="ev-term__bar">
                        <span class="ev-term__file">${escapeHtml(t.file)}</span>
                        <span class="ev-term__badge">${escapeHtml(t.badge)}</span>
                    </div>
                    <div class="ev-term__cmd">$ ${escapeHtml(t.cmd)}</div>
                    <div class="ev-term__list ev-term__list--loose">
                        ${t.lines.map((l) => `<div class="ev-term__line is-${l.tone}">${l.text ? escapeHtml(l.text) : '&nbsp;'}</div>`).join('')}
                    </div>
                </div>
            </div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderEvidenceModelChange(slide) {
    const d = slide.diffCard
    const r = slide.runCard
    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="ev-split ev-split--equal">
                <div class="ev-card">
                    <div class="ev-term__bar">
                        <span class="ev-term__file">${escapeHtml(d.file)}</span>
                        <span class="ev-term__tag">${escapeHtml(d.badge)}</span>
                    </div>
                    <div class="ev-diff__body">
                        ${d.lines.map((l) => `<div class="ev-diff__line is-${l.kind}">${escapeHtml(l.text)}</div>`).join('')}
                    </div>
                </div>
                <div class="ev-card">
                    <div class="ev-term__bar">
                        <span class="ev-term__file">${escapeHtml(r.file)}</span>
                        <span class="ev-term__badge">${escapeHtml(r.badge)}</span>
                    </div>
                    <div class="ev-term__list ev-term__list--loose">
                        ${r.lines.map((l) => `<div class="ev-term__line is-${l.tone}">${l.text ? escapeHtml(l.text) : '&nbsp;'}</div>`).join('')}
                    </div>
                </div>
            </div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderUppaalOverview(slide) {
    const notes = slide.notes.map((n) => `
        <div class="uppaal-note ${n.accent ? 'is-accent' : ''}">
            <h2 class="uppaal-note__title">${n.title}</h2>
            <p class="uppaal-note__text">${n.text}</p>
        </div>
    `).join('')

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="uppaal-grid">
                <div>${uppaalNetworkSVG()}</div>
                <div class="uppaal-notes">${notes}</div>
            </div>
        </div>
    `
}

function renderVerification(slide) {
    const stats = slide.stats.map((s) => `
        <div>
            <div class="stat__num ${s.tone === 'copper' ? 'stat__num--accent' : ''}">${s.num}</div>
            <h2 class="stat__label">${s.label}</h2>
            <p class="stat__sub">${s.sub}</p>
        </div>
    `).join('')

    const checks = slide.checks.map((c) => `
        <li class="check-row">
            <span class="check-row__mark">✓</span>
            <div class="check-row__body">
                <h2 class="check-row__title">${c.title}</h2>
                <p class="check-row__desc">${c.desc}</p>
            </div>
            <span class="check-row__ids">${c.ids}</span>
        </li>
    `).join('')

    return `
        <div class="split split--35">
            <aside class="split__dark">
                <div class="stat-stack">${stats}</div>
            </aside>
            <section class="split__light">
                <h1 class="split__title">${slide.title}</h1>
                <ul class="check-list">${checks}</ul>
            </section>
        </div>
    `
}

function renderProofDepth(slide) {
    const cols = slide.cards.map((c) => `
        <article class="proof-col proof-col--${c.accent}">
            <div class="proof-col__visual">
                ${c.visual === 'clock' ? proofClockSVG() : proofProgressSVG()}
            </div>
            <h2 class="proof-col__title">${c.title}</h2>
            <p class="proof-col__lead">${c.text}</p>
        </article>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="proof-grid">${cols}</div>
        </div>
    `
}

function renderTwoBugs(slide) {
    const rows = slide.bugs.map((b) => `
        <section class="bug-strip">
            <div class="bug-strip__head">
                <span class="bug-strip__num">${b.num}</span>
                <span class="bug-strip__ids">${b.ids}</span>
                <h2 class="bug-strip__title">${b.title}</h2>
            </div>
            <div class="bug-strip__flow">
                <div class="bug-box bug-box--fail">
                    <span class="bug-box__label">Ohne Schutz</span>
                    <p class="bug-box__text">${b.before}</p>
                </div>
                <span class="bug-strip__arrow">→</span>
                <div class="bug-box bug-box--fix">
                    <span class="bug-box__label">Behoben</span>
                    <p class="bug-box__text">${b.after}</p>
                </div>
            </div>
        </section>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="bugs-list">${rows}</div>
        </div>
    `
}

function renderCodegenV2(slide) {
    const notes = slide.points.map((p) => `
        <div>
            <div class="codegen-note__head">
                <span class="codegen-note__num">${p.num}</span>
                <h2 class="codegen-note__title">${p.title}</h2>
            </div>
            <p class="codegen-note__text">${p.text}</p>
        </div>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="codegen-flow">${codegenPipelineSVG()}</div>
            <div class="codegen-notes">${notes}</div>
        </div>
    `
}

function renderSimNormal(slide) {
    const moments = slide.moments.map((m) => `
        <li class="moments__row is-${m.tone}">
            <span class="moments__t">${m.t}</span>
            <div>
                <h3 class="moments__state">${m.state}</h3>
                <p class="moments__detail">${m.detail}</p>
            </div>
        </li>
    `).join('')

    return `
        <div class="page page--tight">
            ${slideHead(slide, { compact: true })}
            <div class="sim-layout">
                <div>${simNormalChartSVG()}</div>
                <div>
                    <ol class="moments__list">${moments}</ol>
                </div>
            </div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderSimFaults(slide) {
    const items = slide.faultCards.map((c) => `
        <article class="fault-item">
            <div class="fault-item__top">
                <span class="fault-item__tag">${c.tag}</span>
                <span class="fault-item__status">✓</span>
            </div>
            <h2 class="fault-item__title">${c.title}</h2>
            <p class="fault-item__text">${c.text}</p>
        </article>
    `).join('')

    const bItems = slide.boundaryItems.map((b) => `
        <li class="boundary-bar boundary-bar--${b.tone}">
            <div class="boundary-bar__time">
                <strong>${b.time}</strong>
                <span>${b.label}</span>
            </div>
            <p class="boundary-bar__result">${b.result}</p>
            <span class="boundary-bar__ok">✓</span>
        </li>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="faults-grid">
                <div class="faults-stack">${items}</div>
                <div class="boundary-panel">
                    <h3 class="boundary-title">${slide.boundaryTitle}</h3>
                    <ul class="boundary-bars">${bItems}</ul>
                </div>
            </div>
            <div class="takeaway takeaway--accent"><p>${slide.band}</p></div>
        </div>
    `
}

function renderTraceabilityClean(slide) {
    const rows = slide.groups.map((g) => `
        <li class="trace-row trace-row--${g.tone}">
            <div class="trace-row__cat">
                <strong class="trace-row__name">${g.name}</strong>
                <span class="trace-row__ids">${g.ids}</span>
            </div>
            <span class="trace-row__cell">${g.model}</span>
            <span class="trace-row__uppaal">${g.uppaal}</span>
            <span class="trace-row__cell">${g.sim}</span>
        </li>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="trace-chain" aria-hidden="true">
                <span>12 Regeln</span>
                <span>→ Modell</span>
                <span>→ UPPAAL</span>
                <span>→ Code &amp; 13 Szenarien</span>
            </div>
            <ul class="trace-list">${rows}</ul>
            <div class="takeaway"><p>${slide.band}</p></div>
        </div>
    `
}

function renderModelChange(slide) {
    const steps = slide.steps.map((s, idx) => `
        <div class="mc-step">
            <span class="mc-step__num">${s.num}</span>
            <h2 class="mc-step__title">${s.title}</h2>
            <p class="mc-step__desc">${s.desc}</p>
        </div>
        ${idx < slide.steps.length - 1 ? '<span class="mc-arrow" aria-hidden="true">→</span>' : ''}
    `).join('')

    const rows = slide.comparisons.map((c) => `
        <div class="mc-compare mc-compare--${c.tone}">
            <h3 class="mc-compare__label">${c.label}</h3>
            <span class="mc-compare__before">${c.before}</span>
            <span class="mc-compare__arrow">→</span>
            <strong class="mc-compare__after">${c.after}</strong>
        </div>
    `).join('')

    return `
        <div class="page">
            ${slideHead(slide)}
            <div class="mc-flow">${steps}</div>
            <div class="mc-compares">${rows}</div>
            ${slide.footnote ? `<div class="takeaway"><span>${slide.footnote}</span></div>` : ''}
        </div>
    `
}

function renderSummary(slide) {
    const items = slide.stories.map((s) => `
        <li class="summary-item summary-item--${s.kind}">
            <h2 class="summary-item__title">${s.title}</h2>
            <p class="summary-item__text">${s.text}</p>
        </li>
    `).join('')

    return `
        <div class="split split--38">
            <aside class="split__dark">
                <h2 class="summary-statement">
                    ${slide.statementLines.map((line, i) =>
                        `<span class="${i === slide.statementLines.length - 1 ? 'is-accent' : ''}">${line}</span>`
                    ).join('')}
                </h2>
                <p class="summary-caption">${slide.progressCaption}</p>
            </aside>
            <section class="split__light">
                <h1 class="split__title">${slide.title}</h1>
                <ul class="summary-items">${items}</ul>
            </section>
        </div>
    `
}

function renderDemo(slide) {
    return `
        <div class="demo-stage">
            <h1 class="demo-stage__title">${slide.title}</h1>
        </div>
    `
}

function renderClosing(slide) {
    return `
        <div class="closing-stage">
            <h1 class="closing-stage__thanks">${slide.thanks}</h1>
            <p class="closing-stage__question">${slide.question}</p>
            <p class="closing-stage__team">${slide.team}</p>
        </div>
    `
}

// ---------------------------------------------------------------------------
// Public Slide Dispatcher
// ---------------------------------------------------------------------------

const DARK_LAYOUTS = new Set(['title', 'divider', 'usecase-intro', 'demo', 'closing'])

export function renderSlide(slide, assets) {
    let body = ''
    switch (slide.layout) {
        case 'title': body = renderTitle(slide, assets); break
        case 'agenda': body = renderAgenda(slide, assets); break
        case 'divider': body = renderDivider(slide, assets); break
        case 'usecase-intro': body = renderUseCaseIntro(slide, assets); break
        case 'boundary': body = renderBoundary(slide); break
        case 'usecase-plus2': body = renderUseCasePlus2(slide); break
        case 'mission-story': body = renderMissionStory(slide); break
        case 'heartbeat': body = renderHeartbeat(slide); break
        case 'requirements': body = renderRequirements(slide); break
        case 'architecture': body = renderArchitecture(slide); break
        case 'statecharts': body = renderStatecharts(slide); break
        case 'evidence-statecharts': body = renderEvidenceStatecharts(slide, assets); break
        case 'evidence-screenshots': body = renderEvidenceScreenshots(slide, assets); break
        case 'evidence-terminal': body = renderEvidenceTerminal(slide); break
        case 'evidence-codegen': body = renderEvidenceCodegen(slide); break
        case 'evidence-model-change': body = renderEvidenceModelChange(slide); break
        case 'uppaal-overview': body = renderUppaalOverview(slide); break
        case 'verification': body = renderVerification(slide); break
        case 'proof-depth': body = renderProofDepth(slide); break
        case 'two-bugs': body = renderTwoBugs(slide); break
        case 'codegen-v2': body = renderCodegenV2(slide); break
        case 'sim-normal': body = renderSimNormal(slide); break
        case 'sim-faults': body = renderSimFaults(slide); break
        case 'traceability-clean': body = renderTraceabilityClean(slide); break
        case 'model-change': body = renderModelChange(slide); break
        case 'summary': body = renderSummary(slide); break
        case 'demo': body = renderDemo(slide); break
        case 'closing': body = renderClosing(slide); break
        default: throw new Error(`Unknown slide layout: ${slide.layout}`)
    }

    const surface = DARK_LAYOUTS.has(slide.layout) ? 'dark' : 'light'

    return `
        <section class="slide" data-slide="${slide.id}" data-surface="${surface}" data-chrome="${slide.chrome || 'default'}">
            ${body}
            <span class="slide__num" aria-hidden="true">${String(slide.id).padStart(2, '0')}</span>
        </section>
    `
}
