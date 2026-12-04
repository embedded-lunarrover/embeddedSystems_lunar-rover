// Scripted drives for the integration tests in the 3D world (docs/integration.md). They run in the browser,
// with the real physics and the generated controllers behind the bridge; only the driver is replaced by a
// script, and the operator's heartbeat switch is pressed by it at the times given. Each run is a new mission
// (fresh controllers), logged by the bridge to logs/missions/<session>.jsonl and evaluated afterwards by
// adapter/check_runs.py. Nothing here decides anything for the controllers or the actuator.
//
// In the browser console of the running demonstration (npm run dev):
//   const drive = await import('/test/integration/drive.js')
//   await drive.run('edge')          // one drive
//   await drive.runAll()             // all of them; then: npm run check-runs
//
// The physics may run faster than real time for the tests (speed, default 4): the control cycle counts physics
// steps, so the cycle stays one second of simulated time.

const game = () => window.game
const STEP = 1 / 120

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(test, timeout = 600000)
{
    const start = performance.now()
    while(!test())
    {
        if(performance.now() - start > timeout)
            throw new Error('timed out')
        await wait(20)
    }
}

// Driver helpers: steer towards a horizontal direction (angle around y, 0 = +z)
function steerTowards(angle)
{
    const vehicle = game().physicalVehicle
    const fx = vehicle.forward.x, fz = vehicle.forward.z
    const dx = Math.sin(angle), dz = Math.cos(angle)
    const error = Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz)
    return Math.max(- 1, Math.min(1, error * 2))
}

function awayAngle()
{
    const { x, z } = game().physicalVehicle.position
    const base = game().base.center
    return Math.atan2(x - base.x, z - base.z)
}

// Direction of steepest descent from the base over 120 m (for the downhill drive)
function downhillAngle()
{
    const terrain = game().terrain
    const base = game().base.center
    let best = 0, lowest = Infinity
    for(let i = 0; i < 72; i++)
    {
        const angle = i / 72 * Math.PI * 2
        const height = terrain.getHeight(base.x + Math.sin(angle) * 120, base.z + Math.cos(angle) * 120)
        if(height < lowest)
        {
            lowest = height
            best = angle
        }
    }
    return best
}

function random(seed)
{
    // Park-Miller; the first values of a small seed are close to 0, so a few are skipped
    for(let i = 0; i < 4; i++)
        seed = (seed * 16807) % 2147483647
    return () =>
    {
        seed = (seed * 16807) % 2147483647
        return (seed - 1) / 2147483646
    }
}

// The drives. driver(t, mission) returns { accelerating, steering, braking, boosting }; act(t, mission) may press
// the heartbeat switch or cut the link; done(mission) ends the run.
const record = () => game().mission.record ?? {}
const full = (angle, boost = 1) => ({ accelerating: 1, steering: steerTowards(angle), braking: 0, boosting: boost })
const idle = { accelerating: 0, steering: 0, braking: 0, boosting: 0 }
const settled = (seconds) => (m) => m.record && (m.record.mission_state === 'COMPLETED' || m.record.safety_state === 'EMERGENCY_STOP' || m.state === 'failed') && m.game.physicalVehicle.xzSpeed < 0.1 && (m.settledSince ??= m.second) + seconds <= m.second

export const DRIVES = {
    // Stands still with the permission to drive: no energy is used
    idle: { battery: 100, limit: 40, driver: () => idle },

    // Full throttle with boost straight away from the base until the area edge stops it, then the return
    edge: { battery: 100, limit: 300, driver: () => full(awayAngle()), done: settled(3) },

    // The same downhill (the steepest way down from the base)
    downhill: { battery: 100, limit: 300, setup: (s) => { s.angle = downhillAngle() }, driver: (t, m, s) => full(s.angle), done: settled(3) },

    // A small battery: the energy reserve starts the return
    energy: { battery: 8, limit: 200, driver: () => full(awayAngle()), done: settled(3) },

    // Driving away with boost, and on full lock in the last seconds before the energy reserve starts the return
    // (the script looks at the readings only to time its turn)
    energyTurning: {
        battery: 9, limit: 200,
        driver: (t, m) => ({ accelerating: 1, steering: m.record && m.record.battery <= m.record.distance + 3 ? 1 : steerTowards(awayAngle()), braking: 0, boosting: 1 }),
        done: settled(3)
    },

    // Full throttle with boost away from the base, then on full lock just before the area edge: the last
    // MANUAL second is a sharp curve at top speed (A3)
    edgeCurve: {
        battery: 100, limit: 300,
        driver: (t, m) => ({ ...full(awayAngle()), steering: m.outside > 117 ? 1 : steerTowards(awayAngle()) }),
        done: settled(3)
    },

    // Up the slope east of the base (about 20° at 125 m, where random1 once got stuck), braking before the area
    // edge and crawling over it: the return starts at walking pace, facing straight away from the base, uphill
    slope: {
        battery: 100, limit: 300,
        setup: (s) => { const b = game().base.center; s.angle = Math.atan2(123 - b.x, 18 - b.z); s.phase = 'go' },
        driver: (t, m, s) =>
        {
            const speed = game().physicalVehicle.xzSpeed
            if(s.phase === 'go' && m.outside > 108)
                s.phase = 'brake'
            if(s.phase === 'brake' && speed < 0.3)
                s.phase = 'crawl'
            if(s.phase === 'brake')
                return { accelerating: 0, steering: 0, braking: 1, boosting: 0 }
            return { accelerating: s.phase === 'go' ? 0.8 : speed < 0.6 ? 0.7 : 0, steering: steerTowards(s.angle), braking: 0, boosting: 0 }
        },
        done: settled(3)
    },

    // Away, back to the start point (8 m beside the lander), across the base zone and out again,
    // then back in and stop there: distance 1 while moving in the zone, 0 only when standing
    toward: {
        battery: 100, limit: 120,
        setup: (s) => { s.phase = 'out' },
        driver: (t, m, s) =>
        {
            const r = m.radius
            const start = game().respawns.getDefault?.()?.position ?? { x: 0, z: 0 }
            const { x, z } = game().physicalVehicle.position
            const toStart = Math.atan2(start.x - x, start.z - z)
            if(s.phase === 'out' && t > 12)
                s.phase = 'back'
            if(s.phase === 'back' && Math.hypot(start.x - x, start.z - z) < 3)
                s.phase = 'through'
            if(s.phase === 'through' && r > 20)
                s.phase = 'in'
            if(s.phase === 'in' && r < 12)
                s.phase = 'stop'
            if(s.phase === 'out')
                return full(awayAngle(), 0)
            if(s.phase === 'back' || s.phase === 'in')
                return full(toStart, 0)
            if(s.phase === 'through')
            {
                // Across the base zone at a right angle to the line lander - start point, 8 m from the lander
                const base = game().base.center
                return full(Math.atan2(start.x - base.x, start.z - base.z) + Math.PI / 2, 0)
            }
            return { accelerating: 0, steering: 0, braking: 1, boosting: 0 }
        },
        done: (m) => m.second > 90
    },

    // Heartbeat interrupted while driving: emergency stop, and heartbeats that come back are ignored
    heartbeatManual: {
        battery: 100, limit: 60,
        driver: () => full(awayAngle()),
        act: (t, m) => { if(t >= 10 && t < 20) m.heartbeatInterrupted = true; if(t >= 20) m.heartbeatInterrupted = false },
        done: (m) => m.second >= 35
    },

    // One missing heartbeat is tolerated, two in a row are not
    heartbeatSingle: {
        battery: 100, limit: 60,
        driver: () => full(awayAngle(), 0),
        act: (t, m) => { m.heartbeatInterrupted = (t >= 5 && t < 6) || (t >= 12 && t < 14) },
        done: (m) => m.second >= 25
    },

    // Heartbeat interrupted during the automatic return
    heartbeatReturn: {
        battery: 8, limit: 200,
        driver: () => full(awayAngle()),
        act: (t, m, s) => { if(record().mission_state === 'RETURNING') s.returning ??= m.second; if(s.returning !== undefined && m.second >= s.returning + 4) m.heartbeatInterrupted = true },
        done: settled(3)
    },

    // The link to the controllers breaks while driving (requests are sent but never answered): integration
    // fail-safe after LINK_TIMEOUT
    link: {
        battery: 100, limit: 60,
        driver: () => full(awayAngle()),
        act: (t, m, s) =>
        {
            if(t >= 8 && !s.fetch)
            {
                s.fetch = window.fetch
                window.fetch = (url, options) => new Promise((resolve, reject) =>
                {
                    options?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
                })
            }
        },
        cleanup: (m, s) => { if(s.fetch) window.fetch = s.fetch },
        done: (m) => m.state === 'failed' && m.game.physicalVehicle.xzSpeed < 0.1
    }
}

// Random driver: segments of 1-4 s with random throttle, steering, boost and brake, drifting away from the base
function randomDrive(seed)
{
    const rng = random(seed)
    return {
        battery: 6 + Math.floor(rng() * 25),
        limit: 300,
        driver: (t, m, s) =>
        {
            if(!s.until || t >= s.until)
            {
                s.until = t + 1 + rng() * 3
                const away = rng() < 0.6
                s.values = {
                    accelerating: rng() < 0.15 ? - 0.6 : rng() < 0.1 ? 0 : 0.5 + rng() * 0.5,
                    steer: away ? null : rng() * 2 - 1,
                    braking: rng() < 0.08 ? 1 : 0,
                    boosting: rng() < 0.5 ? 1 : 0
                }
            }
            const v = s.values
            return { accelerating: v.accelerating, steering: v.steer ?? steerTowards(awayAngle()), braking: v.braking, boosting: v.boosting }
        },
        done: settled(3)
    }
}

export async function run(name, { speed = 4 } = {})
{
    const spec = DRIVES[name] ?? (name.startsWith('random') ? randomDrive(Number(name.slice(6)) || 1) : null)
    if(!spec)
        throw new Error(`unknown drive ${name}`)

    const g = game()
    const mission = g.mission
    const player = g.player
    await until(() => !mission.resetting && (mission.state === 'running' || mission.state === 'failed'))

    const state = {}
    const originalUpdate = player.update
    player.update = () => {}
    Object.assign(player, idle)

    mission.reset(spec.battery, name)
    await until(() => mission.state === 'running' && !mission.resetting && mission.record)
    g.physics.speed = speed
    spec.setup?.(state)

    const interval = setInterval(() =>
    {
        const t = mission.steps * STEP
        Object.assign(player, spec.driver(t, mission, state))
        spec.act?.(t, mission, state)
    }, 5)

    try
    {
        await until(() => (spec.done ? spec.done(mission) : false) || mission.steps * STEP >= spec.limit)
    }
    finally
    {
        clearInterval(interval)
        spec.cleanup?.(mission, state)
        g.physics.speed = 1
        player.update = originalUpdate
        Object.assign(player, idle)
        mission.heartbeatInterrupted = false
        delete mission.settledSince
    }

    return { drive: name, session: mission.session, second: mission.second, record: mission.record, state: mission.state }
}

export async function runAll(names = [ ...Object.keys(DRIVES), ...Array.from({ length: 12 }, (_, i) => `random${i + 1}`) ], options)
{
    const results = []
    for(const name of names)
    {
        const result = await run(name, options)
        console.log('[drive]', JSON.stringify(result))
        results.push(result)
    }
    return results
}
