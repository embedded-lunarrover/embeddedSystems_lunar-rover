// Adapted from PhysicsVehicle in folio-2025 by Bruno Simon (MIT): a dynamic chassis driven by Rapier's
// ray-cast vehicle controller, with engine force falling off above top speed, idle and reverse braking,
// upside-down detection, and measures (speed, forward ratio, wheel contacts) for the visual vehicle, the tracks,
// the camera and the sensors. See THIRD_PARTY_NOTICES.md
//
// Changes for the rover:
// - Six wheels where the model has them, with Curiosity's steering: the four corner wheels steer, the rear
//   ones opposite to the front ones (tighter turns), the middle ones do not.
// - SI units: 900 kg (Curiosity's mass), its inertia and a low centre of mass. Forces are in newtons, so
//   they are not multiplied by the frame delta as in the original.
// - Tuned for 1.62 m/s². Every wheel's grip is limited by its normal force, which is a sixth of what it would be
//   on Earth: acceleration, braking and cornering are limited by traction (at most frictionSlip x 1.62 m/s²,
//   measured). The suspension is soft (about 1 Hz, little damping on rebound), so the chassis keeps rocking after a
//   bump and leaves the ground over crests. Body and wheels are at real scale; the speeds are far above
//   Curiosity's (0.04 m/s) and the Apollo LRV's (about 3.5 m/s), so that a demonstration moves along.
// - Grip (frictionSlip 3, was 1.5): the stopping distance decides the distance unit (A3: one second at top speed
//   plus braking must fit into one unit), and the unit decides how fast the battery drains per second (A1: one
//   energy unit per distance unit). With 1.5 the rover braked at 2.4 m/s² whatever the brake force, so a faster
//   rover would have needed a longer unit and drained the battery more slowly. With 3 it brakes at about
//   4.5 m/s². This is more grip than loose regolith gives; gravity and suspension stay lunar. Measured: no
//   rollover in full-lock slaloms at top speed (the rover slides, at most 6° of roll).
// - Updated on every physics step (Physics 'beforeStep' / 'afterStep'), not every frame. The drive values come
//   from the actuator (src/Mission/Actuator.js), which follows the controllers' command: the driver's inputs
//   under MANUAL, the return rule under RETURN, full brake under STOP. The vehicle does not know which.
// - Hard top speed: the engine force fades out over the last 0.5 m/s below top speed and is zero above it (the
//   original only divides it by 1 + 4 x the overspeed, so with boost the rover kept accelerating to about 8.8 m/s).
//   Together with the boost top speed this bounds the overrun after the last second of manual driving, which the
//   controllers' verification assumes to be at most one distance unit (A3, docs/integration.md).
// - No flip impulse: putting the rover back on its wheels would move it without driving, which the sensors and
//   the controllers' assumptions do not allow within a mission. A new mission starts at the base instead.
// - Turn in place (pivoting, used only by the return rule): as Curiosity does, the four corner wheels turn so that
//   every wheel rolls along a circle around the rover's centre, the left wheels drive backwards and the right ones
//   forwards (or the other way round). The rover turns towards the base without travelling, so the turn adds
//   almost nothing to the overrun (A3). The yaw rate is limited to pivotRate.
// - Pose for drawing: the pose before and after the last step are kept; interpolate() gives the pose at the
//   frame's time between them (Physics.alpha). The physics and the sensors use the stepped pose only.

import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { Events } from '../Events.js'
import { clamp, lerp } from '../utilities/maths.js'
import { LUNAR_GRAVITY } from './Physics.js'

const arm = new THREE.Vector3()
const pointVelocity = new THREE.Vector3()
const heading = new THREE.Vector3()

export class PhysicsVehicle
{
    constructor()
    {
        this.game = Game.getInstance()

        this.events = new Events()

        this.mass = 900
        this.steeringAmplitude = 0.42
        this.steeringGrip = 7     // m/s², see updatePrePhysics: full lock up to about 4.5 m/s, 7° at 8 m/s, 3° at 12 m/s
        this.engineForceAmplitude = 450 // N per wheel: 3 m/s², with boost 4.5 m/s² (traction allows about 4.8)
        this.boostMultiplier = 0.5
        this.topSpeed = 8
        this.topSpeedBoost = 12
        this.brakeAmplitude = 900 // N per wheel, more than the grip carries: full brake is traction-limited
        this.idleBrake = 0.1      // the rover rolls out at about 0.6 m/s² without throttle
        this.reverseBrake = 0.7
        this.pivotForce = 260     // N per wheel when turning in place
        this.pivotRate = 1.1      // rad/s, top yaw rate when turning in place

        this.sideward = new THREE.Vector3(1, 0, 0)
        this.upward = new THREE.Vector3(0, 1, 0)
        this.forward = new THREE.Vector3(0, 0, 1)
        this.position = new THREE.Vector3()
        this.quaternion = new THREE.Quaternion()
        this.previousPosition = new THREE.Vector3()
        this.previousQuaternion = new THREE.Quaternion()
        this.velocity = new THREE.Vector3()
        this.angularVelocity = new THREE.Vector3()
        this.direction = this.forward.clone()
        this.speed = 0
        this.xzSpeed = 0
        this.forwardSpeed = 0
        this.forwardRatio = 0
        this.goingForward = true
        this.airTime = 0

        this.setChassis()
        this.controller = this.game.physics.world.createVehicleController(this.chassis.physical.body)
        this.controller.indexUpAxis = 1
        this.controller.setIndexForwardAxis = 2 // the model's forward is +z
        this.setWheels()
        this.setUpsideDown()

        this.game.physics.events.on('beforeStep', () =>
        {
            this.updatePrePhysics()
        })
        this.game.physics.events.on('afterStep', () =>
        {
            this.updatePostPhysics()
        }, 0)
    }

    setChassis()
    {
        const rover = this.game.rover
        const body = rover.dimensions.body
        const size = body.getSize(new THREE.Vector3())
        const center = body.getCenter(new THREE.Vector3())
        const footprint = rover.dimensions.wheels

        // Inertia of a solid box with the rover's outer dimensions, centre of mass low between the wheels
        const box = { x: footprint.max.x - footprint.min.x, y: 0.7, z: footprint.max.z - footprint.min.z }
        const principalInertia = {
            x: this.mass / 12 * (box.y * box.y + box.z * box.z),
            y: this.mass / 12 * (box.x * box.x + box.z * box.z),
            z: this.mass / 12 * (box.x * box.x + box.y * box.y)
        }

        this.principalInertia = principalInertia

        const physical = this.game.physics.getPhysical({
            type: 'dynamic',
            position: new THREE.Vector3(0, 2, 0),
            friction: 0.5,
            restitution: 0.05,
            canSleep: false,
            ccd: true,
            linearDamping: 0.02,
            angularDamping: 0.6,
            enabled: false,
            colliders: [
                // Main: the body box (warm electronics box, deck)
                {
                    shape: 'cuboid',
                    parameters: [ size.x / 2, size.y / 2, size.z / 2 ],
                    position: center,
                    mass: this.mass,
                    centerOfMass: { x: 0, y: 0.5 - center.y, z: 0 },
                    principalInertia,
                    category: 'object'
                },
                // Sides: the span of the wheels above their centres, against everything. The wheels themselves are
                // rays; without this a rover lying on its side would sink its wheels into the ground, and the
                // rays, starting below the surface, would never find it again
                {
                    shape: 'cuboid',
                    parameters: [ (footprint.max.x - footprint.min.x) / 2, 0.22, (footprint.max.z - footprint.min.z) / 2 - 0.1 ],
                    position: { x: 0, y: 0.62, z: (footprint.max.z + footprint.min.z) / 2 },
                    mass: 0,
                    category: 'object'
                },
                // Bumper: the box around the wheels, against objects only
                {
                    shape: 'cuboid',
                    parameters: [ (footprint.max.x - footprint.min.x) / 2, 0.22, (footprint.max.z - footprint.min.z) / 2 ],
                    position: { x: 0, y: 0.3, z: (footprint.max.z + footprint.min.z) / 2 },
                    mass: 0,
                    category: 'bumper'
                }
            ]
        })

        this.chassis = { physical }
    }

    setWheels()
    {
        this.wheels = {}
        this.wheels.inContactCount = 0
        this.wheels.justTouchedCount = 0
        this.wheels.items = []

        this.wheels.settings = {
            radius: this.game.rover.wheelRadius,
            restLength: 0.3,
            directionCs: { x: 0, y: - 1, z: 0 },
            axleCs: { x: - 1, y: 0, z: 0 },
            frictionSlip: 3,
            maxSuspensionForce: 9000,
            maxSuspensionTravel: 0.28,
            sideFrictionStiffness: 1.6,
            suspensionCompression: 2.6,
            suspensionRelaxation: 1.3,
            suspensionStiffness: 9
        }

        // Half the distance between the front and rear axles (the steering's turning radius, updatePrePhysics)
        const corners = this.game.rover.wheels.filter((wheel) => wheel.steer !== 0).map((wheel) => wheel.center.z)
        this.halfWheelbase = (Math.max(...corners) - Math.min(...corners)) / 2

        // Connection points: where the wheel centre sits at rest under lunar gravity
        const settings = this.wheels.settings
        const staticCompression = LUNAR_GRAVITY / (this.game.rover.wheels.length * settings.suspensionStiffness)
        settings.staticLength = settings.restLength - staticCompression

        for(const visualWheel of this.game.rover.wheels)
        {
            const wheel = {}
            wheel.visual = visualWheel
            wheel.steer = visualWheel.steer // +1 front corners, -1 rear corners, 0 middle
            wheel.side = visualWheel.side   // +1 left, -1 right
            // Turning in place to the left: the wheel rolls along the circle around the centre (+ steers left)
            const centre = this.game.rover.contactCenter
            wheel.pivotSteering = - wheel.side * wheel.steer * Math.atan2(Math.abs(visualWheel.center.z - centre.z), Math.abs(visualWheel.center.x - centre.x))
            wheel.steering = 0
            wheel.rollSpeed = 0
            wheel.inContact = false
            wheel.contactPoint = new THREE.Vector3()
            wheel.suspensionLength = settings.restLength - staticCompression
            wheel.lastTouchTime = 0
            wheel.basePosition = visualWheel.center.clone()
            wheel.basePosition.y += settings.restLength - staticCompression

            this.controller.addWheel(wheel.basePosition, settings.directionCs, settings.axleCs, settings.restLength, settings.radius)
            this.wheels.items.push(wheel)
        }

        for(let i = 0; i < this.wheels.items.length; i++)
        {
            this.controller.setWheelFrictionSlip(i, settings.frictionSlip)
            this.controller.setWheelMaxSuspensionForce(i, settings.maxSuspensionForce)
            this.controller.setWheelMaxSuspensionTravel(i, settings.maxSuspensionTravel)
            this.controller.setWheelSideFrictionStiffness(i, settings.sideFrictionStiffness)
            this.controller.setWheelSuspensionCompression(i, settings.suspensionCompression)
            this.controller.setWheelSuspensionRelaxation(i, settings.suspensionRelaxation)
            this.controller.setWheelSuspensionStiffness(i, settings.suspensionStiffness)
        }
    }

    setUpsideDown()
    {
        this.upsideDown = {}
        this.upsideDown.active = false
        this.upsideDown.ratio = 0
        this.upsideDown.threshold = 0.3

        this.upsideDown.test = () =>
        {
            this.upsideDown.ratio = this.upward.dot(new THREE.Vector3(0, - 1, 0)) * 0.5 + 0.5

            if(this.upsideDown.ratio > this.upsideDown.threshold)
            {
                if(!this.upsideDown.active)
                {
                    this.upsideDown.active = true
                    this.events.trigger('upsideDown', [ this.upsideDown.ratio ])
                }
            }
            else if(this.upsideDown.active)
            {
                this.upsideDown.active = false
                this.events.trigger('rightSideUp')
            }
        }
    }

    moveTo(position, rotation = 0)
    {
        const body = this.chassis.physical.body
        const quaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation)
        body.setTranslation(position, true)
        body.setRotation(quaternion, true)
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setAngvel({ x: 0, y: 0, z: 0 }, true)

        this.position.copy(position)
        this.quaternion.copy(quaternion)
        this.previousPosition.copy(position)
        this.previousQuaternion.copy(quaternion)
    }

    // The pose to draw: between the last two steps, at the frame's time (Physics.alpha)
    interpolate(position, quaternion)
    {
        const alpha = this.game.physics.alpha
        position.lerpVectors(this.previousPosition, this.position, alpha)
        quaternion.slerpQuaternions(this.previousQuaternion, this.quaternion, alpha)
    }

    activate()
    {
        const body = this.chassis.physical.body
        body.setEnabled(true)
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        this.active = true
    }

    deactivate()
    {
        this.chassis.physical.body.setEnabled(false)
        this.active = false
    }

    updatePrePhysics()
    {
        if(!this.active)
            return

        const drive = this.game.actuator

        // Engine force, none at top speed: the limit is hard (A3, see the header)
        const topSpeed = lerp(this.topSpeed, this.topSpeedBoost, drive.boosting)
        const limiter = clamp((topSpeed - this.speed) / 0.5, 0, 1)
        let engineForce = drive.accelerating * (1 + drive.boosting * this.boostMultiplier) * this.engineForceAmplitude * limiter

        // Brake
        let brake = drive.braking

        if(!drive.braking && Math.abs(drive.accelerating) < 0.1)
            brake = this.idleBrake

        if(
            this.speed > 0.4 &&
            (
                (drive.accelerating > 0 && !this.goingForward) ||
                (drive.accelerating < 0 && this.goingForward)
            )
        )
        {
            brake = this.reverseBrake * Math.abs(drive.accelerating)
            engineForce = 0
        }

        // The controller takes the brake as an impulse per step
        const delta = this.game.physics.world.timestep
        brake *= this.brakeAmplitude * delta

        // Steer: front corners one way, rear corners the other. Above walking pace the wheels turn only as far as
        // the grip can carry (lateral acceleration steeringGrip on a circle of radius halfWheelbase / tan(angle))
        const steeringLimit = Math.atan(this.steeringGrip * this.halfWheelbase / Math.max(this.xzSpeed, 0.1) ** 2)
        const steer = drive.steering * Math.min(this.steeringAmplitude, steeringLimit)

        // Turning in place (+ to the left): no force beyond the top yaw rate in the turning direction
        const pivoting = drive.pivoting ?? 0
        const pivotLimiter = clamp((this.pivotRate - this.angularVelocity.y * Math.sign(pivoting)) / 0.3, 0, 1)
        const pivotForce = pivoting * this.pivotForce * pivotLimiter

        for(let i = 0; i < this.wheels.items.length; i++)
        {
            const wheel = this.wheels.items[i]
            if(pivoting !== 0)
            {
                wheel.steering = wheel.pivotSteering
                this.controller.setWheelBrake(i, 0)
                this.controller.setWheelEngineForce(i, - wheel.side * pivotForce)
            }
            else
            {
                wheel.steering = steer * wheel.steer
                this.controller.setWheelBrake(i, brake)
                this.controller.setWheelEngineForce(i, engineForce)
            }
            this.controller.setWheelSteering(i, wheel.steering)
        }

        this.controller.updateVehicle(delta)
    }

    updatePostPhysics()
    {
        if(!this.active)
            return

        const delta = this.game.physics.world.timestep

        // Various measures; the pose before this step is kept for drawing (interpolate)
        const body = this.chassis.physical.body
        this.previousPosition.copy(this.position)
        this.previousQuaternion.copy(this.quaternion)
        this.position.copy(body.translation())
        this.quaternion.copy(body.rotation())
        this.velocity.copy(body.linvel())
        this.angularVelocity.copy(body.angvel())
        this.direction.copy(this.velocity).normalize()
        this.sideward.set(1, 0, 0).applyQuaternion(this.quaternion)
        this.upward.set(0, 1, 0).applyQuaternion(this.quaternion)
        this.forward.set(0, 0, 1).applyQuaternion(this.quaternion)
        this.speed = this.velocity.length()
        this.xzSpeed = Math.hypot(this.velocity.x, this.velocity.z)
        this.forwardRatio = this.speed > 0.05 ? this.direction.dot(this.forward) : 0
        this.goingForward = this.forwardRatio > 0.5
        this.forwardSpeed = this.velocity.dot(this.forward)

        let inContactCount = 0
        for(let i = 0; i < this.wheels.items.length; i++)
        {
            const wheel = this.wheels.items[i]
            const inContact = this.controller.wheelIsInContact(i)

            if(inContact && !wheel.inContact)
                wheel.lastTouchTime = this.game.ticker.elapsed

            wheel.inContact = inContact
            const contact = this.controller.wheelContactPoint(i)
            if(contact)
                wheel.contactPoint.copy(contact)
            wheel.suspensionLength = this.controller.wheelSuspensionLength(i) ?? this.wheels.settings.restLength

            // Rolling speed along the wheel's own heading (for the wheels' spin): chassis velocity at the wheel
            arm.copy(wheel.basePosition).applyQuaternion(this.quaternion)
            pointVelocity.crossVectors(this.angularVelocity, arm).add(this.velocity)
            heading.set(Math.sin(wheel.steering), 0, Math.cos(wheel.steering)).applyQuaternion(this.quaternion)
            wheel.rollSpeed = pointVelocity.dot(heading)

            if(wheel.inContact)
                inContactCount++
        }

        // Landing after time in the air (the camera gives a small roll kick on hard landings)
        if(inContactCount === 0)
            this.airTime += delta
        else
        {
            if(this.airTime > 0.6 && inContactCount > this.wheels.inContactCount)
                this.events.trigger('land', [ this.airTime ])
            this.airTime = 0
        }

        this.wheels.inContactCount = inContactCount

        this.upsideDown.test()
    }

    // Heading around the vertical axis, 0 = forward along +z
    get heading()
    {
        return Math.atan2(this.forward.x, this.forward.z)
    }
}
