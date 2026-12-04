import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// POST /api/controller forwards one message to adapter/controller_bridge.py, a long-running Python process that
// runs the generated controllers in ../generated/ (one JSON line in, one out). The process is started with the dev
// or preview server and restarted on the next request if it exits. The browser never computes a controller decision
// itself.
const python = process.env.PYTHON || 'python3'
const bridgeScript = fileURLToPath(new URL('./adapter/controller_bridge.py', import.meta.url))
const TIMEOUT = 3000 // ms; the browser has its own, shorter limit per cycle (src/Mission/Mission.js)

function controllerBridge()
{
    let child = null
    let buffer = ''
    let nextId = 1
    const pending = new Map()

    const fail = (message) =>
    {
        for(const { reject } of pending.values())
            reject(new Error(message))
        pending.clear()
    }

    const start = () =>
    {
        if(child)
            return child

        buffer = ''
        child = spawn(python, [ '-I', bridgeScript ], { stdio: [ 'pipe', 'pipe', 'inherit' ] })
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (data) =>
        {
            buffer += data
            let newline
            while((newline = buffer.indexOf('\n')) >= 0)
            {
                const line = buffer.slice(0, newline)
                buffer = buffer.slice(newline + 1)
                let answer = null
                try { answer = JSON.parse(line) }
                catch { continue }
                pending.get(answer.id)?.resolve(answer)
                pending.delete(answer.id)
            }
        })
        child.on('error', (error) => { fail(`controller bridge could not start (${error.message})`); child = null })
        child.on('exit', (code) => { fail(`controller bridge exited (${code})`); child = null })
        return child
    }

    const call = (message) => new Promise((resolve, reject) =>
    {
        const id = nextId++
        const timer = setTimeout(() => { pending.delete(id); reject(new Error('controller bridge timed out')) }, TIMEOUT)
        pending.set(id, {
            resolve: (answer) => { clearTimeout(timer); resolve(answer) },
            reject: (error) => { clearTimeout(timer); reject(error) }
        })
        start().stdin.write(JSON.stringify({ ...message, id }) + '\n')
    })

    const handle = (request, response, next) =>
    {
        if(request.url !== '/api/controller' || request.method !== 'POST')
            return next()

        let body = ''
        request.setEncoding('utf8')
        request.on('data', (chunk) => { body += chunk })
        request.on('end', async () =>
        {
            response.setHeader('Content-Type', 'application/json')
            response.setHeader('Cache-Control', 'no-store')
            try
            {
                const answer = await call(JSON.parse(body))
                response.statusCode = answer.ok ? 200 : 400
                response.end(JSON.stringify(answer))
            }
            catch(error)
            {
                response.statusCode = 503
                response.end(JSON.stringify({ ok: false, error: error.message }))
            }
        })
    }

    const attach = (server) =>
    {
        start()
        server.middlewares.use(handle)
        server.httpServer?.on('close', () => child?.kill())
    }

    return {
        name: 'controller-bridge',
        configureServer: attach,
        configurePreviewServer: attach
    }
}

export default {
    publicDir: 'static',
    server: { open: true },
    // three/webgpu makes up most of the main chunk; Rapier is its own chunk (2.2 MB, the WebAssembly is embedded
    // in the -compat build), loaded in parallel with the models
    build: { target: 'esnext', chunkSizeWarningLimit: 2300 },
    plugins: [ controllerBridge() ]
}
