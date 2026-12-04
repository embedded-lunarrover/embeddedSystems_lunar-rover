// The return rule: what the drive does while the controllers' command is RETURN (docs/assumptions.md, A5). It is
// part of the environment, like the driver: it decides nothing about the mission, never ends a return and has no
// state of the controllers. It only turns "drive back to the base" into throttle, brake, steering and turning in
// place for the same vehicle physics the driver uses. Pure function, tested in test/return-rule.test.js.
//
//   turning    the overrun after MANUAL (A3): full brake with the wheels straight, as under STOP, down to
//              PIVOT_SPEED (straight braking uses all the grip; braking on full lock used half of it and made the
//              overrun longer), then turn in place towards the base as Curiosity does (PhysicsVehicle, pivoting),
//              faster the larger the heading error. Facing almost straight away from the base, the side to turn to
//              is kept (TURN_KEEP): otherwise the sign of the heading error near 180° flips from step to step and
//              the rover does not turn at all. Ends when the rover faces the base (within ALIGNED) and does not
//              move away from it.
//   homing     straight towards the centre of the base zone, steering only to correct the heading. Full speed far
//              out (the vehicle's top speed without boost), slower near the zone, so that it stops shortly after
//              entering it.
//   arriving   inside the base zone: full brake until it stands ('standing').
//
// Should the heading drift by more than REALIGN while homing (a slide on a slope), it turns again ('realign').

export const ALIGNED = 8 * Math.PI / 180     // rad: heading error at which the way back begins
export const REALIGN = 35 * Math.PI / 180    // rad
export const PIVOT_SPEED = 0.3               // m/s: above this, brake before turning in place
export const PIVOT_MIN = 0.35                // smallest turning command, enough to turn on a slope
export const PIVOT_GAIN = 1.5                // turning command per radian of heading error
export const TURN_KEEP = 150 * Math.PI / 180 // rad: beyond this heading error the side to turn to is kept
export const RETURN_SPEED = 8                // m/s: the vehicle's top speed without boost
export const ARRIVAL_SPEED = 0.8             // m/s when entering the base zone
export const SLOWDOWN = 0.3                  // m/s per metre before the zone

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Heading error (rad, + = the target is to the left) of a rover facing (fx, fz) towards a target in (dx, dz).
// The rover's left is +x when it faces +z.
export function headingError(fx, fz, dx, dz)
{
    return Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz)
}

// s: { x, z, forwardX, forwardZ, velocityX, velocityZ, forwardSpeed, speed, phase, pivoting (the last value) },
// base: { x, z }, outside: metres outside the base zone, standingSpeed. Returns the drive values and the new phase.
export function returnRule(s, base, outside, standingSpeed)
{
    const dx = base.x - s.x
    const dz = base.z - s.z
    const length = Math.hypot(dx, dz) || 1
    const error = headingError(s.forwardX, s.forwardZ, dx, dz)
    const approaching = (s.velocityX * dx + s.velocityZ * dz) / length > - 0.1

    const drive = (values, phase) => ({ accelerating: 0, steering: 0, braking: 0, boosting: 0, pivoting: 0, ...values, phase })

    if(outside <= 0)
        return drive({ braking: 1 }, s.speed < standingSpeed ? 'standing' : 'arriving')

    let phase = s.phase
    if(phase !== 'homing' && Math.abs(error) < ALIGNED && approaching)
        phase = 'homing'
    else if(phase === 'homing' && Math.abs(error) > REALIGN)
        phase = 'turning'
    else if(phase !== 'homing')
        phase = 'turning'

    if(phase === 'turning')
    {
        // Once turning in place, a little more speed is allowed before braking again (no chatter)
        const pivoting = s.phase === 'turning' && (s.pivoting ?? 0) !== 0
        if(s.speed > PIVOT_SPEED * (pivoting ? 2 : 1))
            return drive({ braking: 1 }, phase)

        let side = error >= 0 ? 1 : - 1
        if(pivoting && Math.abs(error) > TURN_KEEP)
            side = Math.sign(s.pivoting)
        return drive({ pivoting: side * clamp(Math.abs(error) * PIVOT_GAIN, PIVOT_MIN, 1) }, phase)
    }

    const target = clamp(ARRIVAL_SPEED + SLOWDOWN * outside, ARRIVAL_SPEED, RETURN_SPEED)
    return drive({
        accelerating: clamp((target - s.forwardSpeed) * 1.2, - 1, 1),
        steering: clamp(error * 2.2, - 1, 1)
    }, phase)
}
