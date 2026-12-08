import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { SLIDES } from './slides.mjs'
import { renderSlide } from './render.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const PRES_DIR = path.join(ROOT, 'presentation')
const OUTPUT_PDF = path.join(PRES_DIR, 'Lunar_Rover_Abschlusspraesentation.pdf')

function toDataUri(filePath, mime) {
    const buf = fs.readFileSync(filePath)
    return `data:${mime};base64,${buf.toString('base64')}`
}

function buildFontFaceCSS() {
    const packages = [
        { pkg: '@fontsource/dm-sans', weights: [300, 400, 500, 600, 700] },
        { pkg: '@fontsource/ibm-plex-mono', weights: [400, 500, 600] },
    ]

    const chunks = []
    for (const { pkg, weights } of packages) {
        const localDir = path.join(PRES_DIR, 'node_modules', pkg)
        const rootDir = path.join(ROOT, 'node_modules', pkg)
        const pkgDir = fs.existsSync(localDir) ? localDir : rootDir
        for (const w of weights) {
            const cssPath = path.join(pkgDir, `${w}.css`)
            if (!fs.existsSync(cssPath)) continue
            let css = fs.readFileSync(cssPath, 'utf8')
            css = css.replace(/url\(\.\/files\/([^)]+\.woff2)\)\s*format\('woff2'\)(?:,\s*url\([^)]+\)\s*format\('woff'\))?/g, (_, fname) => {
                const fontFile = path.join(pkgDir, 'files', fname)
                return `url("${toDataUri(fontFile, 'font/woff2')}") format("woff2")`
            })
            chunks.push(css)
        }
    }
    return chunks.join('\n')
}

async function build() {
    const styles = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8')
    const fontCSS = buildFontFaceCSS()
    const avatarNames = ['laura', 'maksym', 'erik', 'yevhen', 'ben', 'alestair']
    const avatars = Object.fromEntries(
        avatarNames.map((name) => [
            name,
            toDataUri(path.join(PRES_DIR, 'assets', 'avatars', `${name}.jpg`), 'image/jpeg'),
        ])
    )
    const assets = {
        hero: toDataUri(path.join(PRES_DIR, 'assets', 'hero_lunar_rover.png'), 'image/png'),
        track: toDataUri(path.join(PRES_DIR, 'assets', 'usecase_lunar_track.png'), 'image/png'),
        scMission: toDataUri(path.join(ROOT, 'docs', 'images', 'MissionController_itemis.png'), 'image/png'),
        scSafety: toDataUri(path.join(ROOT, 'docs', 'images', 'SafetyController_itemis.png'), 'image/png'),
        uppaalGui1: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_gui_1.jpg'), 'image/jpeg'),
        uppaalGui2: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_gui_2.jpg'), 'image/jpeg'),
        uppaalMission: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_mission_controller.png'), 'image/png'),
        uppaalSafety: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_safety_controller.jpg'), 'image/jpeg'),
        uppaalClock: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_clock_heartbeat.jpg'), 'image/jpeg'),
        uppaalPhysics: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'uppaal_rover_physics.jpg'), 'image/jpeg'),
        verifyta1: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'terminal_verifyta_1.jpg'), 'image/jpeg'),
        verifyta2: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'terminal_verifyta_2.jpg'), 'image/jpeg'),
        simTerminal: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'terminal_simulate.jpg'), 'image/jpeg'),
        simTrace: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'log_simulation_trace.jpg'), 'image/jpeg'),
        codeSafety: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'code_safety_controller.jpg'), 'image/jpeg'),
        codeTests: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'code_test_itemis_codegen.jpg'), 'image/jpeg'),
        logModelChange: toDataUri(path.join(PRES_DIR, 'assets', 'evidence', 'log_model_change.jpg'), 'image/jpeg'),
        avatars,
    }

    const slidesHTML = SLIDES.map((s) => renderSlide(s, assets)).join('\n')
    const html = `<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <title>Lunar Rover — Abschlusspräsentation</title>
    <style>${fontCSS}\n${styles}</style>
</head>
<body>
    <main class="deck">
        ${slidesHTML}
    </main>
</body>
</html>`

    const browser = await chromium.launch()
    try {
        const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
        await page.setContent(html, { waitUntil: 'load' })
        await page.evaluate(async () => {
            await document.fonts.ready
        })
        await page.pdf({
            path: OUTPUT_PDF,
            preferCSSPageSize: true,
            printBackground: true,
            margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
        })
    } finally {
        await browser.close()
    }

    const stats = fs.statSync(OUTPUT_PDF)
    console.log(`Built ${SLIDES.length} slides -> ${path.relative(ROOT, OUTPUT_PDF)} (${(stats.size / 1024).toFixed(1)} KB)`)
}

build().catch((err) => {
    console.error(err)
    process.exit(1)
})
