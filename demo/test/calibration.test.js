// Tests for src/Inputs/GamepadCalibration.js (reading, session, storage) and its use in src/Inputs/Gamepad.js.
// A simulated RC transmitter is calibrated frame by frame, as the panel does with the live axes.

import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

globalThis.document = { documentElement: { classList: { add() {}, remove() {} } } }

// localStorage stand-in
const store = new Map()
Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key) },
    configurable: true
})

let pads = []
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true })

const { CalibrationSession, STEPS, controlValue, readCalibrated, isValidCalibration, loadCalibration, saveCalibration } = await import('../src/Inputs/GamepadCalibration.js')
const { Gamepad } = await import('../src/Inputs/Gamepad.js')

const RADIO = 'ExpressLRS Joystick (Vendor: e502 Product: bbab)'

// A transmitter whose layout is unlike any gamepad:
//   left stick ↔   axis 5, reversed (right = -0.98), centre +0.01
//   left stick ↕   axis 3, throttle that stays put; rests at the bottom (-0.99): one-sided
//   right stick ↔  axis 0, centre +0.002, right = +1
//   right stick ↕  axis 1, reversed (up = -0.97), centre +0.021
//   axis 2 stuck at -0.999, axis 4 picks up crosstalk from the left stick, axes 6-9 idle
function radioAxes({ steer = 0, drive = 0, lookX = 0, lookY = 0 } = {}, noise = 0)
{
    const axes = [ 0.002, 0.021, - 0.999, - 0.99, 0, 0.01, 0.001, 0, 0, 0 ]
    axes[5] = 0.01 - steer * 0.99
    axes[3] = - 0.99 + Math.max(0, drive) * 1.96
    axes[0] = 0.002 + lookX * 0.998
    axes[1] = 0.021 - lookY * 0.99
    axes[4] = steer * 0.35 // crosstalk, below the move threshold
    return axes.map((value) => value + noise * (Math.random() - 0.5))
}

// Runs the session at 60 Hz for `seconds` with the stick positions given
function feed(session, clock, seconds, sticks, noise = 0.004)
{
    for(let t = 0; t < seconds; t += 1 / 60)
    {
        clock.time += 1 / 60
        session.update(radioAxes(sticks, noise), clock.time)
    }
}

function calibrateRadio()
{
    const session = new CalibrationSession(RADIO)
    const clock = { time: 0 }
    feed(session, clock, 1.5, {})                       // neutral, throttle at the bottom
    feed(session, clock, 1, { steer: 1 })               // left stick right
    feed(session, clock, 1, { steer: - 1 })             // left stick left
    feed(session, clock, 1, { drive: 1 })               // throttle up
    assert.equal(session.step.id, 'drive-')
    assert.equal(session.canSkip, true)
    session.skip()                                      // a throttle at the bottom has no "back"
    feed(session, clock, 1, { lookX: 1 })
    feed(session, clock, 1, { lookX: - 1 })
    feed(session, clock, 1, { lookY: 1 })
    feed(session, clock, 1, { lookY: - 1 })
    return session
}

beforeEach(() =>
{
    store.clear()
    pads = []
})

test('reading: reversed axis, offset centre, asymmetric range', () =>
{
    const control = { index: 2, center: 0.1, positive: - 0.8, negative: 0.9 }
    assert.equal(controlValue(control, [ 0, 0, 0.1 ]), 0)
    assert.equal(controlValue(control, [ 0, 0, - 0.8 ]), 1)
    assert.ok(Math.abs(controlValue(control, [ 0, 0, - 0.35 ]) - 0.5) < 1e-9)
    assert.equal(controlValue(control, [ 0, 0, 0.9 ]), - 1)
    assert.equal(controlValue(control, [ 0, 0, 2 ]), - 1, 'clamped')
})

test('reading: one-sided channel gives 0..1 only', () =>
{
    const throttle = { index: 0, center: - 0.99, positive: 0.97, negative: null }
    assert.equal(controlValue(throttle, [ - 0.99 ]), 0)
    assert.equal(controlValue(throttle, [ - 1 ]), 0)
    assert.equal(controlValue(throttle, [ 0.97 ]), 1)
})

test('reading: missing or broken axis reads 0', () =>
{
    const control = { index: 7, center: 0, positive: 1, negative: - 1 }
    assert.equal(controlValue(control, [ 0.5 ]), 0)
    assert.equal(controlValue(control, [ 0, 0, 0, 0, 0, 0, 0, NaN ]), 0)
})

test('session: finds each axis, its direction, centre and range; unassigned axes stay unassigned', () =>
{
    const session = calibrateRadio()
    assert.equal(session.done, true)

    const calibration = session.result()
    assert.ok(calibration, 'complete calibration')
    const { steer, drive, lookX, lookY } = calibration.controls
    assert.equal(steer.index, 5)
    assert.ok(steer.positive < steer.center, 'steer reversed')
    assert.equal(drive.index, 3)
    assert.equal(drive.negative, null, 'one-sided throttle')
    assert.ok(Math.abs(drive.center + 0.99) < 0.01)
    assert.equal(lookX.index, 0)
    assert.equal(lookY.index, 1)
    assert.ok(lookY.positive < lookY.center, 'look up reversed')

    // Standard convention out: x + right, y + down (pulled back)
    const read = (sticks) => readCalibrated(calibration, radioAxes(sticks, 0))
    const near = (a, b) => Math.abs(a - b) < 0.03
    assert.ok(near(read({ steer: 1 }).left.x, 1))
    assert.ok(near(read({ steer: - 1 }).left.x, - 1))
    assert.ok(near(read({ drive: 1 }).left.y, - 1))
    assert.ok(near(read({ drive: 0.5 }).left.y, - 0.5))
    assert.ok(near(read({ lookX: - 1 }).right.x, - 1))
    assert.ok(near(read({ lookY: 1 }).right.y, - 1))
    assert.ok(near(read({ lookY: - 1 }).right.y, 1))

    // Isolation: each stick moves only its own values
    const left = read({ steer: 1, drive: 1 })
    assert.ok(near(left.right.x, 0) && near(left.right.y, 0), 'left stick does not move the camera')
    const right = read({ lookX: 1, lookY: 1 })
    assert.ok(near(right.left.x, 0) && near(right.left.y, 0), 'right stick does not drive')
})

test('session: the neutral step waits for stillness; a stick moved meanwhile restarts it', () =>
{
    const session = new CalibrationSession(RADIO)
    const clock = { time: 0 }
    feed(session, clock, 0.6, {})
    feed(session, clock, 0.3, { lookX: 0.3 })
    feed(session, clock, 0.6, {})
    assert.equal(session.step.id, 'neutral')
    feed(session, clock, 0.6, {})
    assert.equal(session.step.id, 'steer+')
})

test('session: a short flick does not count, and the - end must be the same axis', () =>
{
    const session = new CalibrationSession(RADIO)
    const clock = { time: 0 }
    feed(session, clock, 1.5, {})
    feed(session, clock, 0.3, { steer: 1 })
    feed(session, clock, 0.2, {})
    assert.equal(session.step.id, 'steer+', 'flick shorter than the hold time')
    feed(session, clock, 1, { steer: 1 })
    assert.equal(session.step.id, 'steer-')
    feed(session, clock, 1, { lookX: 1 })
    assert.equal(session.step.id, 'steer-', 'another axis does not complete the - end')
    feed(session, clock, 1, { steer: 1 })
    assert.equal(session.step.id, 'steer-', 'the same side again does not complete it')
    feed(session, clock, 1, { steer: - 1 })
    assert.equal(session.step.id, 'drive+')
})

test('session: + ends cannot be skipped, and an incomplete session gives nothing', () =>
{
    const session = new CalibrationSession(RADIO)
    const clock = { time: 0 }
    feed(session, clock, 1.5, {})
    session.skip()
    assert.equal(session.step.id, 'steer+')
    assert.equal(session.result(), null)
    assert.equal(STEPS.length, 9)
})

test('storage: saved, loaded, refused when invalid or corrupted', () =>
{
    const calibration = calibrateRadio().result()
    assert.ok(saveCalibration(calibration))
    assert.deepEqual(loadCalibration(RADIO), calibration)
    assert.equal(loadCalibration('another pad'), null)

    const duplicate = structuredClone(calibration)
    duplicate.controls.lookX.index = duplicate.controls.steer.index
    assert.equal(isValidCalibration(duplicate), false)

    store.set(`lunar-rover:gamepad-calibration:${RADIO}`, '{ not json')
    assert.equal(loadCalibration(RADIO), null)
})

const radioPad = (sticks = {}) => ({ id: RADIO, mapping: '', index: 0, connected: true, axes: radioAxes(sticks, 0), buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })) })

test('gamepad: a calibrated radio drives with the left stick and looks with the right one', () =>
{
    const gamepad = new Gamepad()
    gamepad.setCalibration(RADIO, calibrateRadio().result())

    pads = [ radioPad() ]
    for(let i = 0; i < 5; i++)
        gamepad.update()
    assert.equal(gamepad.calibrated, true)
    assert.equal(gamepad.joysticks.left.active, false, 'neutral: no input')
    assert.equal(gamepad.joysticks.right.active, false, 'neutral: no camera')

    pads = [ radioPad({ steer: - 0.7, drive: 0.8 }) ]       // diagonal: forward and left
    gamepad.update()
    assert.ok(gamepad.joysticks.left.safeX < - 0.5)
    assert.ok(gamepad.joysticks.left.safeY < - 0.6)
    assert.equal(gamepad.joysticks.right.active, false)

    pads = [ radioPad({ steer: - 0.7, drive: 0.8, lookX: 1, lookY: - 0.6 }) ] // both sticks at once
    gamepad.update()
    assert.ok(gamepad.joysticks.left.safeX < - 0.5 && gamepad.joysticks.left.safeY < - 0.6)
    assert.ok(gamepad.joysticks.right.safeX > 0.9 && gamepad.joysticks.right.safeY > 0.4)

    pads = [ radioPad() ]
    gamepad.update()
    assert.equal(gamepad.joysticks.left.active, false)
    assert.equal(gamepad.joysticks.right.active, false)
})

test('gamepad: the calibration is there after a reload (new instance, same storage)', () =>
{
    new Gamepad().setCalibration(RADIO, calibrateRadio().result())

    const reloaded = new Gamepad()
    const connected = []
    reloaded.events.on('connected', (id, layout, calibrated) => connected.push(calibrated))
    pads = [ radioPad() ]
    reloaded.update()
    pads = [ radioPad({ drive: 1 }) ]
    reloaded.update()
    assert.deepEqual(connected, [ true ])
    assert.ok(reloaded.joysticks.left.safeY < - 0.9)
})

test('gamepad: throttle left up while connecting gives nothing until brought back to rest', () =>
{
    const gamepad = new Gamepad()
    gamepad.setCalibration(RADIO, calibrateRadio().result())
    pads = [ radioPad({ drive: 0.6 }) ]
    for(let i = 0; i < 5; i++)
        gamepad.update()
    assert.equal(gamepad.joysticks.left.active, false)

    pads = [ radioPad() ]
    gamepad.update()
    pads = [ radioPad({ drive: 0.6 }) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.left.active, true)
})

test('gamepad: suspended while calibrating, no input; raw axes still read', () =>
{
    const gamepad = new Gamepad()
    gamepad.setCalibration(RADIO, calibrateRadio().result())
    pads = [ radioPad() ]
    gamepad.update()
    gamepad.suspended = true
    pads = [ radioPad({ drive: 1, lookX: 1 }) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.left.active, false)
    assert.equal(gamepad.joysticks.right.active, false)
    assert.ok(gamepad.raw.axes[3] > 0.9)
})

test('gamepad: disconnect clears a calibrated stick in use; forgetting the calibration goes back to the safe layout', () =>
{
    const gamepad = new Gamepad()
    gamepad.setCalibration(RADIO, calibrateRadio().result())
    pads = [ radioPad() ]
    gamepad.update()
    pads = [ radioPad({ drive: 1, lookX: 1 }) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.left.active, true)

    pads = []
    gamepad.update()
    assert.equal(gamepad.joysticks.left.active, false)
    assert.equal(gamepad.joysticks.right.active, false)

    gamepad.setCalibration(RADIO, null)
    assert.equal(loadCalibration(RADIO), null)
    pads = [ radioPad() ]
    gamepad.update()
    assert.equal(gamepad.calibrated, false)
    assert.equal(gamepad.mappingName, 'generic')
    assert.equal(gamepad.joysticks.right.active, false)
})

test('standard pad without calibration is unchanged', () =>
{
    const gamepad = new Gamepad()
    pads = [ { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard', index: 0, connected: true, axes: [ 0, 0, 0, 0 ], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) } ]
    gamepad.update()
    pads[0].axes = [ 0, - 1, 0.8, 0 ]
    gamepad.update()
    assert.equal(gamepad.calibrated, false)
    assert.equal(gamepad.joysticks.left.safeY, - 1)
    assert.ok(gamepad.joysticks.right.safeX > 0.7)
})
