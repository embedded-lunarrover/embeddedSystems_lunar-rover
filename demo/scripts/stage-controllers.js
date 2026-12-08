import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEMO_DIR = path.resolve(__dirname, '..')
const REPO_DIR = path.resolve(DEMO_DIR, '..')
const TARGET_DIR = path.join(DEMO_DIR, '_controllers')

const FILES = [
    'generated/mission_controller.py',
    'generated/safety_controller.py',
    'simulation/__init__.py',
    'simulation/controllers.py',
    'simulation/runtime.py',
]

fs.rmSync(TARGET_DIR, { recursive: true, force: true })

for (const rel of FILES) {
    const src = path.join(REPO_DIR, rel)
    if (!fs.existsSync(src)) {
        throw new Error(`Missing required controller source file: ${src}`)
    }
    const dst = path.join(TARGET_DIR, rel)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(src, dst)
}

console.log(`Staged ${FILES.length} controller files into ${path.relative(DEMO_DIR, TARGET_DIR)}/`)
