// Regression tests for the action layer of src/Inputs/Inputs.js (start / change / end, filters) with keys of two
// devices on one action. The devices themselves are not created: the methods run on a bare instance.

import { test } from 'node:test'
import assert from 'node:assert/strict'

globalThis.document = { documentElement: { classList: { add() {}, remove() {} } } }

const { Inputs } = await import('../src/Inputs/Inputs.js')
const { Events } = await import('../src/Events.js')

function inputs(filters = [ 'mission' ])
{
    const instance = Object.create(Inputs.prototype)
    instance.events = new Events()
    instance.actions = new Map()
    instance.filters = new Set(filters)
    instance.addActions([
        { name: 'forward', categories: [ 'mission' ], keys: [ 'Keyboard.KeyW', 'Gamepad.r2' ] },
        { name: 'zoom', categories: [ 'mission' ], keys: [ 'Wheel.roll' ] }
    ])
    return instance
}

// What Inputs does with the Gamepad's events for one trigger frame: down/up first, then change
function trigger(instance, value, previous)
{
    if(value > 0 && previous === 0)
        instance.start('Gamepad.r2', value)
    if(value === 0 && previous > 0)
        instance.end('Gamepad.r2')
    if(value !== previous)
        instance.change('Gamepad.r2', value)
}

test('trigger alone: analog value, then released', () =>
{
    const i = inputs()
    const forward = i.actions.get('forward')
    trigger(i, 0.4, 0)
    assert.equal(forward.active, true)
    assert.equal(forward.value, 0.4)
    trigger(i, 0.7, 0.4)
    assert.equal(forward.value, 0.7)
    trigger(i, 0, 0.7)
    assert.equal(forward.active, false)
    assert.equal(forward.value, 0)
})

test('W held while the trigger is pressed and released: forward stays at full', () =>
{
    const i = inputs()
    const forward = i.actions.get('forward')
    i.start('Keyboard.KeyW')
    trigger(i, 0.3, 0)
    assert.equal(forward.value, 1)
    trigger(i, 0, 0.3)
    assert.equal(forward.active, true)
    assert.equal(forward.value, 1, 'before: the trigger\'s release set forward to 0 while W was held')
    i.end('Keyboard.KeyW')
    assert.equal(forward.active, false)
})

test('trigger held, W pressed and released: back to the trigger value', () =>
{
    const i = inputs()
    const forward = i.actions.get('forward')
    trigger(i, 0.5, 0)
    i.start('Keyboard.KeyW')
    assert.equal(forward.value, 1)
    i.end('Keyboard.KeyW')
    assert.equal(forward.active, true)
    assert.equal(forward.value, 0.5)
})

test('driving actions are out of reach while the overlay covers the screen, and covering it releases them', () =>
{
    const covered = inputs([ 'cinematic' ])
    trigger(covered, 1, 0)
    assert.equal(covered.actions.get('forward').active, false)

    const driving = inputs()
    trigger(driving, 1, 0)
    driving.start('Keyboard.KeyW')
    driving.setFilters([ 'cinematic' ])
    assert.equal(driving.actions.get('forward').active, false)
    assert.equal(driving.actions.get('forward').value, 0)
})

test('wheel keeps its signed value (non-toggle action)', () =>
{
    const i = inputs()
    i.start('Wheel.roll', - 2, false)
    assert.equal(i.actions.get('zoom').value, - 2)
    i.start('Wheel.roll', 1.5, false)
    assert.equal(i.actions.get('zoom').value, 1.5)
})
