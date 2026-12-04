// The interface: what the controllers see and decide, every second, and the operator's two switches.
//
// - Status line (top): who drives and why, in plain words: manual driving, automatic return, mission complete,
//   emergency stop, controllers unreachable.
// - Signals (top right): the cycle's record from the generated controllers (adapter/controller_bridge.py):
//   measured battery and distance, heartbeat, watchdog_counter (logged before the Safety Controller's step, as in
//   docs/interfaces.md), the states of both controllers and the command sent to the drive.
// - Operator (bottom left): interrupt or restore the heartbeat (B), new mission with a chosen start battery (N).
//
// Everything shown is a record of the controllers or a measurement. The only thing worked out here is the wording
// of the return's reason, after the Mission Controller has switched to RETURNING: "edge of the area" when the
// measured distance had reached AREA_LIMIT (from the generated code), otherwise the energy reserve, the controller's
// only other reason (docs/architecture.md). It explains a decision already made and changes nothing.

import { Game } from './Game.js'
import { Inputs } from './Inputs/Inputs.js'
import { CalibrationPanel } from './Inputs/CalibrationPanel.js'
import { DISTANCE_UNIT } from './Mission/Sensors.js'

const HINTS = {
    mouseKeyboard: 'W S drive · A D steer · Space brake · Shift boost · B heartbeat · N new mission · drag look · C reset view · H hide',
    gamepadXbox: 'left stick drive and steer · right stick look · Ⓐ brake · Ⓧ boost · LB RB zoom · keys B heartbeat, N new mission',
    gamepadPlaystation: 'left stick drive and steer · right stick look · ✕ brake · □ boost · L1 R1 zoom · keys B heartbeat, N new mission',
    gamepadGeneric: 'left stick drive and steer · right stick look · keys B heartbeat, N new mission, K calibrate controller'
}

const ROWS = [
    [ 'second', 't' ],
    [ 'battery', 'Battery' ],
    [ 'distance', 'Distance to base' ],
    [ 'heartbeat', 'Heartbeat' ],
    [ 'watchdog', 'Watchdog', 'watchdog_counter, logged before the Safety Controller\'s step of this second' ],
    [ 'mission', 'Mission controller' ],
    [ 'safety', 'Safety controller' ],
    [ 'command', 'Drive command', 'actuator_command = arbitrate(mission_request, move_permitted)' ]
]

export class Interface
{
    constructor()
    {
        this.game = Game.getInstance()
        this.element = document.querySelector('.js-ui')
    }

    start()
    {
        this.mission = this.game.mission
        this.returnReason = ''

        this.setStatus()
        this.setSignals()
        this.setOperator()
        this.setActions()
        this.setNotices()
        this.setHint()
        this.calibration = new CalibrationPanel()
        this.game.inputs.gamepad.events.on('calibrationChange', () => { this.updateHint() })

        this.mission.events.on('start', () => { this.onStart() })
        this.mission.events.on('cycle', (record, measurement) => { this.onCycle(record, measurement) })
        this.mission.events.on('failure', () => { this.update() })
        this.mission.events.on('heartbeatSwitch', () => { this.update() })

        this.updateSource()
        this.update()

        this.game.ticker.events.on('tick', () =>
        {
            this.watchRover()
        }, 14)
    }

    setStatus()
    {
        this.status = document.querySelector('.js-status')
        this.statusTitle = this.status.querySelector('.js-status-title')
        this.statusDetail = this.status.querySelector('.js-status-detail')
        this.subtitle = document.querySelector('.js-subtitle')
        this.source = document.querySelector('.js-source')
    }

    setSignals()
    {
        const list = document.querySelector('.js-signals')
        this.values = {}

        for(const [ key, label, title ] of ROWS)
        {
            const term = document.createElement('dt')
            term.textContent = label
            if(title)
                term.title = title
            const value = document.createElement('dd')
            value.dataset.key = key
            list.append(term, value)
            this.values[key] = value
        }

        this.results = {
            completed: document.querySelector('[data-result="completed"]'),
            emergency: document.querySelector('[data-result="emergency"]')
        }
    }

    setOperator()
    {
        this.heartbeatButton = document.querySelector('.js-heartbeat')
        this.heartbeatButton.addEventListener('click', () =>
        {
            this.heartbeatButton.blur()
            this.mission.interruptHeartbeat()
        })

        this.newMissionForm = document.querySelector('.js-new-mission')
        const battery = this.newMissionForm.elements.battery
        battery.value = this.mission.startBattery
        battery.max = this.mission.parameters?.BATTERY_MAX ?? 100
        this.newMissionForm.addEventListener('submit', (event) =>
        {
            event.preventDefault()
            document.activeElement.blur()
            this.newMission()
        })
    }

    newMission()
    {
        const input = this.newMissionForm.elements.battery
        const max = Number(input.max)
        const battery = Math.round(Math.min(max, Math.max(0, Number(input.value) || 0)))
        input.value = battery
        this.mission.reset(battery)
    }

    setActions()
    {
        const inputs = this.game.inputs
        inputs.addActions([
            { name: 'heartbeatSwitch', categories: [ 'mission' ], keys: [ 'Keyboard.KeyB' ] },
            { name: 'newMission', categories: [ 'mission' ], keys: [ 'Keyboard.KeyN' ] },
            { name: 'interfaceToggle', categories: [ 'mission' ], keys: [ 'Keyboard.KeyH', 'Gamepad.triangle' ] }
        ])

        const onStart = (name, callback) => inputs.events.on(name, (action) =>
        {
            if(action.active && action.trigger === 'start')
                callback()
        })

        onStart('heartbeatSwitch', () => { this.mission.interruptHeartbeat() })
        onStart('newMission', () => { this.newMission() })
        onStart('interfaceToggle', () => { document.documentElement.classList.toggle('is-ui-hidden') })

        // Space and the arrows must not also press a focused button or scroll
        addEventListener('keydown', (event) =>
        {
            if(!(event.target instanceof Element && event.target.closest('input')) && [ 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight' ].includes(event.code))
                event.preventDefault()
        })
    }

    setHint()
    {
        this.hint = document.querySelector('.js-hint')
        this.game.inputs.events.on('modeChange', () => { this.updateHint() })
        this.game.inputs.gamepad.events.on('typeChange', () => { this.updateHint() })
        this.updateHint()
    }

    updateHint()
    {
        let device = 'mouseKeyboard'
        const gamepad = this.game.inputs.gamepad
        if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
            device = gamepad.mappingName === 'generic' ? 'gamepadGeneric' : gamepad.type === 'playstation' ? 'gamepadPlaystation' : 'gamepadXbox'

        this.hint.textContent = HINTS[device]
    }

    setNotices()
    {
        this.notice = document.querySelector('.js-notice')
        let timeout = null

        this.notify = (text, duration = 3200) =>
        {
            this.notice.textContent = text
            this.notice.classList.add('is-visible')
            clearTimeout(timeout)
            timeout = setTimeout(() => { this.notice.classList.remove('is-visible') }, duration)
        }

        this.game.inputs.gamepad.events.on('connected', (id, mappingName, calibrated) =>
        {
            const name = id.replace(/\s*\(.*\)\s*$/, '')
            if(calibrated)
                this.notify(`Controller connected: ${name} (calibrated)`)
            else if(mappingName === 'generic')
                this.notify(`Controller connected: ${name}. Unknown layout: press K to calibrate its sticks.`)
            else
                this.notify(`Controller connected: ${name}`)
            this.updateHint()
        })

        this.game.inputs.gamepad.events.on('disconnected', () =>
        {
            this.notify('Controller disconnected')
        })
    }

    // The rover can tip over on a steep crater wall; putting it back would move it without driving
    watchRover()
    {
        const upsideDown = this.game.physicalVehicle.upsideDown.active
        this.upsideDownTime = upsideDown ? (this.upsideDownTime ?? 0) + this.game.ticker.delta : 0
        if(this.upsideDownTime > 2 && !this.upsideDownNoticed)
        {
            this.upsideDownNoticed = true
            this.notify('The rover has tipped over. Press N for a new mission at the base.', 6000)
        }
        if(!upsideDown)
            this.upsideDownNoticed = false
    }

    onStart()
    {
        this.returnReason = ''
        this.previousRecord = null
        this.newMissionForm.elements.battery.value = this.mission.startBattery
        this.update()
    }

    onCycle(record, measurement)
    {
        const previous = this.previousRecord
        this.previousRecord = record

        // Reason for the return, worded once the Mission Controller has switched (see the header)
        if(record.mission_state === 'RETURNING' && previous?.mission_state !== 'RETURNING')
        {
            const limit = this.mission.parameters.AREA_LIMIT
            this.returnReason = record.distance >= limit
                ? `Edge of the exploration area: distance ${record.distance} of at most ${limit}.`
                : `The battery (${record.battery} EE) only just covers the way back (distance ${record.distance}) and the reserve.`
        }

        this.update(measurement)
    }

    update(measurement = this.mission.measurement)
    {
        const mission = this.mission
        const record = mission.record
        const values = this.values

        this.updateStatus(record)
        this.heartbeatButton.textContent = mission.heartbeatInterrupted ? 'Restore heartbeat' : 'Interrupt heartbeat'
        this.heartbeatButton.classList.toggle('is-active', mission.heartbeatInterrupted)
        this.subtitle.textContent = mission.session ? `Mission ${mission.session.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d).*$/, '$4:$5:$6')} · start battery ${mission.startBattery} EE` : 'Generated controllers in the loop'

        if(!record)
        {
            for(const value of Object.values(values))
            {
                value.textContent = '–'
                value.dataset.state = ''
            }
            values.battery.style.setProperty('--level', 0)
            values.distance.style.setProperty('--level', 0)
            this.results.completed.classList.remove('is-active')
            this.results.emergency.classList.remove('is-active')
            return
        }

        const parameters = mission.parameters
        const metres = measurement ? Math.round(measurement.physics.outside) : null
        values.second.textContent = `${record.second} s`
        values.battery.textContent = `${record.battery} EE`
        values.distance.textContent = record.distance === 0 ? '0 · in base zone' : `${record.distance} of ${parameters.AREA_LIMIT}`
        values.distance.title = metres === null ? '' : `${metres} m from the base zone · 1 unit = ${DISTANCE_UNIT} m`
        values.heartbeat.textContent = record.heartbeat ? 'received' : mission.heartbeatInterrupted ? 'interrupted' : 'none'
        values.watchdog.textContent = `${record.watchdog_counter} s`
        values.mission.textContent = record.mission_state
        values.safety.textContent = record.safety_state
        values.command.textContent = mission.state === 'failed' ? 'STOP (fail-safe)' : record.actuator_command

        values.heartbeat.dataset.state = record.heartbeat ? 'on' : 'off'
        values.mission.dataset.state = record.mission_state.toLowerCase()
        values.safety.dataset.state = record.safety_state.toLowerCase()
        values.command.dataset.state = mission.state === 'failed' ? 'emergency_stop' : record.actuator_command.toLowerCase()

        // Flash the heartbeat once per received one
        if(record.heartbeat)
        {
            values.heartbeat.classList.remove('is-flash')
            void values.heartbeat.offsetWidth
            values.heartbeat.classList.add('is-flash')
        }

        // Level behind the value: battery of BATTERY_MAX, distance of AREA_LIMIT
        values.battery.style.setProperty('--level', record.battery / parameters.BATTERY_MAX)
        values.distance.style.setProperty('--level', Math.min(record.distance / parameters.AREA_LIMIT, 1))

        this.results.completed.classList.toggle('is-active', record.mission_state === 'COMPLETED')
        this.results.emergency.classList.toggle('is-active', record.safety_state === 'EMERGENCY_STOP')
    }

    updateStatus(record)
    {
        const mission = this.mission
        const timeout = mission.parameters?.WATCHDOG_TIMEOUT ?? 3
        let tone = ''
        let title = ''
        let detail = ''

        if(mission.state === 'failed' || (!record && mission.failure))
        {
            tone = 'alert'
            title = 'Controllers unreachable'
            detail = `Integration fail-safe, not a controller decision: the rover brakes. Press N for a new mission. (${mission.failure})`
        }
        else if(!record)
        {
            title = 'Starting the controllers'
            detail = 'Generated Mission and Safety Controller, fresh for this mission.'
        }
        else if(record.safety_state === 'EMERGENCY_STOP')
        {
            tone = 'alert'
            title = record.mission_state === 'COMPLETED' ? 'Mission complete, and emergency stop' : 'Emergency stop'
            detail = `No heartbeat for ${timeout} s: the Safety Controller withdrew the permission to drive. The rover brakes and stays stopped, even if heartbeats return. Press N for a new mission.`
        }
        else if(record.mission_state === 'COMPLETED')
        {
            tone = 'done'
            title = 'Mission complete'
            detail = `The rover stands in the base zone with ${record.battery} EE left.`
        }
        else if(record.mission_state === 'RETURNING')
        {
            tone = 'return'
            title = 'Automatic return to the base'
            detail = `${this.returnReason} The driver's inputs have no effect.`
        }
        else if(record.safety_state === 'INIT')
        {
            title = 'Waiting for the first heartbeat'
            detail = 'No permission to drive yet.'
        }
        else if(record.mission_state === 'IDLE')
        {
            title = 'Mission not started'
            detail = `The battery (${record.battery} EE) is too low to start a mission.`
        }
        else
        {
            title = 'Manual driving'
            detail = 'Drive freely. Every second the controllers check the battery against the way back, and the heartbeat.'
        }

        if(mission.heartbeatInterrupted && record?.safety_state === 'OPERATIONAL' && mission.state !== 'failed')
        {
            tone = 'warning'
            detail = `Heartbeat interrupted by the operator. Without a heartbeat for ${timeout} s the Safety Controller stops the rover. Press B to restore it.`
        }

        this.status.dataset.tone = tone
        this.statusTitle.textContent = title
        this.statusDetail.textContent = detail
    }

    // Whether the generated controllers are connected (SHA-256 digests on hover)
    updateSource()
    {
        const revision = this.mission.revision
        if(!revision)
        {
            this.source.textContent = 'Generated controllers: not connected'
            return
        }

        this.source.textContent = 'Generated controllers'
        this.source.dataset.state = ''
        this.source.title = Object.entries(revision.sha256).map(([ file, hash ]) => `${file}  sha256 ${hash}`).join('\n')
    }
}
