// From View in folio-2025 by Bruno Simon (MIT): the third-person camera. See THIRD_PARTY_NOTICES.md
//
//   focus point  follows the vehicle (trackedPosition) with easing; dragging the map stops the tracking and any
//                driving input starts it again; a magnet can pull a free focus point back
//   zoom         a ratio between the near and far radius, from the wheel / pinch, smoothed, and pushed out
//                with the speed of the focus point (low-passed here, see update())
//   spherical    a fixed offset (phi, theta) at that radius: the camera does not swing around behind the
//                vehicle, which keeps it calm on rough ground
//   roll         a spring the camera's roll can be kicked into (here: hard landings)
//
// Changes:
// - Orbit: the original's offset never changes. Here left drag, the right stick or Q / E turn it (theta)
//   and tilt it (phi), so that the horizon, the Earth and the lander can be framed; C, R3 or a double click
//   bring the default framing and the tracking back. Right drag pans (the original's map drag).
//   The right stick works as in third-person games: right looks right; its vertical axis is inverted (up tilts
//   the view down, down tilts it up; the mouse is not inverted); a response curve gives
//   fine control near the centre, and the turn rate eases in and out (no jerk), then stops exactly at rest.
//   The tilt stays between phiLimits. The camera does not swing behind the rover by itself: only the stick,
//   the mouse and Q / E turn it.
// - The focus point also follows the height of the terrain, more slowly than its position, so bumps do not
//   shake the camera. The camera never goes below the ground.
// - Radius 12-30 m with a 25° lens as in folio; zoom-by-speed edges scaled to the rover's speeds.
// - No free/debug camera, cinematic mode or speed lines.

import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { Game } from './Game.js'
import { clamp, lerp, smoothstep } from './utilities/maths.js'

const DEFAULT_PHI = Math.PI * 0.3
const DEFAULT_THETA = Math.PI * 0.25

export class View
{
    constructor(idealRatio = 1920 / 1080)
    {
        this.game = Game.getInstance()

        this.position = new THREE.Vector3()
        this.idealRatio = idealRatio
        this.ratioOverflow = Math.max(1, this.idealRatio / this.game.viewport.ratio) - 1

        this.setFocusPoint()
        this.setZoom()
        this.setSpherical()
        this.setRoll()
        this.setCameras()
        this.setPointerControls()
        this.setActions()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 7)

        this.update()

        this.game.viewport.events.on('change', () =>
        {
            this.resize()
        })
    }

    setFocusPoint()
    {
        const defaultRespawn = this.game.respawns.getDefault()

        this.focusPoint = {}
        this.focusPoint.height = 0.9 // look at the body, not the wheels
        this.focusPoint.trackedPosition = defaultRespawn.position.clone()
        this.focusPoint.trackedPosition.y += this.focusPoint.height
        this.focusPoint.isTracking = true
        this.focusPoint.position = this.focusPoint.trackedPosition.clone()
        this.focusPoint.smoothedPosition = this.focusPoint.trackedPosition.clone()
        this.focusPoint.magnet = {}
        this.focusPoint.magnet.active = true
        this.focusPoint.magnet.multiplier = 0.25

        const focusActionsNames = [ 'forward', 'right', 'backward', 'left', 'boost', 'brake' ]

        this.game.inputs.events.on('actionStart', (action) =>
        {
            if(focusActionsNames.indexOf(action.name) !== - 1)
                this.focusPoint.isTracking = true
        })
    }

    setZoom()
    {
        this.zoom = {}
        this.zoom.baseRatio = 0.6
        this.zoom.ratio = this.zoom.baseRatio
        this.zoom.smoothedRatio = this.zoom.baseRatio
        this.zoom.speedAmplitude = - 0.3
        this.zoom.speedEdge = { min: 1, max: 13 } // from walking pace to boosted top speed (12 m/s), as folio's 5-40
        this.zoom.speed = 0                        // focus point speed, low-passed
        this.zoom.sensitivity = 0.05
    }

    setSpherical()
    {
        this.spherical = {}
        this.spherical.phi = DEFAULT_PHI
        this.spherical.theta = DEFAULT_THETA
        this.spherical.phiLimits = { min: Math.PI * 0.1, max: Math.PI * 0.47 }

        // Right stick: turn rate (rad/s) at full deflection, response curve exponent, easing of the rate (1/s)
        // toward the stick and, faster, back to rest (the camera coasts about 7° after a full-speed release)
        this.stickOrbit = { theta: 0, phi: 0, thetaSpeed: 2.4, phiSpeed: 1.3, exponent: 1.6, easing: 10, releaseEasing: 20 }

        this.spherical.radius = {}
        this.spherical.radius.edges = { min: 12, max: 30 }
        this.spherical.radius.current = lerp(this.spherical.radius.edges.min, this.spherical.radius.edges.max, 1 - this.zoom.smoothedRatio)
        this.spherical.radius.nonIdealRatioOffset = 9

        this.spherical.offset = new THREE.Vector3()
        this.spherical.offset.setFromSphericalCoords(this.spherical.radius.current, this.spherical.phi, this.spherical.theta)
    }

    setRoll()
    {
        this.roll = {}
        this.roll.value = 0
        this.roll.velocity = 0
        this.roll.speed = 0
        this.roll.damping = 4
        this.roll.pullStrength = 100
        this.roll.kickStrength = 1

        this.roll.kick = (strength = 1) =>
        {
            this.roll.speed = strength * this.roll.kickStrength * (Math.random() < 0.5 ? - 1 : 1)
        }
    }

    setCameras()
    {
        this.camera = new THREE.PerspectiveCamera(25, this.game.viewport.ratio, 0.3, 4000)
        this.camera.position.copy(this.focusPoint.smoothedPosition).add(this.spherical.offset)
        this.camera.lookAt(this.focusPoint.smoothedPosition)
        this.game.scene.add(this.camera)
    }

    setPointerControls()
    {
        this.game.inputs.addActions([
            { name: 'viewPointer', categories: [ 'intro', 'mission', 'cinematic' ], keys: [ 'Pointer.any' ] },
            { name: 'zoom', categories: [ 'intro', 'mission' ], keys: [ 'Wheel.roll' ] }
        ])

        this.game.inputs.events.on('viewPointer', (action) =>
        {
            const pointer = this.game.inputs.pointer
            if(!action.active || action.trigger !== 'change')
                return

            const smallestSide = Math.min(this.game.viewport.width, this.game.viewport.height)

            // Right drag (or two fingers): move the map, as in folio
            if(pointer.button === 2 || pointer.touches.length >= 2)
            {
                this.focusPoint.isTracking = false

                const mapMovement = new THREE.Vector2(pointer.delta.x, pointer.delta.y)
                mapMovement.rotateAround(new THREE.Vector2(), - this.spherical.theta)
                mapMovement.multiplyScalar(10 / smallestSide * this.spherical.radius.current / 15)

                this.focusPoint.position.x -= mapMovement.x * 2
                this.focusPoint.position.z -= mapMovement.y * 2

                this.zoom.baseRatio = clamp(this.zoom.baseRatio + pointer.pinch.distanceDelta * 0.005, 0, 1)
            }
            // Left drag: orbit
            else
            {
                this.orbit(- pointer.delta.x / smallestSide * Math.PI * 1.2, - pointer.delta.y / smallestSide * Math.PI * 0.8)
            }
        })

        this.game.inputs.events.on('zoom', (action) =>
        {
            this.zoom.baseRatio -= action.value * this.zoom.sensitivity
            this.zoom.baseRatio = clamp(this.zoom.baseRatio, 0, 1)
        })

        this.game.canvasElement.addEventListener('dblclick', () => { this.reset() })
    }

    setActions()
    {
        this.game.inputs.addActions([
            { name: 'cameraReset', categories: [ 'mission' ], keys: [ 'Keyboard.KeyC', 'Keyboard.KeyF', 'Gamepad.r3' ] },
            { name: 'cameraLeft', categories: [ 'mission' ], keys: [ 'Keyboard.KeyQ' ] },
            { name: 'cameraRight', categories: [ 'mission' ], keys: [ 'Keyboard.KeyE' ] },
            { name: 'zoomIn', categories: [ 'mission' ], keys: [ 'Gamepad.r1' ] },
            { name: 'zoomOut', categories: [ 'mission' ], keys: [ 'Gamepad.l1' ] }
        ])

        this.game.inputs.events.on('cameraReset', (action) =>
        {
            if(action.active)
                this.reset()
        })
    }

    orbit(theta, phi)
    {
        this.spherical.theta += theta
        this.spherical.phi = clamp(this.spherical.phi + phi, this.spherical.phiLimits.min, this.spherical.phiLimits.max)
    }

    // Default framing, tracking the rover again
    reset()
    {
        this.focusPoint.isTracking = true

        // Shortest way back to the default angle
        const turns = Math.round((this.spherical.theta - DEFAULT_THETA) / (Math.PI * 2))
        gsap.to(this.spherical, { theta: DEFAULT_THETA + turns * Math.PI * 2, phi: DEFAULT_PHI, duration: 1, ease: 'power2.inOut', overwrite: true })
        gsap.to(this.zoom, { baseRatio: 0, duration: 1, ease: 'power2.inOut', overwrite: true })
    }

    resize()
    {
        this.ratioOverflow = Math.max(1, this.idealRatio / this.game.viewport.ratio) - 1

        this.camera.aspect = this.game.viewport.width / this.game.viewport.height
        this.camera.updateProjectionMatrix()
    }

    update()
    {
        const delta = this.game.ticker.delta
        const inputs = this.game.inputs
        const actions = inputs.actions

        // Gamepad right stick: orbit at an eased rate; keys: orbit; shoulder buttons: zoom
        const stick = inputs.gamepad.joysticks.right
        const stickOrbit = this.stickOrbit
        const curve = (value) => Math.sign(value) * Math.abs(value) ** stickOrbit.exponent
        const stickLive = stick.active && !inputs.filters.has('cinematic')
        const targetTheta = stickLive ? - curve(stick.safeX) * stickOrbit.thetaSpeed : 0
        const targetPhi = stickLive ? curve(stick.safeY) * stickOrbit.phiSpeed : 0 // inverted vertical axis
        const ease = (current, target) => current + (target - current) * Math.min(1, delta * (target === 0 ? stickOrbit.releaseEasing : stickOrbit.easing))
        stickOrbit.theta = ease(stickOrbit.theta, targetTheta)
        stickOrbit.phi = ease(stickOrbit.phi, targetPhi)
        if(targetTheta === 0 && Math.abs(stickOrbit.theta) < 0.002)
            stickOrbit.theta = 0
        if(targetPhi === 0 && Math.abs(stickOrbit.phi) < 0.002)
            stickOrbit.phi = 0
        if(stickOrbit.theta !== 0 || stickOrbit.phi !== 0)
            this.orbit(stickOrbit.theta * delta, stickOrbit.phi * delta)

        if(actions.get('cameraLeft')?.active)
            this.orbit(delta * 1.6, 0)
        if(actions.get('cameraRight')?.active)
            this.orbit(- delta * 1.6, 0)
        if(actions.get('zoomIn')?.active)
            this.zoom.baseRatio = clamp(this.zoom.baseRatio + delta * 0.8, 0, 1)
        if(actions.get('zoomOut')?.active)
            this.zoom.baseRatio = clamp(this.zoom.baseRatio - delta * 0.8, 0, 1)

        // Focus point
        if(this.focusPoint.isTracking)
            this.focusPoint.position.copy(this.focusPoint.trackedPosition)
        else
            this.focusPoint.position.y = this.focusPoint.trackedPosition.y

        if(this.focusPoint.magnet.active)
        {
            const magnetDelta = { x: this.focusPoint.trackedPosition.x - this.focusPoint.position.x, z: this.focusPoint.trackedPosition.z - this.focusPoint.position.z }
            const distanceToMagnet = Math.hypot(magnetDelta.x, magnetDelta.z)
            const magnetStrength = distanceToMagnet * this.focusPoint.magnet.multiplier
            this.focusPoint.position.x += magnetStrength * magnetDelta.x * delta
            this.focusPoint.position.z += magnetStrength * magnetDelta.z * delta
        }

        // Horizontal easing as in folio, a slower one for the height
        // Exponential, so the camera's lag does not depend on the frame rate (at 10/s it trails by speed / 10)
        const focusEasing = 1 - Math.exp(- delta * 10)
        const heightEasing = 1 - Math.exp(- delta * 2.5)
        const previous = this.focusPoint.smoothedPosition.clone()
        this.focusPoint.smoothedPosition.x += (this.focusPoint.position.x - this.focusPoint.smoothedPosition.x) * focusEasing
        this.focusPoint.smoothedPosition.z += (this.focusPoint.position.z - this.focusPoint.smoothedPosition.z) * focusEasing
        this.focusPoint.smoothedPosition.y += (this.focusPoint.position.y - this.focusPoint.smoothedPosition.y) * heightEasing
        const focusPointSpeed = Math.hypot(this.focusPoint.smoothedPosition.x - previous.x, this.focusPoint.smoothedPosition.z - previous.z) / Math.max(delta, 1e-4)

        // Zoom
        // The per-frame speed is noisy (frame times vary); unfiltered, the noise moves the radius and shakes the
        // camera (measured: twice the vehicle's own jerk, 20 times vertically)
        this.zoom.speed += (focusPointSpeed - this.zoom.speed) * (1 - Math.exp(- delta * 3))
        const zoomSpeedRatio = smoothstep(this.zoom.speed, this.zoom.speedEdge.min, this.zoom.speedEdge.max)
        this.zoom.ratio = this.zoom.baseRatio

        if(this.focusPoint.isTracking)
            this.zoom.ratio += this.zoom.speedAmplitude * zoomSpeedRatio

        this.zoom.smoothedRatio = lerp(this.zoom.smoothedRatio, this.zoom.ratio, 1 - Math.exp(- delta * 10))

        // Radius
        const radiusMax = this.spherical.radius.edges.max + this.ratioOverflow * this.spherical.radius.nonIdealRatioOffset
        this.spherical.radius.current = lerp(this.spherical.radius.edges.min, radiusMax, 1 - this.zoom.smoothedRatio)
        this.spherical.offset.setFromSphericalCoords(this.spherical.radius.current, this.spherical.phi, this.spherical.theta)

        // Position
        this.position.copy(this.focusPoint.smoothedPosition).add(this.spherical.offset)

        // Never below the ground: raise the camera, keep looking at the focus point
        const terrain = this.game.terrain
        if(terrain)
        {
            const ground = terrain.getHeight(this.position.x, this.position.z) + 1.2
            if(this.position.y < ground)
                this.position.y = ground
        }

        this.camera.position.copy(this.position)

        // Look at and roll
        this.camera.rotation.set(0, 0, 0)
        this.camera.lookAt(this.focusPoint.smoothedPosition)

        this.roll.velocity = - this.roll.value * this.roll.pullStrength * this.game.ticker.deltaScaled
        this.roll.speed += this.roll.velocity
        this.roll.value += this.roll.speed * this.game.ticker.deltaScaled
        this.roll.speed *= 1 - this.roll.damping * this.game.ticker.deltaScaled
        this.camera.rotation.z += this.roll.value

        this.camera.updateMatrixWorld()
    }
}
