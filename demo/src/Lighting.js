// Adapted from folio-2025 by Bruno Simon (MIT): one directional light whose shadow camera follows the
// point the view looks at. The day cycle is gone; the Sun stands still, low in the east-north-east, so that
// the craters cast long, hard shadows across the floor. See THIRD_PARTY_NOTICES.md

import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { Game } from './Game.js'

export class Lighting
{
    constructor()
    {
        this.game = Game.getInstance()

        // Direction towards the Sun: 12 degrees above the horizon, 10 degrees north of east
        this.elevation = THREE.MathUtils.degToRad(12)
        this.azimuth = THREE.MathUtils.degToRad(10)
        this.direction = new THREE.Vector3(
            Math.cos(this.elevation) * Math.cos(this.azimuth),
            Math.sin(this.elevation),
            - Math.cos(this.elevation) * Math.sin(this.azimuth)
        ).normalize()

        this.directionUniform = uniform(this.direction)
        this.intensity = 3.2
        this.intensityUniform = uniform(this.intensity)

        this.shadowAmplitude = 32
        this.distance = 200

        this.setLight()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 9)
    }

    setLight()
    {
        // No atmosphere: the Sun is the only light. A dim fill from below stands for sunlight reflected by the
        // surrounding regolith, which keeps the shaded side of the rover from being pure black.
        this.light = new THREE.DirectionalLight(0xfffaf2, this.intensity)
        this.light.castShadow = true
        this.light.shadow.mapSize.set(4096, 4096)
        this.light.shadow.camera.left = - this.shadowAmplitude
        this.light.shadow.camera.right = this.shadowAmplitude
        this.light.shadow.camera.top = this.shadowAmplitude
        this.light.shadow.camera.bottom = - this.shadowAmplitude
        this.light.shadow.camera.near = this.distance - 120
        this.light.shadow.camera.far = this.distance + 120
        this.light.shadow.bias = - 0.0004
        this.light.shadow.normalBias = 0.04
        this.light.shadow.radius = 1.5
        this.light.shadow.camera.updateProjectionMatrix()

        this.fill = new THREE.HemisphereLight(0x000000, 0x8a8782, 1.1)

        this.game.scene.add(this.light, this.light.target, this.fill)
    }

    update()
    {
        // Snap to shadow map texels so the shadow edges do not shimmer while the camera moves
        const focus = this.game.view ? this.game.view.focusPoint.smoothedPosition : new THREE.Vector3()
        const texel = (this.shadowAmplitude * 2) / this.light.shadow.mapSize.x
        const x = Math.round(focus.x / texel) * texel
        const z = Math.round(focus.z / texel) * texel

        this.light.target.position.set(x, focus.y, z)
        this.light.position.copy(this.direction).multiplyScalar(this.distance).add(this.light.target.position)
    }
}
