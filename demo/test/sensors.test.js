// Battery and distance sensors (src/Mission/Sensors.js) against docs/assumptions.md of the project: A1 (1 EE per
// distance unit travelled, nothing while standing), A2 (battery rounded down, distance rounded up, 0 only standing
// in the base zone, 1 while moving in it), and the stopping way counted when rounding.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DISTANCE_UNIT, STOP_MARGIN, ODOMETER_STEP, Odometer, batteryReading, distanceReading } from '../src/Mission/Sensors.js'

test('battery: one EE per distance unit travelled, rounded down', () =>
{
    assert.equal(batteryReading(100, 0), 100)
    assert.equal(batteryReading(100, DISTANCE_UNIT - 0.01), 99)
    assert.equal(batteryReading(100, DISTANCE_UNIT), 99)
    assert.equal(batteryReading(100, 2.5 * DISTANCE_UNIT), 97)
    assert.equal(batteryReading(10, 10 * DISTANCE_UNIT), 0)
    assert.equal(batteryReading(3, 5 * DISTANCE_UNIT), 0) // never negative
})

test('distance: 0 only standing in the base zone, 1 moving in it', () =>
{
    assert.equal(distanceReading(0, true), 0)
    assert.equal(distanceReading(0, false), 1)
})

test('distance: rounded up in distance units, the stopping way counted', () =>
{
    assert.equal(distanceReading(0.01, true), 1) // just outside the zone: not in it, even standing
    assert.equal(distanceReading(DISTANCE_UNIT - STOP_MARGIN, false), 1)
    assert.equal(distanceReading(DISTANCE_UNIT - STOP_MARGIN + 0.01, false), 2)
    assert.equal(distanceReading(4 * DISTANCE_UNIT - STOP_MARGIN, true), 4)
    assert.equal(distanceReading(4 * DISTANCE_UNIT - STOP_MARGIN + 0.01, true), 5)
})

test('distance: rounding always leaves at least the stopping way for the way back (A5)', () =>
{
    for(let outside = 0.01; outside < 4 * DISTANCE_UNIT; outside += 0.37)
    {
        const distance = distanceReading(outside, false)
        assert.ok(distance * DISTANCE_UNIT - outside >= STOP_MARGIN - 1e-9, `outside ${outside}`)
    }
})

test('odometer: rocking in place adds nothing, driving adds the path', () =>
{
    const odometer = new Odometer()
    odometer.reset(10, 10)

    // Rocking on the suspension: a few centimetres back and forth, many times
    for(let i = 0; i < 10000; i++)
        odometer.update(10 + Math.sin(i) * ODOMETER_STEP * 0.45, 10 + Math.cos(i * 1.3) * ODOMETER_STEP * 0.45)
    assert.equal(odometer.travelled, 0)

    // Driving 100 m in a straight line in steps of 3 cm (4 m/s at 120 steps per second)
    odometer.reset(0, 0)
    for(let x = 0.033; x <= 100; x += 0.033)
        odometer.update(x, 0)
    assert.ok(Math.abs(odometer.travelled - 100) < ODOMETER_STEP)

    // Creeping slowly (1 mm per step) still counts
    odometer.reset(0, 0)
    for(let i = 1; i <= 1000; i++)
        odometer.update(i * 0.001, 0)
    assert.ok(Math.abs(odometer.travelled - 1) < ODOMETER_STEP)

    // A circle of radius 5 m: the path, not the straight line
    odometer.reset(5, 0)
    for(let i = 1; i <= 1000; i++)
        odometer.update(5 * Math.cos(i / 1000 * Math.PI * 2), 5 * Math.sin(i / 1000 * Math.PI * 2))
    assert.ok(Math.abs(odometer.travelled - 2 * Math.PI * 5) < 0.05)
})
