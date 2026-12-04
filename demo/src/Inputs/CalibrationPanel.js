// On-screen controller calibration (K, or the "Calibrate controller" button while a controller is connected).
// It walks through the steps of GamepadCalibration.js with the controller's live axes, then shows a test view in
// which the two dots must follow the two sticks, and saves the calibration on this computer (localStorage).
//
// While it is open the controller is suspended (it drives nothing, turns no camera) and the input filter is
// 'calibration', so its keys reach only the panel: N skip a direction, R start again, - / + dead zone,
// Enter save, Delete forget the saved calibration, Esc close without saving.

import { Game } from '../Game.js'
import { CalibrationSession, STEPS, DEFAULT_DEAD_ZONE, readCalibrated } from './GamepadCalibration.js'

const CONTROL_LABELS = { steer: 'steer: left stick, left/right', drive: 'drive: left stick, up/down', lookX: 'look: right stick, left/right', lookY: 'look: right stick, up/down' }
const ARROWS = { right: [ 1, 0 ], left: [ - 1, 0 ], up: [ 0, - 1 ], down: [ 0, 1 ] }

export class CalibrationPanel
{
    constructor()
    {
        this.game = Game.getInstance()
        this.inputs = this.game.inputs
        this.gamepad = this.inputs.gamepad
        this.isOpen = false
        this.session = null

        this.setDom()
        this.setActions()
        this.setButton()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 14)
    }

    setDom()
    {
        this.element = document.createElement('section')
        this.element.className = 'calibration'
        this.element.setAttribute('aria-label', 'Controller calibration')
        this.element.innerHTML = `
            <div class="calibration-box">
                <header><h2>Controller calibration</h2><p class="js-calibration-device"></p></header>
                <p class="calibration-progress js-calibration-progress"></p>
                <svg class="calibration-sticks" viewBox="0 0 300 130" aria-hidden="true">
                    <g class="js-calibration-stick-left" transform="translate(75 62)"><circle r="46"/><text y="64">LEFT · rover</text></g>
                    <g class="js-calibration-stick-right" transform="translate(225 62)"><circle r="46"/><text y="64">RIGHT · camera</text></g>
                    <g class="js-calibration-marks"></g>
                </svg>
                <p class="calibration-instruction js-calibration-instruction"></p>
                <p class="calibration-detail js-calibration-detail"></p>
                <div class="calibration-hold"><span class="js-calibration-hold"></span></div>
                <pre class="calibration-axes js-calibration-axes"></pre>
                <footer class="js-calibration-actions"></footer>
            </div>`
        this.game.domElement.append(this.element)

        const $ = (name) => this.element.querySelector(`.js-calibration-${name}`)
        this.dom = {
            device: $('device'),
            progress: $('progress'),
            left: $('stick-left'),
            right: $('stick-right'),
            marks: $('marks'),
            instruction: $('instruction'),
            detail: $('detail'),
            hold: $('hold'),
            axes: $('axes'),
            actions: $('actions')
        }

        this.dom.actions.addEventListener('click', (event) =>
        {
            const action = event.target.closest('button')?.dataset.action
            if(action)
                this.act(action)
        })
    }

    setActions()
    {
        this.inputs.addActions([
            { name: 'calibrationOpen', categories: [ 'mission' ], keys: [ 'Keyboard.KeyK' ] },
            { name: 'calibrationClose', categories: [ 'calibration' ], keys: [ 'Keyboard.Escape' ] },
            { name: 'calibrationSkip', categories: [ 'calibration' ], keys: [ 'Keyboard.KeyN' ] },
            { name: 'calibrationRestart', categories: [ 'calibration' ], keys: [ 'Keyboard.KeyR' ] },
            { name: 'calibrationSave', categories: [ 'calibration' ], keys: [ 'Keyboard.Enter' ] },
            { name: 'calibrationForget', categories: [ 'calibration' ], keys: [ 'Keyboard.Delete', 'Keyboard.Backspace' ] },
            { name: 'calibrationDeadZoneDown', categories: [ 'calibration' ], keys: [ 'Keyboard.Minus' ] },
            { name: 'calibrationDeadZoneUp', categories: [ 'calibration' ], keys: [ 'Keyboard.Equal' ] }
        ])

        const actions = {
            calibrationOpen: 'open',
            calibrationClose: 'close',
            calibrationSkip: 'skip',
            calibrationRestart: 'restart',
            calibrationSave: 'save',
            calibrationForget: 'forget',
            calibrationDeadZoneDown: 'deadZoneDown',
            calibrationDeadZoneUp: 'deadZoneUp'
        }
        for(const [ name, action ] of Object.entries(actions))
        {
            this.inputs.events.on(name, (inputAction) =>
            {
                if(inputAction.active)
                    this.act(action)
            })
        }
    }

    // The button that opens the panel, shown while a controller is connected; it stands out when the
    // controller has no standard layout and no calibration yet
    setButton()
    {
        this.button = document.createElement('button')
        this.button.type = 'button'
        this.button.className = 'calibrate-button'
        this.button.textContent = 'Calibrate controller · K'
        this.button.addEventListener('click', () => { this.open() })
        document.querySelector('.js-ui').append(this.button)

        const update = () =>
        {
            const gamepad = this.gamepad
            document.documentElement.classList.toggle('is-gamepad-connected', gamepad.connected)
            document.documentElement.classList.toggle('is-gamepad-uncalibrated', gamepad.connected && gamepad.mappingName === 'generic' && !gamepad.getCalibration(gamepad.id))
        }
        for(const name of [ 'connected', 'disconnected', 'calibrationChange' ])
            this.gamepad.events.on(name, update)
        update()
    }

    act(action)
    {
        if(action === 'open')
            return this.open()
        if(!this.isOpen)
            return

        const session = this.session
        if(action === 'close')
            this.close()
        else if(action === 'skip')
            session?.skip()
        else if(action === 'restart')
            this.session = null
        else if(action === 'save' && session?.result())
        {
            this.gamepad.setCalibration(session.id, session.result())
            this.game.interface?.notify('Calibration saved on this computer')
            this.close()
        }
        else if(action === 'forget' && this.gamepad.raw && this.gamepad.getCalibration(this.gamepad.raw.id))
        {
            this.gamepad.setCalibration(this.gamepad.raw.id, null)
            this.game.interface?.notify('Saved calibration removed')
            this.session = null
        }
        else if((action === 'deadZoneDown' || action === 'deadZoneUp') && session?.done)
        {
            const step = action === 'deadZoneUp' ? 0.02 : - 0.02
            session.deadZone = Math.round(Math.min(0.4, Math.max(0.04, session.deadZone + step)) * 100) / 100
        }
    }

    open()
    {
        if(this.isOpen || this.game.mission?.resetting)
            return

        this.isOpen = true
        this.session = null
        this.filters = [ ...this.inputs.filters ]
        this.inputs.setFilters([ 'calibration' ])
        this.gamepad.suspended = true
        this.element.classList.add('is-open')
        document.documentElement.classList.add('is-calibrating')
    }

    close()
    {
        this.isOpen = false
        this.session = null
        this.gamepad.suspended = false
        this.gamepad.neutral.clear() // sticks must be seen at rest before they count again
        this.inputs.setFilters(this.filters)
        this.element.classList.remove('is-open')
        document.documentElement.classList.remove('is-calibrating')
    }

    update()
    {
        if(!this.isOpen)
            return

        const raw = this.gamepad.raw
        if(!raw)
        {
            this.session = null
            this.render(null)
            return
        }

        if(!this.session || this.session.id !== raw.id)
            this.session = new CalibrationSession(raw.id, this.gamepad.getCalibration(raw.id)?.deadZone ?? DEFAULT_DEAD_ZONE)

        this.session.update(raw.axes, performance.now() / 1000)
        this.render(raw)
    }

    render(raw)
    {
        const dom = this.dom
        const session = this.session
        const saved = raw ? this.gamepad.getCalibration(raw.id) : null
        const keys = []

        dom.left.classList.remove('is-target')
        dom.right.classList.remove('is-target')
        let marks = ''

        if(!raw)
        {
            dom.device.textContent = 'No controller'
            dom.progress.textContent = ''
            dom.instruction.textContent = 'Connect the controller, then move a stick'
            dom.detail.textContent = 'Browsers list a controller only after it has been used on the page.'
            dom.hold.style.width = '0'
            dom.axes.textContent = ''
            keys.push([ 'close', 'Esc close' ])
        }
        else if(!session.done)
        {
            const step = session.step
            const index = STEPS.indexOf(step)
            dom.device.textContent = raw.id
            dom.progress.textContent = `Step ${index + 1} of ${STEPS.length}`
            dom.instruction.textContent = step.text
            dom.detail.textContent = step.detail ?? 'Hold until the bar is full.'
            dom.hold.style.width = step.id === 'neutral' ? '0' : `${(session.holding?.progress ?? 0) * 100}%`

            if(step.stick)
            {
                const [ x, y ] = ARROWS[step.direction]
                const cx = step.stick === 'left' ? 75 : 225
                dom[step.stick].classList.add('is-target')
                marks = `<line class="arrow" x1="${cx}" y1="62" x2="${cx + x * 34}" y2="${62 + y * 34}"/><circle class="arrow-head" cx="${cx + x * 38}" cy="${62 + y * 38}" r="6"/>`
            }

            if(session.canSkip)
                keys.push([ 'skip', 'N skip (one direction only)' ])
            keys.push([ 'restart', 'R start again' ])
            if(saved)
                keys.push([ 'forget', 'Delete forget saved' ])
            keys.push([ 'close', 'Esc close' ])
        }
        else
        {
            const result = session.result()
            dom.device.textContent = raw.id
            dom.progress.textContent = 'Check'
            dom.hold.style.width = '0'

            if(result)
            {
                const sticks = readCalibrated(result, raw.axes)
                const dot = (cx, stick) =>
                {
                    const radius = Math.hypot(stick.x, stick.y)
                    const live = radius > result.deadZone ? ' is-live' : ''
                    return `<circle class="dead-zone" cx="${cx}" cy="62" r="${result.deadZone * 46}"/><circle class="dot${live}" cx="${cx + stick.x * 46}" cy="${62 + stick.y * 46}" r="7"/>`
                }
                marks = dot(75, sticks.left) + dot(225, sticks.right)
                dom.instruction.textContent = 'Move both sticks: each dot must follow its stick'
                dom.detail.textContent = `Left: up = forward, sideways = steer. Right: the camera. Dead zone ${result.deadZone.toFixed(2)}.`
                keys.push([ 'save', 'Enter save' ], [ 'deadZoneDown', '− dead zone' ], [ 'deadZoneUp', '+ dead zone' ])
            }
            else
            {
                dom.instruction.textContent = 'The calibration is not complete'
                dom.detail.textContent = 'Each stick direction needs its own axis. Start again.'
            }
            keys.push([ 'restart', 'R start again' ], [ 'close', 'Esc close' ])
        }

        dom.marks.innerHTML = marks

        // Live axes, with the control each one was given
        if(raw && session)
        {
            const owners = {}
            for(const [ name, control ] of Object.entries(session.controls))
                owners[control.index] = CONTROL_LABELS[name] + (control.negative === null && session.done ? ', one-sided' : '')
            dom.axes.textContent = Array.from(raw.axes, (value, index) =>
            {
                const held = session.holding?.index === index ? '◀' : ' '
                const bar = '█'.repeat(Math.round(Math.abs(value) * 8)).padEnd(8, '·')
                return `axis ${String(index).padStart(2)}  ${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}  ${value < 0 ? bar : '········'}|${value >= 0 ? bar : '········'} ${held} ${owners[index] ?? ''}`
            }).join('\n')
        }

        const actionsKey = keys.map(([ action ]) => action).join()
        if(actionsKey !== this.actionsKey)
        {
            this.actionsKey = actionsKey
            dom.actions.innerHTML = keys.map(([ action, label ]) => `<button type="button" data-action="${action}">${label}</button>`).join('')
        }
    }
}
