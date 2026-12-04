// The return rule (src/Mission/ReturnRule.js): brake straight, turn in place towards the base, drive straight, stop
// in the zone. The physical behaviour is measured in the 3D world (adapter/check_runs.py); these are the rule's
// decisions alone.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALIGNED, ARRIVAL_SPEED, PIVOT_MIN, PIVOT_SPEED, RETURN_SPEED, headingError, returnRule } from '../src/Mission/ReturnRule.js'

const base = { x: 0, z: 0 }
const rover = (overrides) => ({ x: 0, z: 100, forwardX: 0, forwardZ: 1, velocityX: 0, velocityZ: 0, forwardSpeed: 0, speed: 0, phase: 'turning', pivoting: 0, ...overrides })

test('heading error: + when the target is to the left (+x when facing +z)', () =>
{
    assert.ok(Math.abs(headingError(0, 1, 0, 10)) < 1e-9)
    assert.ok(headingError(0, 1, 10, 10) > 0)
    assert.ok(headingError(0, 1, - 10, 10) < 0)
    assert.ok(Math.abs(Math.abs(headingError(0, 1, 0, - 10)) - Math.PI) < 1e-9)
})

test('fast and facing away: full brake with the wheels straight, no turning yet', () =>
{
    const values = returnRule(rover({ velocityZ: 5, forwardSpeed: 5, speed: 5, forwardX: 0.1 }), base, 85, 0.1)
    assert.deepEqual(values, { accelerating: 0, steering: 0, braking: 1, boosting: 0, pivoting: 0, phase: 'turning' })
})

test('slow and facing away: turns in place, full rate, no throttle and no brake', () =>
{
    const values = returnRule(rover({ speed: PIVOT_SPEED - 0.1, forwardX: 0.1 }), base, 85, 0.1)
    assert.equal(values.phase, 'turning')
    assert.equal(Math.abs(values.pivoting), 1)
    assert.deepEqual([ values.accelerating, values.braking, values.steering ], [ 0, 0, 0 ])
})

test('turns in place towards the base: + (left) when the base is to the left', () =>
{
    // From z = 100 the base lies towards -z: facing +x that is to the left (+), facing -x to the right (-)
    assert.ok(returnRule(rover({ forwardX: 1, forwardZ: 0 }), base, 85, 0.1).pivoting > 0)
    assert.ok(returnRule(rover({ forwardX: - 1, forwardZ: 0 }), base, 85, 0.1).pivoting < 0)
})

test('turning in place slows down near the heading, but not below PIVOT_MIN', () =>
{
    const angle = ALIGNED * 1.5
    const values = returnRule(rover({ forwardX: Math.sin(angle), forwardZ: - Math.cos(angle) }), base, 85, 0.1)
    assert.equal(values.phase, 'turning')
    assert.ok(Math.abs(values.pivoting) < 1 && Math.abs(values.pivoting) >= PIVOT_MIN)
})

test('turning in place: a little drift does not switch back to braking', () =>
{
    const drifting = rover({ speed: PIVOT_SPEED * 1.5, pivoting: 1, forwardX: 0.5, forwardZ: 0.86 })
    assert.notEqual(returnRule(drifting, base, 85, 0.1).pivoting, 0)
    assert.equal(returnRule({ ...drifting, pivoting: 0 }, base, 85, 0.1).braking, 1)
})

test('facing straight away: the side to turn to is kept, no flipping at 180°', () =>
{
    // The base is behind the rover, very slightly to one side or the other
    for(const side of [ 1e-3, - 1e-3 ])
        for(const kept of [ 1, - 1 ])
            assert.equal(Math.sign(returnRule(rover({ forwardX: side, pivoting: kept }), base, 85, 0.1).pivoting), kept)

    // Once the base is clearly to one side, the rule turns towards it
    assert.equal(Math.sign(returnRule(rover({ forwardX: 0.8, forwardZ: 0.6, pivoting: - 1 }), base, 85, 0.1).pivoting), 1)
})

test('facing the base and not moving away: homing, full speed far out', () =>
{
    const values = returnRule(rover({ forwardZ: - 1, speed: 1, forwardSpeed: 1, velocityZ: - 1 }), base, 85, 0.1)
    assert.equal(values.phase, 'homing')
    assert.equal(values.accelerating, 1)
    assert.equal(values.pivoting, 0)
    assert.ok(Math.abs(values.steering) < 1e-9)
})

test('facing the base but sliding away from it: still turning', () =>
{
    const values = returnRule(rover({ forwardZ: - 1, speed: 2, forwardSpeed: - 2, velocityZ: 2 }), base, 85, 0.1)
    assert.equal(values.phase, 'turning')
})

test('homing slows down towards the zone and corrects the heading', () =>
{
    const angle = ALIGNED * 0.5
    const facing = { forwardX: - Math.sin(angle), forwardZ: - Math.cos(angle) }
    const near = returnRule(rover({ ...facing, phase: 'homing', forwardSpeed: RETURN_SPEED, speed: RETURN_SPEED }), base, 1, 0.1)
    assert.ok(near.accelerating < 0) // above the arrival speed: slows down
    assert.ok(near.steering < 0 === headingError(facing.forwardX, facing.forwardZ, 0, - 100) < 0)

    const arriving = returnRule(rover({ ...facing, phase: 'homing', forwardSpeed: ARRIVAL_SPEED, speed: ARRIVAL_SPEED }), base, 0.01, 0.1)
    assert.ok(Math.abs(arriving.accelerating) < 0.05)
})

test('inside the base zone: full brake, standing once slow', () =>
{
    assert.deepEqual(returnRule(rover({ phase: 'homing', speed: 0.5 }), base, 0, 0.1), { accelerating: 0, steering: 0, braking: 1, boosting: 0, pivoting: 0, phase: 'arriving' })
    assert.equal(returnRule(rover({ phase: 'arriving', speed: 0.05 }), base, 0, 0.1).phase, 'standing')
})

test('never boosts', () =>
{
    for(const phase of [ 'turning', 'homing' ])
        assert.equal(returnRule(rover({ phase }), base, 50, 0.1).boosting, 0)
})
