// From folio-2025 by Bruno Simon (MIT): one Rapier world stepped by the ticker, and getPhysical(), which turns a
// short description (type, colliders, mass, friction, category) into a rigid body with colliders.
// See THIRD_PARTY_NOTICES.md
//
// Changes:
// - Gravity is the Moon's surface gravity, 1.62 m/s², instead of 9.81.
// - The water and contact-sound handling of the original are left out. The Rapier build is
//   @dimforge/rapier3d-compat (WebAssembly embedded in the module), same version 0.19.3 as folio-2025.
// - Fixed time step instead of the frame's delta: the world advances in steps of STEP seconds of simulated time,
//   as many per frame as the frame's time asks for. 'beforeStep' and 'afterStep' are triggered around every
//   step (vehicle forces, then measures, sensors and the control cycle). Simulated time is thus independent of
//   the frame rate, and every control cycle falls exactly on a step (src/Mission/Mission.js).
// - hold: while the generated controllers compute a cycle, the world waits (the cycle takes no simulated time,
//   docs/interfaces.md). The real time that passes meanwhile is kept, up to MAX_HOLD, and caught up after the
//   answer, so the world stays in step with real time. (It used to be thrown away: every cycle then lost the rest
//   of a step and the rover paused for a frame once a second.)
// - alpha: how far real time is between the last two steps (0..1). The rover is drawn at its pose interpolated
//   between them (PhysicsVehicle.interpolate), never ahead of the last step. Without it the drawn rover moved by
//   whole steps: with a display at 120 Hz and steps of 1/120 s, about one frame in nine showed two steps and the
//   next one none (measured), which is the stutter seen while driving.

import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { Events } from '../Events.js'

export const LUNAR_GRAVITY = 1.62 // m/s²
export const STEP = 1 / 120        // s of simulated time per physics step
const MAX_STEPS_PER_FRAME = 32     // only reached with a speed-up for tests
const MAX_HOLD = 0.05              // s of real time kept while a cycle is computed (the link answers in 3-15 ms)

export class Physics
{
    constructor(RAPIER)
    {
        this.game = Game.getInstance()
        this.RAPIER = RAPIER

        this.world = new RAPIER.World({ x: 0, y: - LUNAR_GRAVITY, z: 0 })
        this.world.timestep = STEP
        this.events = new Events()
        this.active = false
        this.held = false
        this.speed = 1        // simulated seconds per real second (1 in the demonstration; tests may raise it)
        this.accumulator = 0
        this.alpha = 1        // where the frame lies between the last two steps, for drawing (see the header)
        this.steps = 0

        this.groups = {
            all: 0b0000000000000001,
            object: 0b0000000000000010,
            bumper: 0b0000000000000100
        }
        // The bumper is the box around the wheels: it hits objects (lander, rocks, stakes), never the ground
        this.categories = {
            floor: (this.groups.all) << 16 | (this.groups.all),
            object: (this.groups.all | this.groups.object) << 16 | (this.groups.all | this.groups.bumper),
            bumper: (this.groups.bumper) << 16 | this.groups.object
        }

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 3)
    }

    getPhysical(_physicalDescription)
    {
        const RAPIER = this.RAPIER
        const physical = {}

        // Body
        let rigidBodyDesc = null

        if(_physicalDescription.type === 'fixed')
        {
            physical.type = 'fixed'
            rigidBodyDesc = RAPIER.RigidBodyDesc.fixed()
        }
        else
        {
            physical.type = 'dynamic'
            rigidBodyDesc = RAPIER.RigidBodyDesc.dynamic()
        }

        if(typeof _physicalDescription.position !== 'undefined')
            rigidBodyDesc.setTranslation(_physicalDescription.position.x, _physicalDescription.position.y, _physicalDescription.position.z)

        if(typeof _physicalDescription.rotation !== 'undefined')
            rigidBodyDesc.setRotation(_physicalDescription.rotation)

        if(typeof _physicalDescription.canSleep !== 'undefined')
            rigidBodyDesc.setCanSleep(_physicalDescription.canSleep)

        if(_physicalDescription.ccd)
            rigidBodyDesc.setCcdEnabled(true)

        rigidBodyDesc.setLinearDamping(_physicalDescription.linearDamping ?? 0.1)
        rigidBodyDesc.setAngularDamping(_physicalDescription.angularDamping ?? 0.1)

        if(typeof _physicalDescription.enabled !== 'undefined')
            rigidBodyDesc.setEnabled(_physicalDescription.enabled)

        physical.body = this.world.createRigidBody(rigidBodyDesc)

        // Colliders
        physical.colliders = []
        for(const _colliderDescription of _physicalDescription.colliders)
        {
            let colliderDescription = null

            if(_colliderDescription.shape === 'cuboid')
                colliderDescription = RAPIER.ColliderDesc.cuboid(..._colliderDescription.parameters)
            else if(_colliderDescription.shape === 'ball')
                colliderDescription = RAPIER.ColliderDesc.ball(..._colliderDescription.parameters)
            else if(_colliderDescription.shape === 'cylinder')
                colliderDescription = RAPIER.ColliderDesc.cylinder(..._colliderDescription.parameters)
            else if(_colliderDescription.shape === 'trimesh')
                colliderDescription = RAPIER.ColliderDesc.trimesh(..._colliderDescription.parameters)
            else if(_colliderDescription.shape === 'hull')
                colliderDescription = RAPIER.ColliderDesc.convexHull(..._colliderDescription.parameters)

            if(_colliderDescription.position)
                colliderDescription.setTranslation(_colliderDescription.position.x, _colliderDescription.position.y, _colliderDescription.position.z)

            if(_colliderDescription.quaternion)
                colliderDescription.setRotation(_colliderDescription.quaternion)

            // Mass, with an explicit centre of mass and inertia when given (from the collider description)
            if(typeof _colliderDescription.mass !== 'undefined')
            {
                if(typeof _colliderDescription.centerOfMass !== 'undefined')
                    colliderDescription.setMassProperties(_colliderDescription.mass, _colliderDescription.centerOfMass, _colliderDescription.principalInertia, new THREE.Quaternion())
                else
                    colliderDescription.setMass(_colliderDescription.mass)
            }

            colliderDescription.setFriction(_physicalDescription.friction ?? _colliderDescription.friction ?? 0.2)
            colliderDescription.setRestitution(_physicalDescription.restitution ?? _colliderDescription.restitution ?? 0.15)

            const category = _physicalDescription.category ?? _colliderDescription.category ?? 'object'
            colliderDescription.setCollisionGroups(this.categories[category])

            physical.colliders.push(this.world.createCollider(colliderDescription, physical.body))
        }

        return physical
    }

    update()
    {
        if(!this.active)
            return

        this.accumulator = Math.min(this.accumulator + this.game.ticker.deltaScaled * this.speed, MAX_STEPS_PER_FRAME * STEP)

        // 'afterStep' may start a control cycle, which holds the world: no further step until the answer
        while(this.accumulator >= STEP && !this.held)
        {
            this.events.trigger('beforeStep')
            this.world.step()
            this.steps++
            this.accumulator -= STEP
            this.events.trigger('afterStep')
        }

        if(this.held)
            this.accumulator = Math.min(this.accumulator, MAX_HOLD)

        this.alpha = Math.min(this.accumulator / STEP, 1)
    }
}
