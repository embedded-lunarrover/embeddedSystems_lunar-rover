// One mission of the rover with the generated controllers of the Lunar Rover project (V2): the control cycle of
// docs/interfaces.md, the sensors, the heartbeat source and the link to the controllers.
//
// Every second of simulated time (CYCLE_STEPS physics steps, independent of the frame rate):
//   1. measure      battery and distance from the physics (Sensors.js), the heartbeat of this second
//   2.-3. compute   POST /api/controller -> adapter/controller_bridge.py runs one step of the generated
//                   MissionController and SafetyController and the project's arbitrate()
//   4. execute      the actuator command holds until the next cycle (Actuator.js); the physics waits while the
//                   controllers compute, so the cycle takes no simulated time
//   5. count on     in the bridge (safety.tick())
//
// Nothing here decides anything a controller decides: states, the return condition and the watchdog live only in
// the generated code. This module measures, forwards and carries out.
//
// Heartbeat (docs/assumptions.md): none in second 0, then one every second (HEARTBEAT_PERIOD = 1 s), unless the
// operator interrupts it (interruptHeartbeat). The Safety Controller alone decides what a missing heartbeat means.
//
// Integration fail-safe (not part of the verified system): if the controllers cannot be reached, answer with an
// error or take longer than LINK_TIMEOUT, the drive gets STOP locally, the mission ends and the interface says so.
// The physics never runs past a cycle boundary without a new command, so a stale command cannot keep the rover
// driving. Only a new mission (fresh controllers) continues.
//
// A new mission (reset) moves the rover back to the base behind the overlay and starts fresh controllers in the
// bridge. It never continues the old mission: an emergency stop stays in force for the mission it belongs to.

import { Game } from '../Game.js'
import { Events } from '../Events.js'
import { STEP } from '../Physics/Physics.js'
import { DISTANCE_UNIT, Odometer, STANDING_SPEED, batteryExact, batteryReading, distanceExact, distanceReading, outsideZone } from './Sensors.js'

export const CYCLE_STEPS = Math.round(1 / STEP) // one control cycle per second of simulated time
export const LINK_TIMEOUT = 5000                // ms

export class Mission
{
    constructor()
    {
        this.game = Game.getInstance()
        this.events = new Events()

        this.state = 'waiting'    // waiting (before the first start), running, failed
        this.failure = null
        this.revision = null
        this.parameters = null
        this.session = null
        this.controllerState = null
        this.localBridge = null
        this.initial = null
        this.record = null        // the last cycle's record (docs/interfaces.md fields)
        this.measurement = null   // what was measured for it
        this.second = 0
        this.steps = 0
        this.token = 0            // invalidates answers that belong to an older mission
        this.heartbeatInterrupted = false
        this.startBattery = Mission.requestedBattery() ?? 100
        this.label = ''

        this.currentBattery = this.startBattery
        this.odometer = new Odometer()
        this.notes = []
        this.maxSpeed = 0
    }

    // Once the physics exists: sensors and the cycle clock run after every physics step, after the vehicle's measures
    setPhysics()
    {
        this.game.physics.events.on('afterStep', () =>
        {
            this.afterStep()
        }, 2)
    }

    // ?battery=10 in the URL: another start battery for a demonstration or a test (default 100)
    static requestedBattery()
    {
        const value = new URLSearchParams(location.search).get('battery')
        return value === null ? null : Number(value)
    }

    // The bridge's answer to a message, or an exception
    async send(message, timeout = LINK_TIMEOUT)
    {
        if(this.localBridge)
            return this.localBridge.send(message)

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeout)
        try
        {
            const response = await fetch('/api/controller', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(message),
                signal: controller.signal
            })
            let answer = null
            try
            {
                answer = await response.json()
            }
            catch
            {
                throw new Error(`HTTP ${response.status}`)
            }
            if(!answer || !answer.ok)
                throw new Error(answer?.error ?? `HTTP ${response.status}`)
            return answer
        }
        catch(error)
        {
            throw new Error(error.name === 'AbortError' ? `no answer within ${timeout} ms` : error.message)
        }
        finally
        {
            clearTimeout(timer)
        }
    }

    // While loading: which project revision and which parameters the controllers have
    async connect()
    {
        try
        {
            const answer = await this.send({ type: 'hello' }, 10000)
            this.revision = answer.revision
            this.parameters = answer.parameters

            // On serverless deployments (e.g. Vercel), run the unmodified Python controllers
            // locally in-browser via Pyodide so 1-second cycles have zero network lag.
            if(answer.runtime === 'serverless')
            {
                try
                {
                    const { BrowserBridge } = await import('./BrowserBridge.js')
                    this.localBridge = await BrowserBridge.create(answer.revision)
                }
                catch(error)
                {
                    console.warn('In-browser Python bridge unavailable, falling back to /api/controller:', error.message)
                }
            }
        }
        catch(error)
        {
            this.failure = `Controllers unreachable: ${error.message}`
            console.warn(this.failure)
        }
    }

    // Measures --------------------------------------------------------------------------------------------

    get position()
    {
        return this.game.physicalVehicle.position
    }

    get radius()
    {
        const center = this.game.base.center
        return Math.hypot(this.position.x - center.x, this.position.z - center.z)
    }

    get outside()
    {
        return outsideZone(this.radius)
    }

    get travelled()
    {
        return this.odometer.travelled
    }

    get batteryExact()
    {
        return this.state === 'waiting' ? this.startBattery : batteryExact(this.currentBattery, this.travelled)
    }

    get standing()
    {
        return this.game.physicalVehicle.xzSpeed < STANDING_SPEED
    }

    measure()
    {
        const outside = this.outside
        const vehicle = this.game.physicalVehicle
        return {
            battery: batteryReading(this.currentBattery, this.travelled),
            distance: distanceReading(outside, this.standing),
            physics: {
                time: this.steps * STEP,
                unit: DISTANCE_UNIT,
                real: (performance.now() - this.startTime) / 1000,
                travelled: this.travelled,
                battery: batteryExact(this.currentBattery, this.travelled),
                distance: distanceExact(outside),
                outside,
                x: this.position.x,
                z: this.position.z,
                speed: vehicle.xzSpeed,
                maxSpeed: this.maxSpeed,
                standing: this.standing,
                phase: this.game.actuator.phase,
                upsideDown: vehicle.upsideDown.active,
                notes: this.notes
            }
        }
    }

    // A moment the checks need, at the exact step (Actuator)
    note(type)
    {
        if(this.state !== 'running')
            return
        this.notes.push({ type, time: this.steps * STEP, travelled: this.travelled, outside: this.outside, distance: distanceReading(this.outside, this.standing) })
    }

    afterStep()
    {
        const position = this.position
        this.odometer.update(position.x, position.z)
        this.maxSpeed = Math.max(this.maxSpeed, this.game.physicalVehicle.xzSpeed)

        if(this.state !== 'running')
            return

        this.steps++
        if(this.steps % CYCLE_STEPS === 0)
            this.cycle()
    }

    // Mission ---------------------------------------------------------------------------------------------

    async start(battery = this.startBattery, label = this.label)
    {
        const token = ++this.token
        const physics = this.game.physics

        physics.held = true
        this.game.actuator.setCommand('STOP')
        this.state = 'starting'
        this.failure = null
        this.record = null
        this.measurement = null
        this.second = 0
        this.steps = 0
        this.notes = []
        this.maxSpeed = 0
        this.controllerState = null
        this.startBattery = battery
        this.currentBattery = battery
        this.heartbeatInterrupted = false
        this.odometer.reset(this.position.x, this.position.z)
        this.startTime = performance.now()
        this.events.trigger('start')

        try
        {
            const answer = await this.send({ type: 'start', battery, label })
            if(token !== this.token)
                return
            this.session = answer.session
            this.controllerState = answer.state ?? null
            this.initial = answer.initial
            this.parameters = answer.parameters
            this.revision = answer.revision
        }
        catch(error)
        {
            if(token === this.token)
                this.fail(error.message)
            return
        }

        this.state = 'running'
        this.events.trigger('started', [ this.initial ])
        await this.cycle() // second 0 at power-on, before the first physics step
    }

    async cycle()
    {
        const token = this.token
        const physics = this.game.physics
        physics.held = true

        // 1. Measure
        const second = this.second
        const measurement = this.measure()
        const heartbeat = second >= 1 && !this.heartbeatInterrupted
        this.notes = []
        this.maxSpeed = 0

        // 2., 3. Compute and arbitrate (generated controllers, in the bridge)
        let record = null
        try
        {
            record = await this.send({
                type: 'cycle',
                session: this.session,
                ...(this.controllerState !== null ? { state: this.controllerState } : {}),
                second,
                battery: measurement.battery,
                distance: measurement.distance,
                heartbeat,
                physics: measurement.physics
            })
            if(record.second !== second)
                throw new Error(`answer for second ${record.second}, expected ${second}`)
            if('state' in record)
                this.controllerState = record.state
        }
        catch(error)
        {
            if(token === this.token)
                this.fail(error.message)
            return
        }

        if(token !== this.token)
            return

        // 4. Execute: the command holds from now until the next cycle
        this.game.actuator.setCommand(record.actuator_command)
        this.record = record
        this.measurement = measurement
        this.second = second + 1
        this.events.trigger('cycle', [ record, measurement ])
        physics.held = false
    }

    fail(reason)
    {
        this.state = 'failed'
        this.failure = reason
        this.game.actuator.setCommand('STOP') // integration fail-safe, not a controller decision
        this.game.physics.held = false
        this.events.trigger('failure', [ reason ])
        console.warn('Mission stopped by the integration fail-safe:', reason)
    }

    // The operator's switch: no heartbeats from now on, or again. The Safety Controller decides what follows
    interruptHeartbeat(interrupted = !this.heartbeatInterrupted)
    {
        this.heartbeatInterrupted = interrupted
        this.events.trigger('heartbeatSwitch', [ interrupted ])
    }

    // New mission: back to the base behind the overlay, fresh controllers
    reset(battery = this.startBattery, label = '')
    {
        if(this.resetting)
            return
        this.resetting = true
        this.token++
        this.state = 'starting'
        this.game.physics.held = true

        const inputs = this.game.inputs
        const filters = [ ...inputs.filters ]
        inputs.setFilters([ 'cinematic' ])

        this.game.overlay.show(async () =>
        {
            const respawn = this.game.respawns.getDefault()
            respawn.position.y += 0.15
            this.game.physicalVehicle.moveTo(respawn.position, respawn.rotation)
            this.game.tracks.clear()
            this.game.view.focusPoint.isTracking = true

            await this.start(battery, label)

            this.game.overlay.hide()
            inputs.setFilters(filters)
            this.resetting = false
        })
    }
}
