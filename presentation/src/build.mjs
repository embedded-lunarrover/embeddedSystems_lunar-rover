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
        { pkg: '@fontsource/barlow', weights: [300, 400, 500, 600, 700, 800] },
        { pkg: '@fontsource/dm-sans', weights: [400, 500, 600, 700] },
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
    const assets = {
        hero: toDataUri(path.join(PRES_DIR, 'assets', 'hero_lunar_rover.png'), 'image/png'),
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
