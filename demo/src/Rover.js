// The rover: "NASA Curiosity (Clean)" by Thomas Flynn (CC BY 4.0), in its driving configuration (see
// scripts/prepare-assets.js). Takes the role of VisualVehicle in folio-2025 by Bruno Simon (MIT): it does not
// decide where the rover is, it shows the pose of the physics vehicle (PhysicsVehicle), interpolated between the
// last two physics steps at the frame's time, and moves the parts from it. See THIRD_PARTY_NOTICES.md
//
// The parts follow the ground: the rocker and the bogie of each side turn so that the three wheels reach their
// contact heights (least squares, two angles for three wheels), the four corner wheels steer, and every wheel
// spins by the distance it rolls. Status lamp on the deck: colour from the Safety Controller's state of the last
// cycle, a short flash for every heartbeat sent; a visual aid, not part of the modelled system.

import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { Game } from './Game.js'
import { STEP } from './Physics/Physics.js'
import { CYCLE_STEPS } from './Mission/Mission.js'

const LAMP = {
    OFF: new THREE.Color(0x202020),
    INIT: new THREE.Color(0x3a3a3a),
    OPERATIONAL: new THREE.Color(0xd8f5e4).multiplyScalar(2.2),
    EMERGENCY_STOP: new THREE.Color(0xff2a20).multiplyScalar(3)
}

const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)

export class Rover
{
    constructor()
    {
        this.game = Game.getInstance()

        this.position = new THREE.Vector3()
        this.quaternion = new THREE.Quaternion()

        this.setModel()
        this.setParts()
        this.setLamp()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 5)
    }

    setModel()
    {
        this.group = new THREE.Group()
        this.model = this.game.resources.roverModel.scene
        this.group.add(this.model)
        this.game.scene.add(this.group)

        this.model.traverse((child) =>
        {
            if(!child.isMesh)
                return

            child.castShadow = true
            child.receiveShadow = true
            child.material = this.game.reveal.nodeMaterial(child.material)
        })

        this.group.updateMatrixWorld(true)
    }

    // Wheels, steering, rockers and bogies, measured in the rover's own frame (forward +z, left +x, ground y = 0)
    setParts()
    {
        const node = (name) => this.model.getObjectByName(name)
        const inRover = (object) => object.getWorldPosition(new THREE.Vector3())
        const rotationInRover = (object) => object.getWorldQuaternion(new THREE.Quaternion())
        // An axis of the rover expressed in an object's local frame, to turn the object about that axis
        const localAxis = (object, axis) => axis.clone().applyQuaternion(rotationInRover(object).invert()).normalize()

        const box = (test) =>
        {
            const result = new THREE.Box3()
            this.model.traverse((child) =>
            {
                if(child.isMesh && test(child))
                    result.expandByObject(child)
            })
            return result
        }

        this.dimensions = {
            body: box((mesh) => /^body_[0-3]$|^Chassis_[12]$/.test(mesh.name)),
            wheels: box((mesh) => /^wheel_/.test(mesh.name))
        }

        this.wheels = []
        this.sides = []

        for(const [ side, letter ] of [ [ 1, 'L' ], [ - 1, 'R' ] ])
        {
            const rocker = node(`suspension_axel_${letter}`)
            const bogie = node(`suspension_arm_B2_${letter}`)

            const parts = { side }
            parts.rocker = { object: rocker, rest: rocker.quaternion.clone(), axis: localAxis(rocker, X), pivot: inRover(rocker), angle: 0 }
            parts.bogie = { object: bogie, rest: bogie.quaternion.clone(), axis: localAxis(bogie, X), pivot: inRover(bogie), angle: 0 }

            // Front (steers +), middle (fixed), rear (steers -)
            for(const [ name, steerName, steer ] of [ [ `wheel_01_${letter}`, `suspension_steer_F_${letter}`, 1 ], [ `wheel_02_${letter}`, null, 0 ], [ `wheel_03_${letter}`, `suspension_steer_B_${letter}`, - 1 ] ])
            {
                const object = node(name)
                const bounds = new THREE.Box3().setFromObject(object)
                const center = bounds.getCenter(new THREE.Vector3())

                const wheel = {
                    name,
                    side,
                    steer,
                    object,
                    rest: object.quaternion.clone(),
                    axle: localAxis(object, X),
                    center,
                    radius: (bounds.max.y - bounds.min.y) / 2,
                    spin: 0,
                    offset: 0 // metres the wheel is raised from its rest height by the suspension
                }

                if(steerName)
                {
                    const steerObject = node(steerName)
                    wheel.steering = { object: steerObject, rest: steerObject.quaternion.clone(), axis: localAxis(steerObject, Y) }
                }

                this.wheels.push(wheel)
            }

            parts.front = this.wheels[this.wheels.length - 3]
            parts.middle = this.wheels[this.wheels.length - 2]
            parts.rear = this.wheels[this.wheels.length - 1]
            this.sides.push(parts)
        }

        // Order: front-left, middle-left, rear-left, front-right, middle-right, rear-right
        this.wheelRadius = this.wheels.reduce((sum, wheel) => sum + wheel.radius, 0) / this.wheels.length
        this.wheelWidth = new THREE.Box3().setFromObject(this.wheels[1].object).getSize(new THREE.Vector3()).x

        // Mean of the wheel bottoms, the point the chassis plane is fitted through
        this.contactCenter = new THREE.Vector3()
        for(const wheel of this.wheels)
            this.contactCenter.add(new THREE.Vector3(wheel.center.x, 0, wheel.center.z))
        this.contactCenter.divideScalar(this.wheels.length)
    }

    setLamp()
    {
        const material = new THREE.MeshBasicNodeMaterial()
        this.lampColor = new THREE.Color()
        material.colorNode = uniform(this.lampColor)
        this.game.reveal.applyMask(material)

        const top = this.dimensions.body.max.y
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), this.game.reveal.nodeMaterial(new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.5, metalness: 0.3 })))
        mast.position.set(- 0.42, top + 0.08, - 0.62)
        mast.castShadow = true
        this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 8), material)
        this.lamp.position.set(- 0.42, top + 0.18, - 0.62)
        this.group.add(mast, this.lamp)
    }

    // Pose of the rover's origin (ground point under its centre); heading 0 faces +z
    setPose(position, quaternion)
    {
        this.position.copy(position)
        this.quaternion.copy(quaternion)
    }

    update()
    {
        this.updateFromPhysics()
        this.updateLamp()

        this.group.position.copy(this.position)
        this.group.quaternion.copy(this.quaternion)
        this.group.updateMatrixWorld()

        this.updateSuspension()

        // The camera follows the rover, whoever drives it
        const focusPoint = this.game.view.focusPoint
        focusPoint.trackedPosition.copy(this.position)
        focusPoint.trackedPosition.y += focusPoint.height
    }

    updateLamp()
    {
        const mission = this.game.mission
        const record = mission.record
        if(!record || mission.state === 'failed')
        {
            this.lampColor.copy(LAMP.OFF)
            return
        }

        const sinceCycle = (mission.steps % CYCLE_STEPS) * STEP
        const flash = record.heartbeat ? Math.max(0, 1 - sinceCycle / 0.25) : 0
        this.lampColor.copy(LAMP[record.safety_state]).multiplyScalar(1 + flash * 1.5)
    }

    // Pose from the physics --------------------------------------------------------------------------------

    updateFromPhysics()
    {
        const vehicle = this.game.physicalVehicle
        const settings = vehicle.wheels.settings
        const delta = this.game.ticker.delta

        // Between the last two physics steps, at this frame's time (smooth at any frame rate)
        vehicle.interpolate(this.position, this.quaternion)

        for(let i = 0; i < this.wheels.length; i++)
        {
            const wheel = this.wheels[i]
            const physicalWheel = vehicle.wheels.items[i]

            // Steering eases towards the wheel's angle in the physics, as the corner wheels' motors do
            wheel.steerAngle = (wheel.steerAngle ?? 0) + (physicalWheel.steering - (wheel.steerAngle ?? 0)) * (1 - Math.exp(- delta * 10))
            wheel.spin += physicalWheel.rollSpeed * delta / wheel.radius

            // Shorter suspension => wheel higher; a wheel in the air hangs at full extension
            const target = settings.staticLength - physicalWheel.suspensionLength
            wheel.offset += (target - wheel.offset) * (1 - Math.exp(- delta * 25))
        }

        this.game.tracks.stampFree(vehicle.wheels.items.map((physicalWheel) => ({
            inContact: physicalWheel.inContact,
            contactPoint: physicalWheel.contactPoint,
            width: this.wheelWidth
        })))
    }

    // Parts ------------------------------------------------------------------------------------------------

    updateSuspension()
    {
        for(const parts of this.sides)
        {
            const { rocker, bogie, front, middle, rear } = parts
            const clampOffset = (value) => THREE.MathUtils.clamp(value, - 0.25, 0.25)
            const dF = clampOffset(front.offset), dM = clampOffset(middle.offset), dR = clampOffset(rear.offset)

            // Turning a part by a about +x lowers a point dz ahead of its pivot by a * dz
            const zA = rocker.pivot.z, zB = bogie.pivot.z
            const zF = front.center.z, zM = middle.center.z, zR = rear.center.z

            const bogieAngle = - (dM - dR) / (zM - zR)
            const bogieLift = dM + bogieAngle * (zM - zB)
            const rockerAngle = - (dF * (zF - zA) + bogieLift * (zB - zA)) / ((zF - zA) ** 2 + (zB - zA) ** 2)

            rocker.angle = THREE.MathUtils.clamp(rockerAngle, - 0.4, 0.4)
            bogie.angle = THREE.MathUtils.clamp(bogieAngle, - 0.5, 0.5)

            rocker.object.quaternion.copy(rocker.rest).multiply(new THREE.Quaternion().setFromAxisAngle(rocker.axis, rocker.angle))
            bogie.object.quaternion.copy(bogie.rest).multiply(new THREE.Quaternion().setFromAxisAngle(bogie.axis, bogie.angle))
        }

        for(const wheel of this.wheels)
        {
            wheel.object.quaternion.copy(wheel.rest).multiply(new THREE.Quaternion().setFromAxisAngle(wheel.axle, wheel.spin))

            if(wheel.steering)
                wheel.steering.object.quaternion.copy(wheel.steering.rest).multiply(new THREE.Quaternion().setFromAxisAngle(wheel.steering.axis, wheel.steerAngle ?? 0))
        }
    }
}
