/**
 * Lunar Rover — Slide HTML & Inline SVG Renderer (V3 · Clean Spoken Presentation)
 *
 * Editorial minimalist visual system with plain-German bespoke vector diagrams.
 */

// ---------------------------------------------------------------------------
// Shared structural helpers
// ---------------------------------------------------------------------------

function slideHeader(slide, { centered = true } = {}) {
    return `
        <header class="slide-head ${centered ? 'slide-head--center' : ''}">
            ${slide.title ? `<h1 class="slide-head__title">${slide.title}</h1>` : ''}
            ${slide.subtitle ? `<p class="slide-head__subtitle">${slide.subtitle}</p>` : ''}
        </header>
    `
}

function anchorBand(text) {
    return `<div class="anchor-band"><p>${text}</p></div>`
}

function roverGlyph(x, y, { scale = 1, flip = false, dark = true } = {}) {
    const body = dark ? '#e7ecf5' : '#141923'
    const trim = dark ? '#f07b3a' : '#c54f12'
    const wheel = dark ? '#868fa3' : '#363c4b'
    const transform = flip
        ? `translate(${x}, ${y}) scale(${-scale}, ${scale})`
        : `translate(${x}, ${y}) scale(${scale})`
    return `
        <g transform="${transform}">
            <line x1="12" y1="-10" x2="12" y2="-24" stroke="${body}" stroke-width="2.2"/>
            <rect x="7" y="-29" width="12" height="6" fill="${body}"/>
            <rect x="16" y="-27.5" width="3" height="3" fill="${trim}"/>
            <polygon points="-24,-12 16,-12 22,-4 -24,-4" fill="${body}"/>
            <rect x="-22" y="-10" width="32" height="3" fill="${trim}"/>
            <line x1="-22" y1="-15" x2="2" y2="-15" stroke="${wheel}" stroke-width="2"/>
            <circle cx="-15" cy="1" r="5" fill="${dark ? '#0d1017' : '#ffffff'}" stroke="${wheel}" stroke-width="2.4"/>
            <circle cx="0" cy="1" r="5" fill="${dark ? '#0d1017' : '#ffffff'}" stroke="${wheel}" stroke-width="2.4"/>
            <circle cx="15" cy="1" r="5" fill="${dark ? '#0d1017' : '#ffffff'}" stroke="${wheel}" stroke-width="2.4"/>
        </g>
    `
}

// ---------------------------------------------------------------------------
// Bespoke Technical Vector Diagrams (100% Plain German, Zero Code Jargon)
// ---------------------------------------------------------------------------

function plus2EquationSVG() {
    return `
        <svg viewBox="0 0 740 340" width="100%" height="auto" role="img" aria-label="Warum +2: Akku minus 1 plus Rückweg plus 1 gleich 2 Spielraum verloren; Umkehr ab Akku kleiner gleich Abstand plus 2">
            <!-- Top accent line & section kicker -->
            <line x1="0" y1="2" x2="740" y2="2" stroke="#f07b3a" stroke-width="3"/>
            <text x="0" y="34" font-family="Barlow, sans-serif" font-weight="700" font-size="15" letter-spacing="1.8" fill="#868fa3">WARUM „+2“? · 1 SCHRITT WEG KOSTET 2 SPIELRAUM</text>

            <!-- Box 1: Akku -1 -->
            <rect x="0" y="64" width="214" height="118" fill="rgba(240,123,58,0.13)" stroke="#f07b3a" stroke-width="1.8"/>
            <text x="107" y="114" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="30" fill="#f07b3a">Akku −1</text>
            <text x="107" y="148" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" fill="#c5cbd8">Energie für 1 Schritt</text>

            <text x="232" y="131" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="28" fill="#868fa3">+</text>

            <!-- Box 2: Rückweg +1 -->
            <rect x="250" y="64" width="222" height="118" fill="rgba(109,160,239,0.13)" stroke="#6da0ef" stroke-width="1.8"/>
            <text x="361" y="114" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="30" fill="#6da0ef">Rückweg +1</text>
            <text x="361" y="148" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" fill="#c5cbd8">1 Schritt länger zurück</text>

            <text x="490" y="131" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="28" fill="#868fa3">=</text>

            <!-- Box 3: 2 Spielraum -->
            <rect x="508" y="64" width="232" height="118" fill="rgba(240,123,58,0.20)" stroke="#f07b3a" stroke-width="2.2"/>
            <text x="624" y="114" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="30" fill="#f5f7fb">2 Spielraum</text>
            <text x="624" y="148" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" fill="#f07b3a">auf einmal verloren</text>

            <!-- Rule callout box -->
            <rect x="0" y="212" width="740" height="112" fill="#141923" stroke="rgba(95,209,148,0.34)" stroke-width="1.6"/>
            <rect x="0" y="212" width="5" height="112" fill="#5fd194"/>
            <text x="372" y="258" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="27" fill="#f5f7fb">Umkehr ab Akku ≤ Abstand + 2</text>
            <text x="372" y="294" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="17.5" fill="#c5cbd8">
                → immer mindestens <tspan font-weight="700" fill="#5fd194">1 Reserve</tspan> bei Ankunft an der Basis
            </text>
        </svg>
    `
}

function plus2CompareSVG() {
    return `
        <svg viewBox="0 0 740 340" width="100%" height="auto" role="img" aria-label="Vergleich beim Start: Startakku 3 erreicht 1 Reserve, Startakku 2 hätte 0 Reserve und bleibt an der Basis">
            <!-- Top accent line & section kicker -->
            <line x1="0" y1="2" x2="740" y2="2" stroke="#f07b3a" stroke-width="3"/>
            <text x="0" y="34" font-family="Barlow, sans-serif" font-weight="700" font-size="15" letter-spacing="1.8" fill="#868fa3">VERGLEICH BEIM START (1 SCHRITT WEG → ZURÜCK)</text>

            <!-- Card A: Startakku 3 (OK) -->
            <rect x="0" y="64" width="740" height="122" fill="#141923" stroke="rgba(95,209,148,0.36)" stroke-width="1.6"/>
            <rect x="0" y="64" width="5" height="122" fill="#5fd194"/>
            <text x="24" y="118" font-family="Barlow, sans-serif" font-weight="700" font-size="23" fill="#f5f7fb">Startakku 3</text>
            <text x="24" y="146" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#5fd194">OK · startet</text>

            <rect x="166" y="88" width="162" height="74" fill="rgba(245,247,251,0.04)" stroke="rgba(245,247,251,0.18)" stroke-width="1.4"/>
            <text x="247" y="117" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="17" fill="#f5f7fb">Start</text>
            <text x="247" y="143" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13.5" fill="#c5cbd8">Akku 3 · Abst. 0</text>

            <text x="343" y="131" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#868fa3">→</text>

            <rect x="358" y="88" width="174" height="74" fill="rgba(240,123,58,0.12)" stroke="#f07b3a" stroke-width="1.6"/>
            <text x="445" y="117" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="17" fill="#f07b3a">1 Schritt weg</text>
            <text x="445" y="143" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13.5" fill="#f5f7fb">Akku 2 · Abst. 1</text>

            <text x="547" y="131" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#5fd194">→</text>

            <rect x="562" y="88" width="160" height="74" fill="rgba(95,209,148,0.17)" stroke="#5fd194" stroke-width="1.9"/>
            <text x="642" y="117" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="18" fill="#5fd194">1 Reserve ✓</text>
            <text x="642" y="143" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14" fill="#f5f7fb">sicher an Basis</text>

            <!-- Card B: Startakku 2 (Too tight) -->
            <rect x="0" y="202" width="740" height="122" fill="#141923" stroke="rgba(242,108,99,0.36)" stroke-width="1.6"/>
            <rect x="0" y="202" width="5" height="122" fill="#f26c63"/>
            <text x="24" y="256" font-family="Barlow, sans-serif" font-weight="700" font-size="23" fill="#f5f7fb">Startakku 2</text>
            <text x="24" y="284" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#f26c63">zu knapp</text>

            <rect x="166" y="226" width="162" height="74" fill="rgba(245,247,251,0.04)" stroke="rgba(245,247,251,0.18)" stroke-width="1.4"/>
            <text x="247" y="255" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="17" fill="#f5f7fb">Start</text>
            <text x="247" y="281" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13.5" fill="#c5cbd8">Akku 2 · Abst. 0</text>

            <text x="343" y="269" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#868fa3">→</text>

            <rect x="358" y="226" width="174" height="74" fill="rgba(240,123,58,0.10)" stroke="rgba(240,123,58,0.65)" stroke-width="1.5"/>
            <text x="445" y="255" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="17" fill="#f07b3a">1 Schritt weg</text>
            <text x="445" y="281" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13.5" fill="#f5f7fb">Akku 1 · Abst. 1</text>

            <text x="547" y="269" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="18" fill="#f26c63">→</text>

            <rect x="562" y="226" width="160" height="74" fill="rgba(242,108,99,0.10)" stroke="#f26c63" stroke-width="1.7" stroke-dasharray="5 4"/>
            <text x="642" y="255" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="18" fill="#f26c63">0 Reserve ✕</text>
            <text x="642" y="281" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14" fill="#c5cbd8">bleibt an Basis</text>
        </svg>
    `
}

function missionStorySVG() {
    const x0 = 216
    const dx = 236
    const yBase = 398
    const dy = 96
    const tx = (t) => x0 + t * dx
    const fy = (d) => yBase - d * dy

    const steps = [
        { t: 0, d: 0, b: 6, color: '#868fa3' },
        { t: 1, d: 0, b: 6, color: '#f07b3a' },
        { t: 2, d: 1, b: 5, color: '#f07b3a' },
        { t: 3, d: 2, b: 4, color: '#6da0ef' },
        { t: 4, d: 1, b: 3, color: '#6da0ef' },
        { t: 5, d: 0, b: 2, color: '#5fd194' },
    ]

    return `
        <svg class="traj-svg" viewBox="0 0 1720 536" role="img" aria-label="Typischer Ablauf mit Startakku 6">
            <!-- Phase bar top -->
            <line x1="${tx(0)}" y1="42" x2="${tx(1) - 10}" y2="42" stroke="#868fa3" stroke-width="3.5"/>
            <text x="${(tx(0) + tx(1)) / 2 - 5}" y="24" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="15" letter-spacing="1.2" fill="#868fa3">WARTET AUF SIGNAL</text>

            <line x1="${tx(1)}" y1="42" x2="${tx(3) - 10}" y2="42" stroke="#f07b3a" stroke-width="3.5"/>
            <text x="${(tx(1) + tx(3)) / 2 - 5}" y="24" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" letter-spacing="1.2" fill="#f07b3a">FREIE FAHRT</text>

            <line x1="${tx(3)}" y1="42" x2="${tx(5) - 10}" y2="42" stroke="#6da0ef" stroke-width="3.5"/>
            <text x="${(tx(3) + tx(5)) / 2 - 5}" y="24" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" letter-spacing="1.2" fill="#6da0ef">AUTO-RÜCKFAHRT</text>

            <line x1="${tx(5)}" y1="42" x2="${tx(5) + 170}" y2="42" stroke="#5fd194" stroke-width="3.5"/>
            <text x="${tx(5) + 85}" y="24" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" letter-spacing="1.2" fill="#5fd194">ZIEL ERREICHT</text>

            ${[0, 1, 2, 3].map((d) => `
                <line x1="${x0}" y1="${fy(d)}" x2="${tx(5) + 170}" y2="${fy(d)}"
                      stroke="${d === 0 ? 'rgba(245,247,251,0.24)' : 'rgba(245,247,251,0.08)'}"
                      stroke-width="${d === 0 ? 1.5 : 1}"/>
                <text x="${x0 - 22}" y="${fy(d) + 5}" text-anchor="end"
                      font-family="DM Sans, sans-serif" font-size="16"
                      fill="${d === 0 ? '#f5f7fb' : '#868fa3'}" font-weight="${d === 0 ? 600 : 400}">
                    ${d === 0 ? 'Abstand 0 · Basis' : `Abstand ${d}`}
                </text>
            `).join('')}

            ${steps.map((s) => `
                <line x1="${tx(s.t)}" y1="${fy(3)}" x2="${tx(s.t)}" y2="${yBase + 10}"
                      stroke="${s.t === 3 || s.t === 5 ? 'rgba(245,247,251,0.22)' : 'rgba(245,247,251,0.07)'}"
                      stroke-width="1" stroke-dasharray="4 5"/>
                <text x="${tx(s.t)}" y="${yBase + 36}" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-size="16" font-weight="600"
                      fill="${s.t === 3 ? '#6da0ef' : s.t === 5 ? '#5fd194' : '#c5cbd8'}">${s.t} s</text>
                <text x="${tx(s.t)}" y="${yBase + 62}" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-size="15" fill="#868fa3">Akku ${s.b}</text>
            `).join('')}

            <polygon points="${tx(1)},${yBase} ${tx(3)},${fy(2)} ${tx(5)},${yBase}" fill="rgba(240,123,58,0.08)"/>

            <line x1="${tx(0)}" y1="${fy(0)}" x2="${tx(1)}" y2="${fy(0)}" stroke="#868fa3" stroke-width="4.5"/>
            <polyline points="${tx(1)},${fy(0)} ${tx(2)},${fy(1)} ${tx(3)},${fy(2)}" fill="none" stroke="#f07b3a" stroke-width="4.5"/>
            <polyline points="${tx(3)},${fy(2)} ${tx(4)},${fy(1)} ${tx(5)},${fy(0)}" fill="none" stroke="#6da0ef" stroke-width="4.5"/>
            <line x1="${tx(5)}" y1="${fy(0)}" x2="${tx(5) + 170}" y2="${fy(0)}" stroke="#5fd194" stroke-width="4.5"/>

            ${roverGlyph(tx(2) - 12, fy(1) - 42, { scale: 1.05, flip: false, dark: true })}
            ${roverGlyph(tx(4) + 14, fy(1) - 42, { scale: 1.05, flip: true, dark: true })}

            ${steps.map((s) => `
                <circle cx="${tx(s.t)}" cy="${fy(s.d)}" r="${s.t === 3 || s.t === 5 ? 9.5 : 7.5}"
                        fill="${s.color}" stroke="#0d1017" stroke-width="2.5"/>
            `).join('')}

            <!-- Clean aligned bottom callouts -->
            <line x1="${tx(0)}" y1="${yBase + 72}" x2="${tx(0)}" y2="${yBase + 88}" stroke="rgba(197,203,216,0.45)" stroke-width="1.5"/>
            <text x="${tx(0)}" y="${yBase + 108}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" font-weight="600" fill="#c5cbd8">
                Noch kein Signal
            </text>
            <text x="${tx(0)}" y="${yBase + 130}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#868fa3">
                Rover bleibt stehen
            </text>

            <line x1="${tx(1)}" y1="${yBase + 72}" x2="${tx(1)}" y2="${yBase + 88}" stroke="rgba(240,123,58,0.65)" stroke-width="1.5"/>
            <text x="${tx(1)}" y="${yBase + 108}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" font-weight="600" fill="#f07b3a">
                1. Heartbeat
            </text>
            <text x="${tx(1)}" y="${yBase + 130}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#c5cbd8">
                Fahrer fährt frei los
            </text>

            <rect x="${tx(3) - 200}" y="${fy(2) - 86}" width="400" height="62" fill="#151a24" stroke="#6da0ef" stroke-width="1.8"/>
            <text x="${tx(3)}" y="${fy(2) - 58}" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="18" fill="#6da0ef">
                Akku (4) ≤ Abstand (2) + 2
            </text>
            <text x="${tx(3)}" y="${fy(2) - 36}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#f5f7fb">
                Steuerung übernimmt · Fahrer ignoriert
            </text>

            <line x1="${tx(5)}" y1="${yBase + 72}" x2="${tx(5)}" y2="${yBase + 88}" stroke="rgba(95,209,148,0.65)" stroke-width="1.5"/>
            <text x="${tx(5)}" y="${yBase + 108}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16.5" font-weight="600" fill="#5fd194">
                Mission erfüllt · Reserve 2
            </text>
            <text x="${tx(5)}" y="${yBase + 130}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#868fa3">
                dauerhaft angehalten
            </text>
        </svg>
    `
}

function heartbeatTimelineSVG() {
    // Plain-German 3-track Heartbeat timeline (Zero S6/S7/S8, zero wd/OPERATIONAL jargon)
    const ticks = [0, 1, 2, 3, 4]
    const x0 = 430
    const dx = 220
    const tx = (t) => x0 + t * dx

    const rows = [
        {
            y: 120,
            id: '2 s PAUSE · ERLAUBT',
            title: '1 Signal fehlt',
            outcome: 'Fährt weiter',
            outcomeSub: '1 Aussetzer toleriert',
            tone: '#5fd194',
            nodes: [
                { t: 0, kind: 'hb', top: 'Signal ✓', bot: '0 s' },
                { t: 1, kind: 'miss', top: 'fehlt', bot: '1 s ohne Signal' },
                { t: 2, kind: 'hb', top: 'Signal ✓', bot: '2 s → zurückgesetzt' },
                { t: 3, kind: 'hb', top: 'Signal ✓', bot: 'normal' },
                { t: 4, kind: 'hb', top: 'Signal ✓', bot: 'normal' },
            ],
            gap: { from: 0, to: 2, label: '2 s (toleriert)', color: '#5fd194' },
        },
        {
            y: 300,
            id: 'GENAU 3 s · GRENZE',
            title: '2 Signale fehlen',
            outcome: 'Not-Halt',
            outcomeSub: 'Signal bei 3 s zu spät',
            tone: '#f07b3a',
            nodes: [
                { t: 0, kind: 'hb', top: 'Signal ✓', bot: '0 s' },
                { t: 1, kind: 'miss', top: 'fehlt', bot: '1 s' },
                { t: 2, kind: 'miss', top: 'fehlt', bot: '2 s' },
                { t: 3, kind: 'stop', top: 'Signal zu spät!', bot: '3 s → Stopp' },
                { t: 4, kind: 'ignored', top: 'Signal ignoriert', bot: 'bleibt Stopp' },
            ],
            gap: { from: 0, to: 3, label: '3 s → Not-Halt', color: '#f07b3a' },
        },
        {
            y: 480,
            id: '4 s & DAUERAUSFALL',
            title: 'Späteres / kein Signal',
            titleSub: 'ab Start oder auf Rückfahrt',
            outcome: 'Kein Neustart',
            outcomeSub: 'Bleibt dauerhaft gesperrt',
            tone: '#f26c63',
            nodes: [
                { t: 0, kind: 'hb', top: 'Signal ✓', bot: '0 s' },
                { t: 1, kind: 'miss', top: 'fehlt', bot: '1 s' },
                { t: 2, kind: 'miss', top: 'fehlt', bot: '2 s' },
                { t: 3, kind: 'stop', top: 'fehlt', bot: '3 s → Stopp' },
                { t: 4, kind: 'ignored', top: 'Signal ignoriert', bot: 'dauerhaft Stopp' },
            ],
            gap: { from: 0, to: 3, label: '3 s → Not-Halt', color: '#f26c63' },
        },
    ]

    return `
        <svg viewBox="0 0 1720 560" width="100%" height="auto" role="img" aria-label="3-Sekunden-Heartbeat-Zeitstrahl">
            ${ticks.map((t) => `
                <text x="${tx(t)}" y="34" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-weight="600" font-size="17"
                      fill="${t === 3 ? '#f07b3a' : '#868fa3'}">${t === 0 ? 'letztes Signal' : `+${t} s`}</text>
                <line x1="${tx(t)}" y1="48" x2="${tx(t)}" y2="538"
                      stroke="${t === 3 ? 'rgba(240,123,58,0.28)' : 'rgba(245,247,251,0.08)'}"
                      stroke-width="${t === 3 ? 1.5 : 1}" stroke-dasharray="4 5"/>
            `).join('')}

            ${rows.map((r) => `
                <g>
                    <line x1="16" y1="${r.y - 42}" x2="16" y2="${r.y + 42}" stroke="${r.tone}" stroke-width="3.5"/>
                    <text x="36" y="${r.titleSub ? r.y - 22 : r.y - 16}" font-family="Barlow, sans-serif" font-weight="700" font-size="14" letter-spacing="1.4" fill="${r.tone}">${r.id}</text>
                    <text x="36" y="${r.titleSub ? r.y + 8 : r.y + 16}" font-family="Barlow, sans-serif" font-weight="700" font-size="25" fill="#f5f7fb">${r.title}</text>
                    ${r.titleSub ? `<text x="36" y="${r.y + 32}" font-family="DM Sans, sans-serif" font-size="14.5" fill="#868fa3">${r.titleSub}</text>` : ''}

                    <line x1="${tx(0)}" y1="${r.y}" x2="${tx(4)}" y2="${r.y}" stroke="rgba(245,247,251,0.22)" stroke-width="2.5"/>
                    <line x1="${tx(r.gap.from)}" y1="${r.y}" x2="${tx(r.gap.to)}" y2="${r.y}" stroke="${r.gap.color}" stroke-width="4"/>
                    <text x="${(tx(r.gap.from) + tx(r.gap.to)) / 2}" y="${r.y - 52}" text-anchor="middle"
                          font-family="DM Sans, sans-serif" font-size="15" font-weight="600" fill="${r.gap.color}">
                        ${r.gap.label}
                    </text>

                    ${r.nodes.map((n) => {
                        const cx = tx(n.t)
                        const isHb = n.kind === 'hb'
                        const isMiss = n.kind === 'miss'
                        const isStop = n.kind === 'stop'
                        const fill = isHb ? '#5fd194' : isStop ? '#f26c63' : '#0d1017'
                        const stroke = isHb ? '#5fd194' : isStop ? '#f26c63' : isMiss ? '#868fa3' : '#5d667a'
                        const topColor = isHb ? '#5fd194' : isStop ? '#f26c63' : '#868fa3'
                        return `
                            <g>
                                <circle cx="${cx}" cy="${r.y}" r="${isStop ? 13 : 10}"
                                        fill="${fill}" stroke="${stroke}" stroke-width="2.6"
                                        ${isMiss ? 'stroke-dasharray="4 3"' : ''}/>
                                ${isStop ? `<line x1="${cx - 5}" y1="${r.y - 5}" x2="${cx + 5}" y2="${r.y + 5}" stroke="#0d1017" stroke-width="2.6"/><line x1="${cx + 5}" y1="${r.y - 5}" x2="${cx - 5}" y2="${r.y + 5}" stroke="#0d1017" stroke-width="2.6"/>` : ''}
                                <text x="${cx}" y="${r.y - 20}" text-anchor="middle"
                                      font-family="DM Sans, sans-serif" font-weight="${isStop || isHb ? 600 : 400}" font-size="15.5"
                                      fill="${topColor}">${n.top}</text>
                                <text x="${cx}" y="${r.y + 34}" text-anchor="middle"
                                      font-family="DM Sans, sans-serif" font-size="14"
                                      fill="${isStop ? '#f5f7fb' : '#868fa3'}">${n.bot}</text>
                            </g>
                        `
                    }).join('')}

                    <line x1="1432" y1="${r.y - 34}" x2="1432" y2="${r.y + 34}" stroke="rgba(245,247,251,0.14)" stroke-width="1.5"/>
                    <text x="1458" y="${r.y - 2}" font-family="Barlow, sans-serif" font-weight="700" font-size="25" fill="${r.tone}">${r.outcome}</text>
                    <text x="1458" y="${r.y + 26}" font-family="DM Sans, sans-serif" font-size="15.5" fill="#c5cbd8">${r.outcomeSub}</text>
                </g>
            `).join('')}
        </svg>
    `
}

function architectureSVG() {
    // Plain-German Architecture Diagram (Zero variable names, zero code syntax)
    return `
        <svg viewBox="0 0 1720 545" width="100%" height="auto" role="img" aria-label="Systemarchitektur mit Fahrer, zwei getrennten Steuerungen und Not-Aus-Vorrang">
            <defs>
                <marker id="arr-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#0f131c"/>
                </marker>
                <marker id="arr-copper" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c54f12"/>
                </marker>
                <marker id="arr-steel" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#2b5797"/>
                </marker>
                <marker id="arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#646c7f"/>
                </marker>
            </defs>

            <!-- LEFT: SENSOREN -->
            <g>
                <rect x="20" y="18" width="330" height="366" fill="#f5f6f8" stroke="rgba(13,16,23,0.14)" stroke-width="1.5"/>
                <line x1="20" y1="18" x2="350" y2="18" stroke="#0f131c" stroke-width="3"/>
                <text x="44" y="52" font-family="Barlow, sans-serif" font-weight="700" font-size="16" letter-spacing="2.2" fill="#0f131c">SENSOREN</text>

                <rect x="44" y="78" width="282" height="76" fill="#ffffff" stroke="rgba(13,16,23,0.16)" stroke-width="1.2"/>
                <text x="64" y="110" font-family="Barlow, sans-serif" font-weight="700" font-size="21" fill="#0f131c">Abstand zur Basis</text>
                <text x="64" y="136" font-family="DM Sans, sans-serif" font-size="15" fill="#646c7f">0 bis 4 Einheiten erlaubt</text>

                <rect x="44" y="172" width="282" height="76" fill="#ffffff" stroke="rgba(13,16,23,0.16)" stroke-width="1.2"/>
                <text x="64" y="204" font-family="Barlow, sans-serif" font-weight="700" font-size="21" fill="#0f131c">Akkustand</text>
                <text x="64" y="230" font-family="DM Sans, sans-serif" font-size="15" fill="#646c7f">0 bis 100 Einheiten</text>

                <rect x="44" y="266" width="282" height="92" fill="#ffffff" stroke="#c54f12" stroke-width="1.6"/>
                <line x1="44" y1="266" x2="44" y2="358" stroke="#c54f12" stroke-width="4.5"/>
                <text x="64" y="301" font-family="Barlow, sans-serif" font-weight="700" font-size="21" fill="#0f131c">Heartbeat</text>
                <text x="64" y="330" font-family="DM Sans, sans-serif" font-size="15" font-weight="600" fill="#c54f12">1× pro Sekunde (Lebenszeichen)</text>
            </g>

            <!-- BOTTOM-LEFT: FAHRER -->
            <g>
                <rect x="20" y="424" width="330" height="84" fill="#ffffff" stroke="#2b5797" stroke-width="1.8"/>
                <line x1="20" y1="424" x2="20" y2="508" stroke="#2b5797" stroke-width="5"/>
                <text x="44" y="458" font-family="Barlow, sans-serif" font-weight="700" font-size="21" fill="#0f131c">Fahrer</text>
                <text x="44" y="486" font-family="DM Sans, sans-serif" font-size="15" fill="#2b5797">Gas, Bremse, Lenkung (freie Fahrt)</text>
            </g>

            <!-- CENTER: STEUERUNG -->
            <g>
                <rect x="510" y="18" width="710" height="398" fill="#ffffff" stroke="#0f131c" stroke-width="1.6" stroke-dasharray="7 5"/>
                <rect x="510" y="18" width="710" height="44" fill="#0d1017"/>
                <text x="536" y="46" font-family="Barlow, sans-serif" font-weight="700" font-size="16" letter-spacing="2.2" fill="#f5f7fb">STEUERUNG · 1-SEKUNDEN-TAKT</text>

                <!-- Mission -->
                <rect x="546" y="88" width="350" height="122" fill="#0d1017"/>
                <line x1="546" y1="88" x2="896" y2="88" stroke="#6da0ef" stroke-width="4"/>
                <text x="572" y="130" font-family="Barlow, sans-serif" font-weight="700" font-size="24" fill="#f5f7fb">Missionssteuerung</text>
                <text x="572" y="160" font-family="DM Sans, sans-serif" font-weight="500" font-size="16.5" fill="#6da0ef">„Freie Fahrt oder Rückkehr?“</text>
                <text x="572" y="188" font-family="DM Sans, sans-serif" font-size="14.5" fill="#868fa3">Prüft Akku &amp; Abstand · 4 Zustände</text>

                <!-- Isolation -->
                <line x1="546" y1="234" x2="896" y2="234" stroke="rgba(13,16,23,0.16)" stroke-width="1" stroke-dasharray="4 4"/>
                <rect x="606" y="220" width="230" height="26" fill="#ffffff"/>
                <text x="721" y="238" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14" fill="#646c7f">bewusst getrennt</text>

                <!-- Safety -->
                <rect x="546" y="262" width="350" height="124" fill="#0d1017"/>
                <line x1="546" y1="262" x2="896" y2="262" stroke="#f07b3a" stroke-width="4"/>
                <text x="572" y="304" font-family="Barlow, sans-serif" font-weight="700" font-size="24" fill="#f5f7fb">Sicherheitssteuerung</text>
                <text x="572" y="334" font-family="DM Sans, sans-serif" font-weight="500" font-size="16.5" fill="#f07b3a">„Lebt das Sensorsystem?“</text>
                <text x="572" y="362" font-family="DM Sans, sans-serif" font-size="14.5" fill="#868fa3">Zählt bis 3 s · 3 Zustände</text>

                <!-- Priority switch -->
                <rect x="992" y="136" width="204" height="202" fill="#f5f6f8" stroke="#c54f12" stroke-width="2"/>
                <line x1="992" y1="136" x2="1196" y2="136" stroke="#c54f12" stroke-width="5"/>
                <text x="1094" y="184" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="800" font-size="23" fill="#0f131c">Vorrang-Regel</text>
                <text x="1094" y="212" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="600" fill="#c54f12">Not-Aus-Schalter</text>
                <line x1="1024" y1="234" x2="1164" y2="234" stroke="rgba(13,16,23,0.14)" stroke-width="1"/>
                <text x="1094" y="264" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15.5" fill="#363c4b">Freigabe → Wunsch</text>
                <text x="1094" y="292" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" font-weight="700" fill="#c54f12">Sonst → Stopp</text>
                <text x="1094" y="322" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="13.5" fill="#646c7f">immer aktiv</text>
            </g>

            <!-- RIGHT: ANTRIEB & UMGEBUNG -->
            <g>
                <rect x="1376" y="88" width="324" height="298" fill="#ffffff" stroke="#0f131c" stroke-width="2"/>
                <line x1="1376" y1="88" x2="1700" y2="88" stroke="#0f131c" stroke-width="5"/>
                <text x="1402" y="124" font-family="Barlow, sans-serif" font-weight="700" font-size="16" letter-spacing="2.2" fill="#646c7f">ANTRIEB &amp; UMGEBUNG</text>

                ${roverGlyph(1538, 214, { scale: 1.5, flip: false, dark: false })}

                <text x="1538" y="274" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="24" fill="#0f131c">Rover-Antrieb</text>
                <text x="1538" y="306" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" font-weight="600" fill="#363c4b">Freie Fahrt · Rückfahrt · Stopp</text>
                <text x="1538" y="338" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#646c7f">Führt Befehl 1 Sekunde aus</text>
            </g>

            <!-- ARROWS -->
            <line x1="326" y1="116" x2="536" y2="116" stroke="#0f131c" stroke-width="2" marker-end="url(#arr-ink)"/>
            <text x="430" y="106" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" font-weight="500" fill="#0f131c">Abstand</text>

            <path d="M 326 210 L 420 210 L 420 162 L 536 162" fill="none" stroke="#0f131c" stroke-width="2" marker-end="url(#arr-ink)"/>
            <text x="378" y="198" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" font-weight="500" fill="#0f131c">Akku</text>

            <line x1="326" y1="312" x2="536" y2="312" stroke="#c54f12" stroke-width="2.4" marker-end="url(#arr-copper)"/>
            <text x="430" y="300" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" font-weight="600" fill="#c54f12">Heartbeat</text>

            <path d="M 896 148 L 946 148 L 946 202 L 982 202" fill="none" stroke="#0f131c" stroke-width="2" marker-end="url(#arr-ink)"/>
            <text x="945" y="134" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#0f131c">Wunsch</text>

            <path d="M 896 324 L 946 324 L 946 274 L 982 274" fill="none" stroke="#c54f12" stroke-width="2.4" marker-end="url(#arr-copper)"/>
            <text x="945" y="352" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#c54f12">Freigabe</text>

            <line x1="1196" y1="236" x2="1366" y2="236" stroke="#0f131c" stroke-width="2.6" marker-end="url(#arr-ink)"/>
            <text x="1285" y="220" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="600" fill="#0f131c">Fahrbefehl</text>

            <!-- Driver to Drive -->
            <path d="M 350 466 L 1478 466 L 1478 396" fill="none" stroke="#2b5797" stroke-width="2" marker-end="url(#arr-steel)"/>
            <rect x="740" y="450" width="340" height="28" fill="#ffffff"/>
            <text x="910" y="470" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="600" fill="#2b5797">
                Fahreingaben (nur bei freier Fahrt aktiv)
            </text>

            <!-- Feedback loop -->
            <path d="M 1598 386 L 1598 524 L 418 524 L 418 366 L 360 366" fill="none" stroke="#646c7f" stroke-width="1.8" stroke-dasharray="7 5" marker-end="url(#arr-muted)"/>
            <rect x="768" y="508" width="444" height="30" fill="#ffffff"/>
            <text x="990" y="528" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="500" fill="#363c4b">
                Rückwirkung: neuer Abstand &amp; verbrauchter Akku
            </text>
        </svg>
    `
}

function statechartsSVG() {
    // Plain-German Statecharts — zero variable names, zero code syntax!
    return `
        <svg viewBox="0 0 1720 600" width="100%" height="auto" role="img" aria-label="Statecharts für Missions- und Sicherheitssteuerung in Klartext">
            <defs>
                <marker id="arr-light" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c5cbd8"/>
                </marker>
                <marker id="arr-steel" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#6da0ef"/>
                </marker>
                <marker id="arr-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#5fd194"/>
                </marker>
                <marker id="arr-crimson" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#f26c63"/>
                </marker>
                <marker id="arr-copper-d" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#f07b3a"/>
                </marker>
            </defs>

            <line x1="844" y1="16" x2="844" y2="584" stroke="rgba(245,247,251,0.14)" stroke-width="1.5"/>

            <!-- ==================== LEFT: MISSIONSSTEUERUNG ==================== -->
            <g>
                <text x="16" y="42" font-family="Barlow, sans-serif" font-weight="700" font-size="26" fill="#f5f7fb">Missionssteuerung</text>
                <text x="808" y="42" text-anchor="end" font-family="DM Sans, sans-serif" font-size="15" fill="#6da0ef">4 Zustände · Einbahnstraße</text>
                <line x1="16" y1="58" x2="808" y2="58" stroke="#6da0ef" stroke-width="2"/>

                <circle cx="32" cy="148" r="8" fill="#f5f7fb"/>
                <line x1="40" y1="148" x2="82" y2="148" stroke="#c5cbd8" stroke-width="2" marker-end="url(#arr-light)"/>

                <!-- Bereit -->
                <rect x="92" y="108" width="196" height="80" fill="#151a24" stroke="#868fa3" stroke-width="2"/>
                <text x="190" y="144" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#f5f7fb">Bereit</text>
                <text x="190" y="169" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#868fa3">Wunsch: Stopp</text>

                <!-- Bereit -> Freie Fahrt -->
                <line x1="288" y1="148" x2="572" y2="148" stroke="#6da0ef" stroke-width="2.4" marker-end="url(#arr-steel)"/>
                <text x="430" y="130" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15.5" fill="#f5f7fb">Genug Akku (≥ 3)</text>
                <text x="430" y="172" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#6da0ef">→ Freie Fahrt</text>

                <!-- Freie Fahrt -->
                <rect x="582" y="108" width="224" height="80" fill="#151a24" stroke="#f07b3a" stroke-width="2.4"/>
                <text x="694" y="144" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#f07b3a">Freie Fahrt</text>
                <text x="694" y="169" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Fahrer steuert frei</text>

                <!-- Freie Fahrt -> Rückfahrt -->
                <line x1="694" y1="188" x2="694" y2="412" stroke="#f07b3a" stroke-width="2.4" marker-end="url(#arr-copper-d)"/>
                <rect x="444" y="264" width="356" height="68" fill="#0d1017"/>
                <text x="622" y="290" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15.5" fill="#f5f7fb">Akku ≤ Abstand + 2 oder Rand 4</text>
                <text x="622" y="316" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#f07b3a">→ Automatische Rückfahrt</text>

                <!-- Rückfahrt -->
                <rect x="582" y="422" width="224" height="80" fill="#151a24" stroke="#6da0ef" stroke-width="2.4"/>
                <text x="694" y="458" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#6da0ef">Rückfahrt</text>
                <text x="694" y="483" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Fahrer ignoriert</text>

                <!-- Rückfahrt -> Fertig -->
                <line x1="582" y1="462" x2="306" y2="462" stroke="#5fd194" stroke-width="2.4" marker-end="url(#arr-sage)"/>
                <text x="444" y="444" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15.5" fill="#f5f7fb">Basis erreicht (Abstand 0)</text>
                <text x="444" y="486" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#5fd194">→ Stopp</text>

                <!-- Fertig -->
                <rect x="86" y="416" width="210" height="92" fill="none" stroke="#5fd194" stroke-width="1.4"/>
                <rect x="92" y="422" width="198" height="80" fill="#151a24" stroke="#5fd194" stroke-width="2.4"/>
                <text x="191" y="458" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#5fd194">Fertig</text>
                <text x="191" y="483" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Endzustand · kein Ausgang</text>
            </g>

            <!-- ==================== RIGHT: SICHERHEITSSTEUERUNG ==================== -->
            <g>
                <text x="888" y="42" font-family="Barlow, sans-serif" font-weight="700" font-size="26" fill="#f5f7fb">Sicherheitssteuerung</text>
                <text x="1704" y="42" text-anchor="end" font-family="DM Sans, sans-serif" font-size="15" fill="#f07b3a">3 Zustände · Watchdog (3 s)</text>
                <line x1="888" y1="58" x2="1704" y2="58" stroke="#f07b3a" stroke-width="2"/>

                <circle cx="904" cy="212" r="8" fill="#f5f7fb"/>
                <line x1="912" y1="212" x2="950" y2="212" stroke="#c5cbd8" stroke-width="2" marker-end="url(#arr-light)"/>

                <!-- Gesperrt -->
                <rect x="960" y="170" width="214" height="84" fill="#151a24" stroke="#868fa3" stroke-width="2"/>
                <text x="1067" y="206" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#f5f7fb">Gesperrt</text>
                <text x="1067" y="232" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#868fa3">Keine Freigabe</text>

                <!-- Gesperrt self-loop -->
                <path d="M 1028 170 C 1028 112, 1106 112, 1106 162" fill="none" stroke="#868fa3" stroke-width="1.8" marker-end="url(#arr-light)"/>
                <text x="1067" y="108" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Jede Sekunde: +1 s</text>

                <!-- Gesperrt -> Freigegeben -->
                <line x1="1174" y1="212" x2="1426" y2="212" stroke="#5fd194" stroke-width="2.4" marker-end="url(#arr-sage)"/>
                <text x="1300" y="190" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#f5f7fb">1. Signal vor 3 s</text>
                <text x="1300" y="236" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#5fd194">→ Freigabe aktiv</text>

                <!-- Freigegeben -->
                <rect x="1436" y="170" width="250" height="84" fill="#151a24" stroke="#5fd194" stroke-width="2.4"/>
                <text x="1561" y="206" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#5fd194">Freigegeben</text>
                <text x="1561" y="232" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Fahrt erlaubt</text>

                <!-- Freigegeben self-loop 1 -->
                <path d="M 1498 170 C 1498 108, 1624 108, 1624 162" fill="none" stroke="#5fd194" stroke-width="2" marker-end="url(#arr-sage)"/>
                <text x="1561" y="106" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#5fd194">Signal vor 3 s → Zähler auf 0</text>

                <!-- Freigegeben self-loop 2 -->
                <path d="M 1650 254 C 1696 296, 1696 326, 1622 326 L 1590 326 L 1590 264" fill="none" stroke="#868fa3" stroke-width="1.8" marker-end="url(#arr-light)"/>
                <text x="1632" y="348" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Jede Sekunde: +1 s</text>

                <!-- Gesperrt -> Not-Halt -->
                <path d="M 1067 254 L 1067 472 L 1172 472" fill="none" stroke="#f26c63" stroke-width="2.4" marker-end="url(#arr-crimson)"/>
                <text x="1050" y="378" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="600" font-size="15.5" fill="#f26c63">3 s ohne Signal</text>
                <text x="1050" y="400" text-anchor="end" font-family="DM Sans, sans-serif" font-size="14" fill="#c5cbd8">→ dauerhaft sperren</text>

                <!-- Freigegeben -> Not-Halt -->
                <path d="M 1526 254 L 1526 472 L 1474 472" fill="none" stroke="#f26c63" stroke-width="2.4" marker-end="url(#arr-crimson)"/>
                <text x="1510" y="378" text-anchor="end" font-family="DM Sans, sans-serif" font-weight="600" font-size="15.5" fill="#f26c63">3 s ohne Signal</text>
                <text x="1510" y="400" text-anchor="end" font-family="DM Sans, sans-serif" font-size="14" fill="#c5cbd8">→ Freigabe entziehen</text>

                <!-- Not-Halt -->
                <rect x="1176" y="424" width="290" height="96" fill="none" stroke="#f26c63" stroke-width="1.4"/>
                <rect x="1182" y="430" width="278" height="84" fill="#1e1217" stroke="#f26c63" stroke-width="2.6"/>
                <text x="1321" y="466" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#f26c63">Not-Halt</text>
                <text x="1321" y="492" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" fill="#c5cbd8">Dauerhaft · kein Ausgang</text>
            </g>
        </svg>
    `
}

function uppaalNetworkSVG() {
    // Plain-German 4-Automata UPPAAL Diagram (Zero class/file names)
    return `
        <svg viewBox="0 0 1060 510" width="100%" height="auto" role="img" aria-label="Vier Automaten im UPPAAL-Prüfmodell">
            <defs>
                <marker id="up-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#0f131c"/>
                </marker>
                <marker id="up-copper" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#c54f12"/>
                </marker>
                <marker id="up-steel" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#2b5797"/>
                </marker>
            </defs>

            <!-- LEFT: UMGEBUNG -->
            <rect x="16" y="16" width="460" height="478" fill="#f5f6f8" stroke="rgba(13,16,23,0.16)" stroke-width="1.5"/>
            <line x1="16" y1="16" x2="476" y2="16" stroke="#c54f12" stroke-width="4"/>
            <text x="40" y="52" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" letter-spacing="2" fill="#c54f12">SIMULIERTE UMGEBUNG</text>

            <rect x="40" y="78" width="412" height="172" fill="#ffffff" stroke="#0f131c" stroke-width="1.8"/>
            <line x1="40" y1="78" x2="452" y2="78" stroke="#0f131c" stroke-width="4"/>
            <text x="64" y="114" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#0f131c">Takt &amp; Heartbeat</text>
            <text x="64" y="146" font-family="DM Sans, sans-serif" font-size="16" fill="#363c4b">• 1-Sekunden-Takt &amp; Startakku 0–100</text>
            <text x="64" y="174" font-family="DM Sans, sans-serif" font-size="16" fill="#363c4b">• Probiert jedes Ausfallmuster aus</text>
            <text x="64" y="214" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="600" fill="#c54f12">Unabhängige 3-s-Prüfuhr von außen</text>

            <rect x="40" y="290" width="412" height="178" fill="#ffffff" stroke="#2b5797" stroke-width="1.8"/>
            <line x1="40" y1="290" x2="452" y2="290" stroke="#2b5797" stroke-width="4"/>
            <text x="64" y="326" font-family="Barlow, sans-serif" font-weight="700" font-size="22" fill="#0f131c">Fahrzeug-Physik</text>
            <text x="64" y="358" font-family="DM Sans, sans-serif" font-size="16" fill="#363c4b">• Fahren, Bremsen, Ausrollen &amp; Rückweg</text>
            <text x="64" y="386" font-family="DM Sans, sans-serif" font-size="16" fill="#363c4b">• Bildet sicheres Auf- &amp; Abrunden ab</text>
            <text x="64" y="428" font-family="DM Sans, sans-serif" font-size="15.5" font-weight="600" fill="#2b5797">Abstand bis 5 &amp; Akku bis 0 zulässig</text>

            <!-- RIGHT: STEUERUNG -->
            <rect x="596" y="16" width="448" height="478" fill="#0d1017"/>
            <line x1="596" y1="16" x2="1044" y2="16" stroke="#6da0ef" stroke-width="4"/>
            <text x="622" y="52" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" letter-spacing="2" fill="#6da0ef">STEUERUNG (1:1 STATECHARTS)</text>

            <rect x="622" y="88" width="396" height="158" fill="#151a24" stroke="#6da0ef" stroke-width="2"/>
            <text x="646" y="132" font-family="Barlow, sans-serif" font-weight="700" font-size="23" fill="#f5f7fb">Missionssteuerung</text>
            <text x="646" y="164" font-family="DM Sans, sans-serif" font-size="15.5" fill="#6da0ef">Bereit → Freie Fahrt → Rückfahrt → Fertig</text>
            <text x="646" y="204" font-family="DM Sans, sans-serif" font-size="15" fill="#c5cbd8">Identische Regeln wie im Statechart</text>

            <rect x="622" y="290" width="396" height="158" fill="#151a24" stroke="#f07b3a" stroke-width="2"/>
            <text x="646" y="334" font-family="Barlow, sans-serif" font-weight="700" font-size="23" fill="#f5f7fb">Sicherheitssteuerung</text>
            <text x="646" y="366" font-family="DM Sans, sans-serif" font-size="15.5" fill="#f07b3a">Gesperrt → Freigegeben → Not-Halt</text>
            <text x="646" y="406" font-family="DM Sans, sans-serif" font-size="15" fill="#c5cbd8">Identischer Watchdog wie im Statechart</text>

            <!-- Arrows -->
            <line x1="452" y1="138" x2="612" y2="138" stroke="#c54f12" stroke-width="2.4" marker-end="url(#up-copper)"/>
            <text x="534" y="124" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#c54f12">1-s-Takt</text>

            <line x1="622" y1="192" x2="462" y2="192" stroke="#0f131c" stroke-width="2" marker-end="url(#up-ink)"/>
            <text x="538" y="180" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#0f131c">Wunsch</text>

            <line x1="452" y1="342" x2="612" y2="342" stroke="#2b5797" stroke-width="2.2" marker-end="url(#up-steel)"/>
            <text x="534" y="330" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#2b5797">Akku &amp; Abst.</text>

            <line x1="622" y1="400" x2="462" y2="400" stroke="#c54f12" stroke-width="2.2" marker-end="url(#up-copper)"/>
            <text x="538" y="388" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14.5" font-weight="600" fill="#c54f12">Freigabe</text>

            <line x1="246" y1="250" x2="246" y2="282" stroke="#0f131c" stroke-width="2.2" marker-end="url(#up-ink)"/>
            <text x="262" y="274" font-family="DM Sans, sans-serif" font-size="14" font-weight="600" fill="#0f131c">Fahrbefehl</text>
        </svg>
    `
}

function codegenPipelineSVG() {
    const boxes = [
        {
            x: 0,
            w: 360,
            tag: 'VERIFIZIERTES MODELL',
            title: 'UPPAAL',
            sub: '8 Beweise · 2 Gegenbeispiele',
            accent: '#6da0ef',
        },
        {
            x: 520,
            w: 360,
            tag: 'AUSFÜHRUNGSMODELL',
            title: 'Statecharts',
            sub: 'itemis CREATE · beide Controller',
            accent: '#f07b3a',
        },
        {
            x: 1040,
            w: 330,
            tag: 'GENERIERTER CODE',
            title: 'Python-Steuerung',
            sub: 'unverändert erzeugt',
            accent: '#5fd194',
        },
        {
            x: 1430,
            w: 290,
            tag: 'HANDGESCHRIEBEN',
            title: 'Umgebung',
            sub: 'Vorrang-Regel & Simulator',
            accent: '#868fa3',
        },
    ]

    return `
        <svg viewBox="0 0 1720 215" width="100%" height="auto" role="img" aria-label="Weg vom UPPAAL-Modell über Statecharts zum Python-Code">
            <defs>
                <marker id="mc-arr-copper" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#f07b3a"/>
                </marker>
                <marker id="mc-arr-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#5fd194"/>
                </marker>
            </defs>

            ${boxes.map((b) => `
                <g>
                    <rect x="${b.x}" y="48" width="${b.w}" height="132" fill="#151a24"/>
                    <line x1="${b.x}" y1="48" x2="${b.x + b.w}" y2="48" stroke="${b.accent}" stroke-width="4"/>
                    <text x="${b.x + 24}" y="84" font-family="Barlow, sans-serif" font-weight="700" font-size="13.5" letter-spacing="1.6" fill="${b.accent}">${b.tag}</text>
                    <text x="${b.x + 24}" y="122" font-family="Barlow, sans-serif" font-weight="700" font-size="28" fill="#f5f7fb">${b.title}</text>
                    <text x="${b.x + 24}" y="154" font-family="DM Sans, sans-serif" font-size="16" fill="#c5cbd8">${b.sub}</text>
                </g>
            `).join('')}

            <line x1="366" y1="114" x2="508" y2="114" stroke="#f07b3a" stroke-width="2.6" stroke-dasharray="6 5" marker-end="url(#mc-arr-copper)"/>
            <text x="440" y="30" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="14.5" letter-spacing="1.2" fill="#f07b3a">1:1 ÜBERTRAGEN</text>
            <text x="440" y="96" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#c5cbd8">automatisch</text>
            <text x="440" y="146" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14" fill="#868fa3">abgeglichen</text>

            <line x1="886" y1="114" x2="1028" y2="114" stroke="#5fd194" stroke-width="2.8" marker-end="url(#mc-arr-sage)"/>
            <text x="960" y="30" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="14.5" letter-spacing="1.2" fill="#5fd194">AUTOMATISCH</text>
            <text x="960" y="96" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="15" fill="#c5cbd8">Codegenerator</text>
            <text x="960" y="146" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="14" fill="#868fa3">reproduzierbar</text>

            <text x="1400" y="125" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="36" fill="#f07b3a">+</text>
        </svg>
    `
}

function simNormalChartSVG() {
    const x0 = 96
    const dx = 76
    const y0 = 408
    const yTop = 86
    const tx = (t) => x0 + t * dx
    const vy = (v) => y0 - (v / 10) * (y0 - yTop)

    const distPts = [0, 0, 1, 2, 2, 1, 2, 3, 2, 1, 0]
    const batPts = [10, 10, 9, 8, 8, 7, 6, 5, 4, 3, 2]
    const drvLabels = ['weg', 'weg', 'weg', 'halt', 'hin', 'weg', 'weg', 'weg*', 'weg*', 'weg*', 'weg*']

    const distLine = distPts.map((v, t) => `${tx(t)},${vy(v)}`).join(' ')
    const batLine = batPts.map((v, t) => `${tx(t)},${vy(v)}`).join(' ')

    return `
        <svg viewBox="0 0 1010 510" width="100%" height="auto" role="img" aria-label="Verlauf von Abstand und Akku im Normalbetrieb">
            <line x1="96" y1="30" x2="132" y2="30" stroke="#f07b3a" stroke-width="3.5"/>
            <text x="142" y="35" font-family="DM Sans, sans-serif" font-weight="600" font-size="16" fill="#f5f7fb">Abstand zur Basis</text>

            <line x1="340" y1="30" x2="376" y2="30" stroke="#6da0ef" stroke-width="3.5" stroke-dasharray="7 4"/>
            <text x="386" y="35" font-family="DM Sans, sans-serif" font-weight="600" font-size="16" fill="#6da0ef">Akkustand</text>

            ${[0, 2, 4, 6, 8, 10].map((v) => `
                <line x1="${x0}" y1="${vy(v)}" x2="${tx(10) + 18}" y2="${vy(v)}"
                      stroke="${v === 0 ? 'rgba(245,247,251,0.26)' : 'rgba(245,247,251,0.08)'}" stroke-width="1"/>
                <text x="${x0 - 16}" y="${vy(v) + 5}" text-anchor="end"
                      font-family="DM Sans, sans-serif" font-size="15" fill="#868fa3">${v}</text>
            `).join('')}

            <rect x="${tx(7)}" y="${yTop}" width="${tx(10) - tx(7)}" height="${y0 - yTop}" fill="rgba(109,160,239,0.08)"/>
            <line x1="${tx(7)}" y1="${yTop + 28}" x2="${tx(7)}" y2="${y0}" stroke="#f07b3a" stroke-width="1.6" stroke-dasharray="5 4"/>

            ${distPts.map((_, t) => `
                <text x="${tx(t)}" y="${y0 + 28}" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-size="14.5" font-weight="${t === 7 || t === 10 ? 600 : 400}"
                      fill="${t === 7 ? '#f07b3a' : t === 10 ? '#5fd194' : '#868fa3'}">${t} s</text>
                <text x="${tx(t)}" y="${y0 + 50}" text-anchor="middle"
                      font-family="DM Sans, sans-serif" font-size="12.5"
                      fill="${t >= 7 ? '#5d667a' : '#868fa3'}">${drvLabels[t]}</text>
            `).join('')}
            <text x="${x0}" y="${y0 + 80}" font-family="DM Sans, sans-serif" font-size="14" fill="#868fa3">
                *Fahrer drückt weiter „weg“. Ab Sekunde 7 von der Rückfahrt ignoriert.
            </text>

            <polyline points="${batLine}" fill="none" stroke="#6da0ef" stroke-width="3.2" stroke-dasharray="7 4"/>
            ${batPts.map((v, t) => `<circle cx="${tx(t)}" cy="${vy(v)}" r="4.5" fill="#0d1017" stroke="#6da0ef" stroke-width="2.2"/>`).join('')}

            <polyline points="${distLine}" fill="none" stroke="#f07b3a" stroke-width="3.8"/>
            ${distPts.map((v, t) => `<circle cx="${tx(t)}" cy="${vy(v)}" r="${t === 7 || t === 10 ? 7.5 : 4.8}" fill="${t === 10 ? '#5fd194' : '#f07b3a'}" stroke="#0d1017" stroke-width="2"/>`).join('')}

            <rect x="${tx(7) - 188}" y="${yTop - 20}" width="244" height="48" fill="#151a24" stroke="#f07b3a" stroke-width="1.5"/>
            <text x="${tx(7) - 66}" y="${yTop}" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="15.5" fill="#f07b3a">Sek. 7: 5 ≤ 3 + 2</text>
            <text x="${tx(7) - 66}" y="${yTop + 19}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="13.5" fill="#f5f7fb">Übernahme → Rückfahrt</text>

            <text x="${tx(10) + 14}" y="${vy(2) + 5}" text-anchor="start" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#6da0ef">
                Reserve 2
            </text>
            <text x="${tx(10) + 14}" y="${vy(0) + 5}" text-anchor="start" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#5fd194">
                Mission erfüllt
            </text>
        </svg>
    `
}

function summaryIconSVG(kind) {
    switch (kind) {
        case 'achieved':
            return `
                <svg viewBox="0 0 112 68" width="112" height="68" aria-hidden="true">
                    <line x1="10" y1="56" x2="102" y2="56" stroke="rgba(13,16,23,0.18)" stroke-width="1.5"/>
                    <circle cx="24" cy="34" r="10" fill="none" stroke="#0f131c" stroke-width="2"/>
                    <line x1="34" y1="34" x2="54" y2="34" stroke="#1e7348" stroke-width="2"/>
                    <circle cx="66" cy="34" r="14" fill="rgba(30,115,72,0.1)" stroke="#1e7348" stroke-width="2"/>
                    <polyline points="60,34 64.5,38.5 73,29.5" fill="none" stroke="#1e7348" stroke-width="2.4" stroke-linecap="square"/>
                    <rect x="88" y="20" width="12" height="28" fill="#0f131c"/>
                    <rect x="91" y="25" width="6" height="3" fill="#f07b3a"/>
                    <rect x="91" y="32" width="6" height="3" fill="#5fd194"/>
                </svg>
            `
        case 'bonus':
            return `
                <svg viewBox="0 0 112 68" width="112" height="68" aria-hidden="true">
                    <polygon points="56,12 96,26 56,40 16,26" fill="rgba(197,79,18,0.09)" stroke="#c54f12" stroke-width="2"/>
                    <polyline points="16,26 16,46 56,60 96,46 96,26" fill="none" stroke="#0f131c" stroke-width="2"/>
                    <line x1="56" y1="40" x2="56" y2="60" stroke="#0f131c" stroke-width="1.8"/>
                    <text x="56" y="30" text-anchor="middle" font-family="Barlow, sans-serif" font-size="12" font-weight="700" fill="#c54f12">3D</text>
                </svg>
            `
        case 'limits':
            return `
                <svg viewBox="0 0 112 68" width="112" height="68" aria-hidden="true">
                    <rect x="10" y="14" width="34" height="40" fill="none" stroke="#0f131c" stroke-width="2"/>
                    <text x="27" y="38" text-anchor="middle" font-family="Barlow, sans-serif" font-size="11" font-weight="700" fill="#0f131c">MOD</text>
                    <line x1="56" y1="10" x2="56" y2="58" stroke="#c54f12" stroke-width="1.8" stroke-dasharray="3 3"/>
                    <rect x="68" y="14" width="34" height="40" fill="#f5f6f8" stroke="#646c7f" stroke-width="2"/>
                    <text x="85" y="38" text-anchor="middle" font-family="Barlow, sans-serif" font-size="11" font-weight="700" fill="#363c4b">CODE</text>
                </svg>
            `
        default:
            return ''
    }
}

function closingHorizonSVG() {
    return `
        <svg class="closing__horizon" viewBox="0 0 1920 220" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="0,220 0,164 260,136 520,174 860,118 1180,162 1520,126 1760,152 1920,134 1920,220"
                     fill="#131722"/>
            <polyline points="0,164 260,136 520,174 860,118 1180,162 1520,126 1760,152 1920,134"
                      fill="none" stroke="#f07b3a" stroke-width="1.8" opacity="0.65"/>
            <polygon points="0,220 0,192 420,168 780,196 1240,172 1640,194 1920,178 1920,220"
                     fill="#0f131c"/>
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
            <div class="hero__header">
                <p class="hero__academic">${slide.academicLine}</p>
                <h1 class="hero__title">${slide.titleMain}<em>${slide.titleAccent}</em></h1>
                <p class="hero__subtitle">${slide.subtitle}</p>
                <div class="hero__rule" aria-hidden="true"></div>
                <p class="hero__byline">${slide.byline}</p>
            </div>
        </div>
    `
}

function renderUseCaseIntro(slide) {
    const cards = slide.cards.map((c) => `
        <article class="uc-card">
            <div class="uc-card__top">
                <span class="uc-card__num ${c.num.length > 2 ? 'uc-card__num--label' : ''}">${c.num}</span>
                <span class="uc-card__tag">${c.tag}</span>
            </div>
            <h2 class="uc-card__title">${c.title}</h2>
            <p class="uc-card__text">${c.text}</p>
        </article>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="uc-grid">${cards}</div>
            </div>
        </div>
    `
}

function renderMdeClean(slide) {
    const steps = slide.chain.map((s, idx) => {
        const isLast = idx === slide.chain.length - 1
        return `
            <li class="mde-wide__step">
                <span class="mde-wide__num">${s.num}</span>
                <div class="mde-wide__rail" aria-hidden="true">
                    <span class="mde-wide__dot"></span>
                    <span class="mde-wide__line"></span>
                    ${isLast ? '<svg width="10" height="14" viewBox="0 0 10 14"><polyline points="2,2 8,7 2,12" fill="none" stroke="#c54f12" stroke-width="2.4"/></svg>' : ''}
                </div>
                <div class="mde-wide__body">
                    <span class="mde-wide__stem" aria-hidden="true"></span>
                    <h2 class="mde-wide__label">${s.label}</h2>
                    <p class="mde-wide__desc">${s.desc}</p>
                </div>
            </li>
        `
    }).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="mde-wide-wrap">
                    <ol class="mde-wide">${steps}</ol>
                </div>
            </div>
        </div>
    `
}

function renderHook(slide) {
    const pillars = slide.pillars.map((p) => `
        <article class="hook-pillar">
            <span class="hook-pillar__num">${p.num}</span>
            <h2 class="hook-pillar__title">${p.title}</h2>
            <p class="hook-pillar__text">${p.text}</p>
        </article>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="hook-grid">${pillars}</div>
            </div>
        </div>
    `
}

function renderSplitIdea(slide) {
    const steps = slide.chain.map((s, idx) => `
        <li class="mde-step ${s.done ? 'is-done' : ''}">
            <div class="mde-step__rail">
                <span class="mde-step__dot"></span>
                ${idx < slide.chain.length - 1 ? '<span class="mde-step__line"></span>' : ''}
            </div>
            <span class="mde-step__num">${s.num}</span>
            <h3 class="mde-step__label">${s.label}</h3>
            <p class="mde-step__caption">${s.caption}</p>
        </li>
    `).join('')

    return `
        <div class="split split--34">
            <aside class="split__dark">
                <span class="rail-label">${slide.leftLabel}</span>
                <h2 class="rail-headline">${slide.leftHeadline}</h2>
                <div class="rail-rule" aria-hidden="true"></div>
            </aside>
            <section class="split__light">
                <span class="light-label">${slide.rightLabel}</span>
                <h1 class="slide-head__title">${slide.rightTitle}</h1>
                <p class="light-lead">${slide.rightLead}</p>
                <ol class="mde-chain">${steps}</ol>
            </section>
        </div>
    `
}

function renderAgenda(slide) {
    const steps = slide.items.map((item, idx) => {
        const isLast = idx === slide.items.length - 1
        return `
            <li class="agenda-tl__step ${item.active ? 'is-active' : ''}">
                <span class="agenda-tl__num">${item.num}</span>
                <div class="agenda-tl__rail" aria-hidden="true">
                    <span class="agenda-tl__node"></span>
                    <span class="agenda-tl__seg"></span>
                    ${isLast ? '<svg width="10" height="14" viewBox="0 0 10 14"><polyline points="2,2 8,7 2,12" fill="none" stroke="#0f131c" stroke-width="2.2"/></svg>' : ''}
                </div>
                <div class="agenda-tl__body">
                    <span class="agenda-tl__stem" aria-hidden="true"></span>
                    <h2 class="agenda-tl__title">${item.title}</h2>
                    <p class="agenda-tl__desc">${item.desc}</p>
                </div>
            </li>
        `
    }).join('')

    const overview = slide.overview.map((o) => `
        <li class="agenda-overview__item is-${o.tone}" style="flex:${o.weight}">
            <span class="agenda-overview__bar"></span>
            <p class="agenda-overview__text"><strong>${o.duration}</strong> ${o.label}</p>
        </li>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="agenda-roadmap">
                    <ol class="agenda-tl">${steps}</ol>
                    <ul class="agenda-overview">${overview}</ul>
                </div>
            </div>
        </div>
    `
}

function renderUseCasePlus2(slide) {
    return `
        <div class="mission-stage">
            <header class="mission-stage__head">
                <h1 class="slide-head__title">${slide.title}</h1>
                <p class="slide-head__subtitle">${slide.subtitle}</p>
            </header>
            <div class="plus2-grid plus2-grid--even">
                <div class="plus2-visual">${plus2EquationSVG()}</div>
                <div class="plus2-visual">${plus2CompareSVG()}</div>
            </div>
        </div>
    `
}

function renderMissionStory(slide) {
    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="traj-stage">${missionStorySVG()}</div>
            </div>
        </div>
    `
}

function renderBoundary(slide) {
    const scopes = slide.scopeGroups.map((g) => `
        <div class="scope-group ${g.muted ? 'scope-group--out' : ''}">
            <h3 class="scope-group__title">
                <span class="scope-dot scope-dot--${g.dot}"></span>${g.title}
            </h3>
            <ul class="scope-group__items">
                ${g.items.map((it) => `<li>${it}</li>`).join('')}
            </ul>
        </div>
    `).join('')

    const assumptions = slide.assumptions.map((a) => `
        <li class="clean-list__item">
            <span class="clean-list__key">${a.key}</span>
            <p class="clean-list__val">${a.val}</p>
        </li>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="two-col two-col--asymm">
                    <section>
                        <h2 class="col-kicker col-kicker--accent">${slide.leftTitle}</h2>
                        ${scopes}
                    </section>
                    <section>
                        <h2 class="col-kicker">${slide.rightTitle}</h2>
                        <ul class="clean-list">${assumptions}</ul>
                    </section>
                </div>
            </div>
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
            <ol>
                ${g.rows.map((r) => `
                    <li class="req-row req-row--compact">
                        <span class="req-row__num">${r.num}</span>
                        <p class="req-row__text">${r.text}</p>
                    </li>
                `).join('')}
            </ol>
        </section>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="req-grid req-grid--12">${groups}</div>
            </div>
        </div>
    `
}

function renderHeartbeat(slide) {
    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="hb-wrap">${heartbeatTimelineSVG()}</div>
            </div>
        </div>
    `
}

function renderArchitecture(slide) {
    const strip = slide.cycle.map((c) => `
        <div class="cycle-step">
            <h3 class="cycle-step__head"><span>${c.num}</span>${c.title}</h3>
            <p class="cycle-step__desc">${c.desc}</p>
        </div>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="arch-svg-wrap">${architectureSVG()}</div>
                <div class="cycle-strip">${strip}</div>
            </div>
        </div>
    `
}

function renderStatecharts(slide) {
    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="sc-svg-wrap">${statechartsSVG()}</div>
                <div class="sc-footnote">
                    <span>${slide.leftNote}</span>
                    <span>${slide.rightNote}</span>
                </div>
            </div>
        </div>
    `
}

function renderUppaalOverview(slide) {
    const notes = slide.notes.map((n) => `
        <div class="ta-note ${n.accent ? 'is-accent' : ''}">
            <h2 class="ta-note__title">${n.title}</h2>
            <p class="ta-note__text">${n.text}</p>
        </div>
    `).join('')

    return `
        <div class="slide-frame slide-frame--band">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="ta-grid">
                    <div>${uppaalNetworkSVG()}</div>
                    <div class="ta-notes">${notes}</div>
                </div>
            </div>
            ${anchorBand(slide.band)}
        </div>
    `
}

function renderVerification(slide) {
    const stats = slide.stats.map((s) => `
        <div>
            <div class="hero-stat__num ${s.tone === 'copper' ? 'hero-stat__num--copper' : ''}">${s.num}</div>
            <h2 class="hero-stat__label">${s.label}</h2>
            <p class="hero-stat__sub">${s.sub}</p>
            <div class="hero-stat__bar ${s.tone === 'copper' ? 'hero-stat__bar--muted' : ''}"></div>
        </div>
    `).join('')

    const rows = slide.rows.map((r) => `
        <tr>
            <td class="verif-table__id">${r.id}</td>
            <td class="verif-table__cat">${r.cat}</td>
            <td>${r.desc}</td>
            <td class="verif-table__req">${r.req}</td>
            <td class="verif-table__status">ERFÜLLT</td>
        </tr>
    `).join('')

    return `
        <div class="split split--34">
            <aside class="split__dark">
                <div class="hero-stat-stack">${stats}</div>
            </aside>
            <section class="split__light">
                <h1 class="slide-head__title" style="margin-bottom: 24px;">${slide.title}</h1>
                <table class="verif-table">
                    <thead>
                        <tr><th>ID</th><th>Eigenschaft</th><th>Was bewiesen ist</th><th>Regeln</th><th style="text-align:right">Status</th></tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <p class="verif-note">${slide.note}</p>
            </section>
        </div>
    `
}

function renderProofDepth(slide) {
    const cards = slide.cards.map((c) => `
        <article class="depth-col depth-col--${c.accent}">
            <span class="depth-col__tag">${c.tag}</span>
            <h2 class="depth-col__title">${c.title}</h2>
            <p class="depth-col__lead">${c.lead}</p>
            <ul class="depth-col__list">
                ${c.bullets.map((b) => `<li>${b}</li>`).join('')}
            </ul>
            <div class="depth-col__foot">
                <span class="depth-col__ftag">${c.footerTag}</span>
                <p>${c.footerText}</p>
            </div>
        </article>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="depth-grid">${cards}</div>
            </div>
        </div>
    `
}

function renderTwoBugs(slide) {
    const cols = slide.bugs.map((b) => `
        <section class="bug-col">
            <div class="bug-col__head">
                <span class="bug-col__kicker">${b.num}</span>
                <span class="bug-col__violated">${b.violated}</span>
            </div>
            <h2 class="bug-col__title">${b.title}</h2>
            <p class="bug-col__cause">${b.cause}</p>
            <ul class="bug-steps">
                ${b.steps.map((st) => `<li>${st}</li>`).join('')}
            </ul>
            <p class="bug-col__fix">${b.fix}</p>
        </section>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="bugs-grid">${cols}</div>
            </div>
        </div>
    `
}

function renderCodegenV2(slide) {
    const points = slide.points.map((p) => `
        <div class="chain-point">
            <span class="chain-point__num">${p.num}</span>
            <h2 class="chain-point__title">${p.title}</h2>
            <p class="chain-point__text">${p.text}</p>
        </div>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="chain-stage">${codegenPipelineSVG()}</div>
                <div class="chain-points">${points}</div>
            </div>
        </div>
    `
}

function renderSimNormal(slide) {
    const moments = slide.moments.map((m) => `
        <li class="moment-item is-${m.tone}">
            <span class="moment-item__t">${m.t}</span>
            <div>
                <h3 class="moment-item__state">${m.state}</h3>
                <p class="moment-item__detail">${m.detail}</p>
            </div>
        </li>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="sim-normal-grid">
                    <div class="sim-normal-chart">${simNormalChartSVG()}</div>
                    <div class="sim-normal-log">
                        <div class="log-head">
                            <span>4 SCHLÜSSELMOMENTE</span>
                            <span class="log-badge">BESTANDEN</span>
                        </div>
                        <ol class="moment-list">${moments}</ol>
                    </div>
                </div>
                <div class="sc-footnote">
                    <span>${slide.footnoteLeft}</span>
                    <span>${slide.footnoteRight}</span>
                </div>
            </div>
        </div>
    `
}

function renderSimFaults(slide) {
    const cards = slide.faultCards.map((c) => `
        <article class="fault-card">
            <div class="fault-card__top">
                <span class="fault-card__tag">${c.tag}</span>
                <span class="fault-card__pass">${c.status}</span>
            </div>
            <h2 class="fault-card__title">${c.title}</h2>
            <p class="fault-card__text">${c.text}</p>
        </article>
    `).join('')

    const brows = slide.boundaryRows.map((r) => `
        <tr>
            <td class="b-table__var b-tone--${r.tone}">${r.variant}</td>
            <td class="b-table__what">${r.what}</td>
            <td>${r.result}</td>
            <td class="verif-table__status">BESTANDEN</td>
        </tr>
    `).join('')

    return `
        <div class="slide-frame slide-frame--band">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="faults-top">${cards}</div>
                <div class="boundary-block">
                    <h3 class="boundary-block__title">${slide.boundaryTitle}</h3>
                    <table class="b-table">
                        <thead>
                            <tr><th>Variante</th><th>Situation</th><th>Ergebnis</th><th style="text-align:right">Status</th></tr>
                        </thead>
                        <tbody>${brows}</tbody>
                    </table>
                </div>
            </div>
            ${anchorBand(slide.band)}
        </div>
    `
}

function renderTraceabilityClean(slide) {
    const rows = slide.groups.map((g) => `
        <tr class="tr-cat-row tr-cat--${g.tone}">
            <td class="tr-cat__name">
                <span class="tr-cat__ids">${g.ids}</span>
                <strong>${g.name}</strong>
            </td>
            <td>${g.model}</td>
            <td class="tr-cat__uppaal">${g.uppaal}</td>
            <td>${g.code}</td>
            <td>${g.sim}</td>
        </tr>
    `).join('')

    return `
        <div class="slide-frame slide-frame--band">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <table class="trace-clean">
                    <thead>
                        <tr>
                            <th>Kategorie</th>
                            <th>Modell</th>
                            <th>UPPAAL</th>
                            <th>Code</th>
                            <th>Simulation</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
            ${anchorBand(slide.band)}
        </div>
    `
}

function renderModelChange(slide) {
    const steps = slide.steps.map((s) => `
        <div class="mc-step">
            <span class="mc-step__num">${s.num}</span>
            <h2 class="mc-step__title">${s.title}</h2>
            <p class="mc-step__desc">${s.desc}</p>
        </div>
    `).join('')

    const rows = slide.tableRows.map((r) => `
        <tr class="mc-row is-${r.tone}">
            <td class="mc-row__label">${r.label}</td>
            <td class="mc-row__before">${r.before}</td>
            <td class="mc-row__after">${r.after}</td>
        </tr>
    `).join('')

    return `
        <div class="slide-frame">
            <div class="slide-body">
                ${slideHeader(slide, { centered: true })}
                <div class="mc-steps">${steps}</div>
                <table class="mc-table">
                    <thead>
                        <tr><th>Situation</th><th>Vorher (3 s)</th><th>Nachher (4 s)</th></tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <div class="sc-footnote sc-footnote--single">
                    <span>${slide.footnote}</span>
                </div>
            </div>
        </div>
    `
}

function renderDemo(slide) {
    const cmds = slide.commands.map((c) => `
        <div class="demo__cmd ${c.accent ? 'demo__cmd--accent' : ''}">
            <h2 class="demo__cmd-title">${c.cmd}</h2>
            <p>${c.desc}</p>
        </div>
    `).join('')

    return `
        <div class="demo">
            <p class="demo__kicker">${slide.kicker}</p>
            <h1 class="demo__title">${slide.title}</h1>
            <p class="demo__subtitle">${slide.subtitle}</p>
            <div class="demo__commands">${cmds}</div>
        </div>
    `
}

function renderSummary(slide) {
    const bars = Array.from({ length: slide.progressTotal }, (_, i) =>
        `<i class="${i < slide.progressDone ? 'is-done' : ''}"></i>`
    ).join('')

    const stories = slide.stories.map((s) => `
        <li class="summary-story">
            <div>${summaryIconSVG(s.kind)}</div>
            <div>
                <div class="summary-story__head">
                    <h2 class="summary-story__title">${s.title}</h2>
                    <span class="summary-tag summary-tag--${s.tagTone}">${s.tag}</span>
                </div>
                <p class="summary-story__text">${s.text}</p>
            </div>
        </li>
    `).join('')

    return `
        <div class="split split--38">
            <aside class="split__dark">
                <h2 class="statement-lines">
                    ${slide.statementLines.map((line, i) =>
                        `<span class="${i === slide.statementLines.length - 1 ? 'is-accent' : ''}">${line}</span>`
                    ).join('')}
                </h2>
                <div class="phase-progress">
                    <div class="phase-progress__head">
                        <span class="phase-progress__num">${slide.progressDone}<small>/${slide.progressTotal}</small></span>
                        <span class="phase-progress__label">${slide.progressLabel}</span>
                    </div>
                    <div class="phase-bars">${bars}</div>
                    <p class="phase-progress__caption">${slide.progressCaption}</p>
                </div>
            </aside>
            <section class="split__light">
                <h1 class="slide-head__title" style="padding-bottom: 18px; border-bottom: 2px solid var(--ink);">${slide.title}</h1>
                <ul class="summary-stories">${stories}</ul>
            </section>
        </div>
    `
}

function renderClosing(slide) {
    return `
        <div class="closing">
            ${closingHorizonSVG()}
            <div class="closing__inner">
                <h1 class="closing__thanks">${slide.thanks}</h1>
                <p class="closing__question">${slide.question}</p>
                <p class="closing__team">${slide.team}</p>
            </div>
        </div>
    `
}

// ---------------------------------------------------------------------------
// Public Slide Dispatcher
// ---------------------------------------------------------------------------

export function renderSlide(slide, assets) {
    let body = ''
    switch (slide.layout) {
        case 'title': body = renderTitle(slide, assets); break
        case 'usecase-intro': body = renderUseCaseIntro(slide); break
        case 'hook': body = renderHook(slide); break
        case 'mde-clean': body = renderMdeClean(slide); break
        case 'split-idea': body = renderSplitIdea(slide); break
        case 'agenda': body = renderAgenda(slide); break
        case 'usecase-plus2': body = renderUseCasePlus2(slide); break
        case 'mission-story': body = renderMissionStory(slide); break
        case 'boundary': body = renderBoundary(slide); break
        case 'requirements': body = renderRequirements(slide); break
        case 'heartbeat': body = renderHeartbeat(slide); break
        case 'architecture': body = renderArchitecture(slide); break
        case 'statecharts': body = renderStatecharts(slide); break
        case 'uppaal-overview': body = renderUppaalOverview(slide); break
        case 'verification': body = renderVerification(slide); break
        case 'proof-depth': body = renderProofDepth(slide); break
        case 'two-bugs': body = renderTwoBugs(slide); break
        case 'codegen-v2': body = renderCodegenV2(slide); break
        case 'sim-normal': body = renderSimNormal(slide); break
        case 'sim-faults': body = renderSimFaults(slide); break
        case 'traceability-clean': body = renderTraceabilityClean(slide); break
        case 'model-change': body = renderModelChange(slide); break
        case 'demo': body = renderDemo(slide); break
        case 'summary': body = renderSummary(slide); break
        case 'closing': body = renderClosing(slide); break
        default: throw new Error(`Unknown slide layout: ${slide.layout}`)
    }

    return `
        <section class="slide"
                 data-slide="${slide.id}"
                 data-theme="${slide.theme}"
                 ${slide.chrome ? `data-chrome="${slide.chrome}"` : ''}
                 ${slide.hasBand ? 'data-has-band="true"' : ''}>
            <div class="slide__brand" aria-hidden="true"><span>LUNAR</span><em>ROVER</em></div>
            ${body}
            <div class="slide__num" aria-hidden="true">${slide.id}</div>
        </section>
    `
}
