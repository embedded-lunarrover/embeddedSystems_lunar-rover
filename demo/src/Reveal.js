// From Reveal in folio-2025 by Bruno Simon (MIT): the spawn sequence. See THIRD_PARTY_NOTICES.md
//
//   step 0  the loading ring closes (Intro.circle.hide), the grid appears, the world is revealed in a small
//           disc around the spawn point (0 -> REVEAL_SMALL, back.out(1.7), 2 s) while the camera eases out
//           (zoom 0.6 -> 0.3, power1.inOut, 1.25 s) and the label pops in. Then it waits for a click inside
//           the disc, Enter, W / ArrowUp, ArrowDown, D or the gamepad's A / Cross.
//   step 1  the disc grows over the world (-> 30, back.in(1.3), 2 s, then everything), the label hides, the
//           camera pulls back to its driving distance (zoom -> 0, back.in(1.5), 1.75 s) and starts tracking.
//   step 2  grid and intro objects are destroyed, the interface comes in and the first mission starts.
//
// Every material of the world goes through the reveal: fragments farther than `distance` from the spawn
// point are discarded, a thin ring at the edge glows in the reveal colour (nodeMaterial, applyMask,
// ringOutput). Timings, eases and the structure of the steps are the original's; the values that depend on
// the scene (disc radius, colour) are adapted. The sound and the sound button are left out (no audio here).

import * as THREE from 'three/webgpu'
import { color, mix, positionWorld, texture, uniform, vec2, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Game } from './Game.js'

const REVEAL_SMALL = 4.6 // metres: the rover (3.3 m long) and the ground around it

export class Reveal
{
    constructor()
    {
        this.game = Game.getInstance()

        this.step = - 1
        const respawn = this.game.respawns.getDefault()
        this.position = respawn.position.clone()
        this.position2Uniform = uniform(vec2(this.position.x, this.position.z))
        this.distance = uniform(0)
        this.thickness = uniform(0.05)
        this.color = uniform(color('#9cbcff'))
        this.intensity = uniform(7)
        this.intensityMultiplier = 1
        this.radius = REVEAL_SMALL

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 10)
    }

    // Shader pieces ----------------------------------------------------------------------------------------

    distanceNode()
    {
        return positionWorld.xz.sub(this.position2Uniform).length()
    }

    // Mix of the ring colour over a colour: 1 on the ring, 0 inside
    ringNode()
    {
        return this.distanceNode().step(this.distance.sub(this.thickness))
    }

    // For materials that compute their own output (SurfaceMaterial): the ring over the output colour.
    // Use with applyMask, which does the discarding
    ringOutput(outputColor)
    {
        return vec4(mix(outputColor.rgb, this.color.mul(this.intensity), this.ringNode()), outputColor.a)
    }

    // For lit node materials: discard outside (also in the shadow pass), ring as emission
    applyMask(material)
    {
        material.maskNode = this.distanceNode().lessThanEqual(this.distance)
        return material
    }

    // GLTFLoader gives classic materials; turn one into its node counterpart with the reveal applied
    nodeMaterial(source)
    {
        const material = new THREE.MeshStandardNodeMaterial()
        THREE.MeshStandardMaterial.prototype.copy.call(material, source)
        material.name = source.name

        const emissive = source.emissiveMap
            ? texture(source.emissiveMap).rgb.mul(color(source.emissive.clone())).mul(source.emissiveIntensity)
            : color(source.emissive.clone()).mul(source.emissiveIntensity)
        material.emissiveNode = emissive.add(this.color.mul(this.intensity).mul(this.ringNode()))

        return this.applyMask(material)
    }

    // Steps ------------------------------------------------------------------------------------------------

    updateStep(step)
    {
        const speedMultiplier = location.hash.match(/skip/i) ? 4 : 1
        const intro = this.game.intro

        // Step 0
        if(step === 0)
        {
            // Intro loader => Hide circle
            intro.circle.hide(() =>
            {
                // Grid
                this.game.grid.show()

                // Reveal
                this.distance.value = 0

                gsap.to(
                    this.distance,
                    {
                        value: REVEAL_SMALL,
                        ease: 'back.out(1.7)',
                        duration: 2 / speedMultiplier,
                        overwrite: true
                    }
                )

                // View
                this.game.view.zoom.smoothedRatio = 0.6
                this.game.view.zoom.baseRatio = 0.6

                gsap.to(
                    this.game.view.zoom,
                    {
                        baseRatio: 0.3,
                        ease: 'power1.inOut',
                        duration: 1.25 / speedMultiplier,
                        overwrite: true
                    }
                )

                // Intro loader => Show label
                intro.setText()
                this.game.ticker.wait(1, () =>
                {
                    intro.showLabel()
                })

                // Click
                if(location.hash.match(/skip/i))
                {
                    this.updateStep(1)
                }
                else
                {
                    // Next function
                    const next = () =>
                    {
                        this.updateStep(1)
                        this.game.inputs.events.off('introStart', inputCallback)
                        this.game.inputs.pointer.events.off('down', downCallback)
                        this.game.inputs.pointer.events.off('up', clickCallback)
                        this.game.inputs.pointer.events.off('move', hoverCallback)
                        document.documentElement.classList.remove('is-reveal-hover')
                    }

                    // Input callback
                    const inputCallback = (action) =>
                    {
                        if(action.active)
                            next()
                    }

                    // Click (and hover) inside the revealed disc, on the ground plane of the spawn point
                    const isInside = () =>
                    {
                        const pointer = this.game.inputs.pointer.current
                        const ndc = new THREE.Vector2((pointer.x / this.game.viewport.width) * 2 - 1, - (pointer.y / this.game.viewport.height) * 2 + 1)
                        const raycaster = new THREE.Raycaster()
                        raycaster.setFromCamera(ndc, this.game.view.camera)
                        const point = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), - this.position.y), new THREE.Vector3())
                        return point && Math.hypot(point.x - this.position.x, point.z - this.position.z) < REVEAL_SMALL
                    }
                    let downPosition = null
                    const downCallback = () => { downPosition = { ...this.game.inputs.pointer.current } }
                    const clickCallback = () =>
                    {
                        const pointer = this.game.inputs.pointer.current
                        const moved = downPosition ? Math.hypot(pointer.x - downPosition.x, pointer.y - downPosition.y) : 0
                        if(moved < 6 && isInside())
                            next()
                    }
                    const hoverCallback = () =>
                    {
                        const inside = isInside()
                        document.documentElement.classList.toggle('is-reveal-hover', inside)
                        gsap.to(this, { intensityMultiplier: inside ? 1.22 : 1, duration: 0.2, overwrite: true })
                    }
                    this.game.inputs.pointer.events.on('down', downCallback)
                    this.game.inputs.pointer.events.on('up', clickCallback)
                    this.game.inputs.pointer.events.on('move', hoverCallback)

                    // Inputs (for gamepad and keyboard)
                    this.game.inputs.addActions([
                        { name: 'introStart', categories: [ 'intro' ], keys: [ 'Gamepad.cross', 'Keyboard.Enter', 'Keyboard.ArrowUp', 'Keyboard.ArrowDown', 'Keyboard.KeyW', 'Keyboard.KeyD' ] }
                    ])
                    this.game.inputs.events.on('introStart', inputCallback)
                }
            })
        }
        else if(step === 1)
        {
            // Reveal
            gsap.to(
                this.distance,
                {
                    value: 30,
                    ease: 'back.in(1.3)',
                    duration: 2 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.distance.value = 99999
                        this.game.sky.show()
                    }
                }
            )

            // Intro loader => Hide label
            intro.hideLabel()

            // Inputs: nothing until the mode starts in step 2
            this.game.inputs.setFilters([ 'cinematic' ])

            // View
            this.game.view.focusPoint.isTracking = true
            this.game.view.focusPoint.magnet.active = false

            gsap.to(
                this.game.view.zoom,
                {
                    baseRatio: 0,
                    ease: 'back.in(1.5)',
                    duration: 1.75 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.updateStep(2)
                    }
                }
            )
        }
        else if(step === 2)
        {
            this.game.grid.destroy()
            this.game.grid = null
            this.game.intro.destroy()
            this.game.intro = null

            this.game.start()

            this.game.ticker.events.off('tick', this.update)
        }

        this.step = step
    }

    update()
    {
        this.intensity.value = 7 * this.intensityMultiplier
    }
}
