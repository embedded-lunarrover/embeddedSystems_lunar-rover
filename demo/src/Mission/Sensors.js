// Battery and distance sensors of the 3D world, as docs/assumptions.md of the project defines them (A1, A2).
// Pure functions, no browser or physics: they are tested in test/sensors.test.js.
//
//   battery   A1: 1 energy unit (EE) per distance unit of horizontal distance travelled, nothing while standing,
//             no charging. A2: measured rounded down.
//   distance  A2: straight line (horizontal) to the base zone in distance units, rounded up. 0 means: the rover
//             stands in the base zone; moving inside it, the distance is 1.
//
// The distance unit (40 m) is the project's provisional DISTANCE_UNIT; the controllers never see it.
//
// STOP_MARGIN: A5 lets the return rule travel, from the start of the way back to standstill, at most the distance
// measured at its start, including the short way inside the base zone until it stands. Rounding up usually leaves
// room for that, but not always (just under a whole unit outside the zone it leaves almost none). As
// docs/assumptions.md ("Anbindung der 3D-Welt") provides for this case, the stopping way is counted when rounding:
// the distance is measured as if the zone's edge were STOP_MARGIN metres closer to the base. Inside the zone this
// gives 1 while moving, as A2 requires, so one formula covers both.

export const DISTANCE_UNIT = 40     // m, docs/assumptions.md (provisional)
export const BASE_ZONE_RADIUS = 15  // m, horizontal, around the centre of the lander (the base); the lander lies inside
export const STOP_MARGIN = 2        // m, stopping way inside the base zone counted when rounding (see above)
export const STANDING_SPEED = 0.1   // m/s, horizontal speed below which the rover counts as standing
export const ODOMETER_STEP = 0.05   // m, see Odometer

// Battery reading (EE): rounded down, never below 0
export function batteryReading(initialBattery, travelled)
{
    return Math.max(0, Math.floor(batteryExact(initialBattery, travelled)))
}

export function batteryExact(initialBattery, travelled)
{
    return initialBattery - travelled / DISTANCE_UNIT
}

// Metres between the rover and the edge of the base zone (0 inside); r is the horizontal distance to its centre
export function outsideZone(r)
{
    return Math.max(0, r - BASE_ZONE_RADIUS)
}

// Distance reading (distance units)
export function distanceReading(outside, standing)
{
    if(outside <= 0 && standing)
        return 0

    return Math.max(1, Math.ceil((outside + STOP_MARGIN) / DISTANCE_UNIT))
}

// Distance before rounding, in distance units (for the logs and the checks only)
export function distanceExact(outside)
{
    return (outside + STOP_MARGIN) / DISTANCE_UNIT
}

// Horizontal distance travelled. The chassis rocks on its soft suspension even while the rover stands, so every
// step's movement cannot simply be added up. The odometer adds the straight line from an anchor point once the
// rover is ODOMETER_STEP away from it, then moves the anchor there: rocking smaller than that never counts,
// slow creeping does, and driving counts along the path (at driving speed every physics step moves further).
export class Odometer
{
    constructor(step = ODOMETER_STEP)
    {
        this.step = step
        this.reset(0, 0)
    }

    reset(x, z)
    {
        this.travelled = 0
        this.anchorX = x
        this.anchorZ = z
    }

    update(x, z)
    {
        const moved = Math.hypot(x - this.anchorX, z - this.anchorZ)
        if(moved >= this.step)
        {
            this.travelled += moved
            this.anchorX = x
            this.anchorZ = z
        }
        return this.travelled
    }
}
