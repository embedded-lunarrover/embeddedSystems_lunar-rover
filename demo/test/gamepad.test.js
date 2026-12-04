// Regression tests for src/Inputs/Gamepad.js: run with `npm test` (node:test, no browser).
// navigator.getGamepads() and document are stubbed; each test drives Gamepad.update() frame by frame.

import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

globalThis.document = { documentElement: { classList: { add() {}, remove() {} } } }

let pads = []
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true })

const { Gamepad } = await import('../src/Inputs/Gamepad.js')

// A pad as the Gamepad API gives it
function pad({ id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', mapping = 'standard', index = 0, axes = [ 0, 0, 0, 0 ], buttons = 17 } = {})
{
    const values = Array.isArray(buttons) ? buttons : new Array(buttons).fill(0)
    return { id, mapping, index, connected: true, axes: [ ...axes ], buttons: values.map((value) => ({ value, pressed: value > 0.5 })) }
}

function standard(overrides = {})
{
    const p = pad()
    for(const [ index, value ] of Object.entries(overrides.axes ?? {}))
        p.axes[index] = value
    for(const [ index, value ] of Object.entries(overrides.buttons ?? {}))
        p.buttons[index] = { value, pressed: value > 0.5 }
    return p
}

// Recorded from the physical controller this bug was found with (Chrome 1xx on macOS, Bluetooth LE):
// throttle at the bottom, everything else centred
const expressLRS = () => pad({
    id: 'ExpressLRS Joystick (Vendor: e502 Product: bbab)',
    mapping: '',
    axes: [ 0.0006, 0.0213, - 0.9988, 0.0201, 0.0006, 0.0006, 0.0006, 0, 0, 0 ],
    buttons: 16
})

// Records every event the module emits
function record(gamepad)
{
    const log = []
    for(const name of [ 'down', 'up', 'change', 'connected', 'disconnected' ])
        gamepad.events.on(name, (...args) => log.push([ name, args[0]?.name ?? args[0] ]))
    return log
}

const isNeutral = (gamepad) =>
    !gamepad.joysticks.left.active && !gamepad.joysticks.right.active &&
    gamepad.joysticks.right.safeX === 0 && gamepad.joysticks.right.safeY === 0 &&
    gamepad.joysticks.left.safeX === 0 &&
    Object.values(gamepad.buttons).every((button) => button.value === 0 && !button.pressed)

let gamepad
let log
beforeEach(() =>
{
    pads = []
    gamepad = new Gamepad()
    log = record(gamepad)
})

test('standard pad at rest: connected, no input at all', () =>
{
    pads = [ standard() ]
    for(let i = 0; i < 10; i++)
        gamepad.update()

    assert.equal(gamepad.connected, true)
    assert.equal(gamepad.mappingName, 'standard')
    assert.ok(isNeutral(gamepad))
    assert.deepEqual(log, [ [ 'connected', pads[0].id ] ])
})

test('stick drift inside the dead zone gives no camera or steering input', () =>
{
    pads = [ standard({ axes: { 0: 0.12, 1: - 0.08, 2: 0.15, 3: 0.11 } }) ]
    for(let i = 0; i < 10; i++)
        gamepad.update()

    assert.ok(isNeutral(gamepad))
})

test('right stick past the dead zone turns the camera, and stops when released', () =>
{
    pads = [ standard() ]
    gamepad.update()
    pads = [ standard({ axes: { 2: 0.8 } }) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.right.active, true)
    assert.ok(gamepad.joysticks.right.safeX > 0.7)

    pads = [ standard() ]
    gamepad.update()
    assert.equal(gamepad.joysticks.right.active, false)
    assert.equal(gamepad.joysticks.right.safeX, 0)
})

test('left stick steers, triggers are analog 0..1 (RT r2, LT l2)', () =>
{
    pads = [ standard() ]
    gamepad.update()
    pads = [ standard({ axes: { 0: - 1 }, buttons: { 6: 0.5, 7: 1 } }) ]
    gamepad.update()

    assert.equal(gamepad.joysticks.left.safeX, - 1)
    assert.equal(gamepad.joysticks.right.active, false)
    assert.equal(gamepad.buttons.r2.value, 1)
    assert.ok(gamepad.buttons.l2.value > 0.4 && gamepad.buttons.l2.value < 0.5)
    assert.ok(log.some(([ name, key ]) => name === 'down' && key === 'r2'))
})

test('physical ExpressLRS transmitter (10 axes, no mapping) is not read as a DualSense', () =>
{
    pads = [ expressLRS() ]
    for(let i = 0; i < 60; i++)
        gamepad.update()

    assert.equal(gamepad.mappingName, 'generic')
    assert.ok(isNeutral(gamepad), 'throttle at -1 must not turn the camera, centred channels must not press L2 / R2')
    assert.deepEqual(log.map(([ name ]) => name), [ 'connected' ])
})

test('unknown non-standard device: no right stick and no triggers are guessed', () =>
{
    pads = [ pad({ id: 'Generic USB Joystick', mapping: '', axes: [ 0, 0, 0.9, - 1, 0.5, 0, 0 ], buttons: 12 }) ]
    for(let i = 0; i < 5; i++)
        gamepad.update()

    assert.equal(gamepad.mappingName, 'generic')
    assert.ok(isNeutral(gamepad))

    // X / Y still steer
    pads = [ pad({ id: 'Generic USB Joystick', mapping: '', axes: [ - 0.9, 0, 0.9, - 1, 0.5, 0, 0 ], buttons: 12 }) ]
    gamepad.update()
    assert.ok(gamepad.joysticks.left.safeX < - 0.8)
})

test('Firefox DualSense layouts are still used for a Sony pad (folio)', () =>
{
    // Firefox on Windows: right stick on axes 2 / 5, L2 / R2 on axes 3 / 4 (-1 at rest), D-pad on axis 9
    const sony = (axes) => pad({ id: '054c-0ce6-DualSense Wireless Controller', mapping: '', axes, buttons: 15 })
    pads = [ sony([ 0, 0, 0, - 1, - 1, 0, 0, 0, 0, 1.2857 ]) ]
    gamepad.update()
    assert.equal(gamepad.mappingName, 'windowsFirefoxPS5')
    assert.ok(isNeutral(gamepad))

    pads = [ sony([ 0, 0, 0.9, - 1, 1, 0, 0, 0, 0, 1.2857 ]) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.right.active, true)
    assert.equal(gamepad.buttons.r2.value, 1)
    assert.equal(gamepad.buttons.l2.value, 0)

    const macSony = pad({ id: '054c-0ce6-DualSense Wireless Controller', mapping: '', axes: [ 0, 0, 0, 0, - 1, - 1, 1.2857 ], buttons: 15, index: 1 })
    const other = new Gamepad()
    pads = [ macSony ]
    other.update()
    assert.equal(other.mappingName, 'macOSFirefoxPS5')
})

test('trigger axis that reads 0 before it is first touched is not half pressed', () =>
{
    // Browsers can report an untouched trigger axis near 0 (= 0.5 once mapped to 0..1) until it first moves
    const sony = (l2, r2) => pad({ id: '054c-0ce6-DualSense Wireless Controller', mapping: '', axes: [ 0, 0, 0, l2, r2, 0, 0, 0, 0, 1.2857 ], buttons: 15 })
    pads = [ sony(0.02, 0.01) ]
    for(let i = 0; i < 5; i++)
        gamepad.update()
    assert.equal(gamepad.buttons.l2.value, 0)
    assert.equal(gamepad.buttons.r2.value, 0)

    // Released once (-1), then pressed: counts
    pads = [ sony(0.02, - 1) ]
    gamepad.update()
    pads = [ sony(0.02, 0.01) ]
    gamepad.update()
    assert.ok(gamepad.buttons.r2.value > 0.45)
    assert.equal(gamepad.buttons.l2.value, 0)
})

test('stick or trigger held while connecting gives nothing until it has been at rest', () =>
{
    pads = [ standard({ axes: { 0: 1, 2: - 1 }, buttons: { 7: 1 } }) ]
    for(let i = 0; i < 5; i++)
        gamepad.update()
    assert.ok(isNeutral(gamepad))

    pads = [ standard() ]
    gamepad.update()
    pads = [ standard({ axes: { 0: 1, 2: - 1 }, buttons: { 7: 1 } }) ]
    gamepad.update()
    assert.equal(gamepad.joysticks.left.safeX, 1)
    assert.equal(gamepad.joysticks.right.safeX, - 1)
    assert.equal(gamepad.buttons.r2.value, 1)
})

test('disconnect releases everything held; reconnect works again', () =>
{
    pads = [ standard() ]
    gamepad.update()
    pads = [ standard({ axes: { 0: 1, 2: 1 }, buttons: { 0: 1, 7: 1 } }) ]
    gamepad.update()
    assert.equal(gamepad.buttons.r2.pressed, true)

    pads = [ null, null, null, null ]
    gamepad.update()
    assert.equal(gamepad.connected, false)
    assert.ok(isNeutral(gamepad))
    const ups = log.filter(([ name ]) => name === 'up').map(([ , key ]) => key).sort()
    assert.deepEqual(ups, [ 'cross', 'r2' ])
    assert.equal(log.at(-1)[0], 'disconnected')

    // Still nothing on the following frames
    gamepad.update()
    assert.ok(isNeutral(gamepad))

    // Reconnected with the trigger still held: ignored until released once
    pads = [ standard({ buttons: { 7: 1 } }) ]
    gamepad.update()
    assert.equal(gamepad.connected, true)
    assert.equal(gamepad.buttons.r2.value, 0)
    pads = [ standard() ]
    gamepad.update()
    pads = [ standard({ buttons: { 7: 1 } }) ]
    gamepad.update()
    assert.equal(gamepad.buttons.r2.value, 1)
})

test('a standard pad is preferred to another device, and a change of device releases the old one', () =>
{
    const xbox = standard()
    const radio = { ...expressLRS(), index: 1 }
    pads = [ xbox, radio ]
    gamepad.update()
    assert.equal(gamepad.mappingName, 'standard')
    assert.equal(gamepad.id, xbox.id)

    pads = [ standard({ buttons: { 7: 1 } }), radio ]
    gamepad.update()
    assert.equal(gamepad.buttons.r2.pressed, true)

    // The pad goes, the radio stays: the held trigger is released and the radio gives no input at rest
    pads = [ null, radio ]
    gamepad.update()
    assert.equal(gamepad.id, radio.id)
    assert.ok(isNeutral(gamepad))
    assert.deepEqual(log.map(([ name ]) => name), [ 'connected', 'down', 'change', 'up', 'disconnected', 'connected' ])
})

test('unknown device: a button held (a switch left on) while connecting fires nothing until released', () =>
{
    const radio = (start) => { const p = expressLRS(); p.buttons[9] = { value: start, pressed: start > 0.5 }; return p }
    pads = [ radio(1) ]
    for(let i = 0; i < 5; i++)
        gamepad.update()
    assert.equal(gamepad.buttons.start.pressed, false)
    assert.deepEqual(log.map(([ name ]) => name), [ 'connected' ])

    pads = [ radio(0) ]
    gamepad.update()
    pads = [ radio(1) ]
    gamepad.update()
    assert.equal(gamepad.buttons.start.pressed, true)
    assert.ok(log.some(([ name, key ]) => name === 'down' && key === 'start'))
})

test('standard pad: the button press that wakes the pad counts (folio)', () =>
{
    pads = [ standard({ buttons: { 0: 1 } }) ]
    gamepad.update()
    assert.equal(gamepad.buttons.cross.pressed, true)
    assert.ok(log.some(([ name, key ]) => name === 'down' && key === 'cross'))
})

test('missing axes and buttons read 0, never NaN', () =>
{
    pads = [ pad({ axes: [ 0.5 ], buttons: 4 }) ]
    gamepad.update()
    for(const joystick of Object.values(gamepad.joysticks))
        for(const value of [ joystick.x, joystick.y, joystick.safeX, joystick.safeY, joystick.radius ])
            assert.ok(Number.isFinite(value))
    for(const button of Object.values(gamepad.buttons))
        assert.ok(Number.isFinite(button.value))
})
