// Controller calibration: which axis is which stick direction, measured from the controller itself instead of
// guessed from its layout. For devices without the standard mapping (an RC transmitter in joystick mode, a
// flight stick), and usable with any controller.
//
// A calibration assigns four controls to four axes of the Gamepad API:
//   steer  left stick, left ↔ right        drive  left stick, back ↔ forward
//   lookX  right stick, left ↔ right       lookY  right stick, down ↔ up
// each with its own neutral value, the raw value at the + end (right, forward, up) and, when the axis has one,
// at the - end. So reversed axes, ranges that are not -1..1, neutral values that are not 0 and one-sided
// channels (a throttle that rests at the bottom: no - end) all read -1..1 (0..1 for one-sided). Every other
// axis is ignored. Calibrations are kept in localStorage per controller id.
//
// No DOM here: CalibrationSession is fed raw axes and a clock, so it can be tested without a browser.

const STORAGE_PREFIX = 'lunar-rover:gamepad-calibration:'
const VERSION = 1

export const DEFAULT_DEAD_ZONE = 0.12

export const STEPS = [
    { id: 'neutral', stick: null, text: 'Let go of both sticks', detail: 'A stick that does not spring back (a throttle): put it where it should mean "stop", at the bottom or in the middle.' },
    { id: 'steer+', control: 'steer', sign: 1, stick: 'left', direction: 'right', text: 'LEFT stick: push fully RIGHT and hold' },
    { id: 'steer-', control: 'steer', sign: - 1, stick: 'left', direction: 'left', text: 'LEFT stick: push fully LEFT and hold' },
    { id: 'drive+', control: 'drive', sign: 1, stick: 'left', direction: 'up', text: 'LEFT stick: push fully UP (forward) and hold' },
    { id: 'drive-', control: 'drive', sign: - 1, stick: 'left', direction: 'down', text: 'LEFT stick: pull fully DOWN (back) and hold', detail: 'A throttle that rests at the bottom has no "back": press N to skip (forward only).' },
    { id: 'lookX+', control: 'lookX', sign: 1, stick: 'right', direction: 'right', text: 'RIGHT stick: push fully RIGHT and hold' },
    { id: 'lookX-', control: 'lookX', sign: - 1, stick: 'right', direction: 'left', text: 'RIGHT stick: push fully LEFT and hold' },
    { id: 'lookY+', control: 'lookY', sign: 1, stick: 'right', direction: 'up', text: 'RIGHT stick: push fully UP and hold' },
    { id: 'lookY-', control: 'lookY', sign: - 1, stick: 'right', direction: 'down', text: 'RIGHT stick: pull fully DOWN and hold' }
]

const MOVE_THRESHOLD = 0.5   // an axis this far from its neutral value is being moved on purpose
const HOLD_TIME = 0.6        // s held there before the step counts
const NEUTRAL_TIME = 1       // s of stillness for the neutral values
const NEUTRAL_NOISE = 0.04   // largest change of an axis that still counts as still

const finite = (value) => (Number.isFinite(value) ? value : 0)
const clamp01 = (value) => Math.max(0, Math.min(1, value))

/**
 * Reading
 */

// One control: -1..1, + toward its + end; 0 at neutral and on the side it does not have
export function controlValue(control, axes)
{
    if(!control)
        return 0

    const delta = finite(axes[control.index]) - control.center
    const positive = control.positive - control.center

    if(delta * positive >= 0)
        return positive === 0 ? 0 : clamp01(delta / positive)

    if(control.negative === null || control.negative === undefined || control.negative === control.center)
        return 0

    return - clamp01(delta / (control.negative - control.center))
}

// Both sticks in the Gamepad API's standard convention (x + right, y + down), as Gamepad.js joysticks expect
export function readCalibrated(calibration, axes)
{
    const controls = calibration.controls
    return {
        left: { x: controlValue(controls.steer, axes), y: - controlValue(controls.drive, axes) },
        right: { x: controlValue(controls.lookX, axes), y: - controlValue(controls.lookY, axes) }
    }
}

export function isValidCalibration(calibration)
{
    if(!calibration || calibration.version !== VERSION || typeof calibration.id !== 'string' || !calibration.controls)
        return false

    const indexes = []
    for(const name of [ 'steer', 'drive', 'lookX', 'lookY' ])
    {
        const control = calibration.controls[name]
        if(!control || !Number.isInteger(control.index) || control.index < 0)
            return false
        if(!Number.isFinite(control.center) || !Number.isFinite(control.positive) || control.positive === control.center)
            return false
        if(control.negative !== null && !Number.isFinite(control.negative))
            return false
        indexes.push(control.index)
    }

    return new Set(indexes).size === indexes.length && Number.isFinite(calibration.deadZone)
}

/**
 * Storage (localStorage when the browser has it; nothing is kept otherwise)
 */

function storage()
{
    try
    {
        return globalThis.localStorage ?? null
    }
    catch
    {
        return null
    }
}

export function loadCalibration(id)
{
    try
    {
        const calibration = JSON.parse(storage()?.getItem(STORAGE_PREFIX + id) ?? 'null')
        return isValidCalibration(calibration) && calibration.id === id ? calibration : null
    }
    catch
    {
        return null
    }
}

export function saveCalibration(calibration)
{
    try
    {
        storage()?.setItem(STORAGE_PREFIX + calibration.id, JSON.stringify(calibration))
        return true
    }
    catch
    {
        return false
    }
}

export function forgetCalibration(id)
{
    try
    {
        storage()?.removeItem(STORAGE_PREFIX + id)
    }
    catch
    {
        // Nothing kept
    }
}

/**
 * Session: walks through STEPS from the raw axes it is given
 */

export class CalibrationSession
{
    constructor(id, deadZone = DEFAULT_DEAD_ZONE)
    {
        this.id = id
        this.deadZone = deadZone
        this.stepIndex = 0
        this.center = null
        this.controls = {}
        this.window = []    // neutral step: recent samples
        this.hold = null    // direction steps: { index, since, extreme }
        this.done = false
    }

    get step()
    {
        return STEPS[this.stepIndex] ?? null
    }

    // Steps for the - end of a control can be skipped (one-sided channel)
    get canSkip()
    {
        return !this.done && this.step?.sign === - 1
    }

    // Axis currently held for the step, for the panel
    get holding()
    {
        return this.hold ? { index: this.hold.index, progress: clamp01((this.hold.last - this.hold.since) / HOLD_TIME) } : null
    }

    update(rawAxes, time)
    {
        if(this.done || !rawAxes)
            return

        const axes = Array.from(rawAxes, finite)
        const step = this.step

        if(step.id === 'neutral')
            this.updateNeutral(axes, time)
        else
            this.updateDirection(step, axes, time)
    }

    updateNeutral(axes, time)
    {
        this.window.push({ time, axes })
        while(this.window.length && time - this.window[0].time > NEUTRAL_TIME)
            this.window.shift()

        // Restart the window on any movement
        const first = this.window[0].axes
        if(axes.some((value, index) => Math.abs(value - first[index]) > NEUTRAL_NOISE))
        {
            this.window = [ { time, axes } ]
            return
        }

        if(time - this.window[0].time >= NEUTRAL_TIME * 0.98 && this.window.length >= 5)
        {
            this.center = axes.map((_, index) => this.window.reduce((sum, sample) => sum + sample.axes[index], 0) / this.window.length)
            this.next()
        }
    }

    updateDirection(step, axes, time)
    {
        const assigned = this.controls[step.control]
        const taken = new Set(Object.entries(this.controls).filter(([ name ]) => name !== step.control).map(([ , control ]) => control.index))

        // The + end finds the axis (any one not taken by another control); the - end must be the same axis,
        // moved to the other side of its neutral value
        let best = null
        for(let index = 0; index < axes.length; index++)
        {
            if(taken.has(index) || (assigned && index !== assigned.index) || index >= this.center.length)
                continue

            const delta = axes[index] - this.center[index]
            if(assigned && Math.sign(delta) === Math.sign(assigned.positive - assigned.center))
                continue

            if(Math.abs(delta) >= MOVE_THRESHOLD && (best === null || Math.abs(delta) > Math.abs(best.delta)))
                best = { index, delta }
        }

        if(!best)
        {
            this.hold = null
            return
        }

        if(!this.hold || this.hold.index !== best.index)
            this.hold = { index: best.index, since: time, last: time, extreme: axes[best.index] }

        this.hold.last = time
        if(Math.abs(axes[best.index] - this.center[best.index]) > Math.abs(this.hold.extreme - this.center[best.index]))
            this.hold.extreme = axes[best.index]

        if(time - this.hold.since >= HOLD_TIME)
        {
            if(step.sign === 1)
                this.controls[step.control] = { index: best.index, center: this.center[best.index], positive: this.hold.extreme, negative: null }
            else
                assigned.negative = this.hold.extreme

            this.next()
        }
    }

    skip()
    {
        if(this.canSkip)
            this.next()
    }

    next()
    {
        this.hold = null
        this.window = []
        this.stepIndex++
        if(this.stepIndex >= STEPS.length)
            this.done = true
    }

    // The calibration, once every step is done
    result()
    {
        if(!this.done)
            return null

        const calibration = { version: VERSION, id: this.id, deadZone: this.deadZone, controls: structuredClone(this.controls) }
        return isValidCalibration(calibration) ? calibration : null
    }
}
