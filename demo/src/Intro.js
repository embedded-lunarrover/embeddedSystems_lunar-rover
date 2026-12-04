// From Intro in folio-2025 by Bruno Simon (MIT): the loading ring around the spawn point, filled clockwise with
// the loading progress (smoothed), hidden with power4.in when loading is done; and the floating label with the
// controls, which pops in with elastic.out(0.5) and changes with the input device (keyboard, Xbox,
// PlayStation). See THIRD_PARTY_NOTICES.md
//
// Changes: the label's artwork in folio is a set of textures made for the portfolio. Here the label is drawn
// on a canvas with the same structure (controls, then how to start). The sound button is left out.

import * as THREE from 'three/webgpu'
import { Fn, PI2, atan, positionGeometry, uniform, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Game } from './Game.js'
import { Inputs } from './Inputs/Inputs.js'

const LABELS = {
    mouseKeyboard: [ 'W A S D  or  arrows  ·  drive', 'Space  ·  brake        drag  ·  look', 'Enter  or  click the circle  ·  start' ],
    gamepadXbox: [ 'Left stick  ·  drive and steer', 'Right stick  ·  look      RT LT  ·  throttle', 'Ⓐ  ·  start' ],
    gamepadPlaystation: [ 'Left stick  ·  drive and steer', 'Right stick  ·  look      R2 L2  ·  throttle', '✕  ·  start' ],
    gamepadGeneric: [ 'Left stick  ·  drive and steer', 'Right stick  ·  look      K  ·  calibrate', 'Enter  or  click the circle  ·  start' ]
}

export class Intro
{
    constructor()
    {
        this.game = Game.getInstance()

        const respawn = this.game.respawns.getDefault()
        this.center = respawn.position.clone()

        this.setCircle()
        this.setLabel()

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 8)
    }

    setLabel()
    {
        this.label = new THREE.Group()
        this.label.position.copy(this.center)
        this.label.position.x += 4.2
        this.label.position.z -= 2.4
        this.label.position.y += 2.6
        this.label.scale.setScalar(0.01)
        this.game.scene.add(this.label)
    }

    setCircle()
    {
        this.circle = {}

        const radius = 4.6
        const thickness = 0.05
        this.circle.progress = 0
        this.circle.smoothedProgress = uniform(0)

        // Geometry
        const geometry = new THREE.RingGeometry(radius - thickness, radius, 128, 1)

        // Material
        const material = new THREE.MeshBasicNodeMaterial()
        material.outputNode = Fn(() =>
        {
            const angle = atan(positionGeometry.y, positionGeometry.x)
            const angleProgress = angle.div(PI2).add(0.5).oneMinus()

            this.circle.smoothedProgress.lessThan(angleProgress).discard()

            return vec4(this.game.reveal.color.mul(this.game.reveal.intensity), 1)
        })()

        // Mesh
        const mesh = new THREE.Mesh(geometry, material)

        mesh.position.copy(this.center)
        mesh.position.y += 0.02
        mesh.rotation.x = - Math.PI * 0.5
        mesh.rotation.z = Math.PI * 0.5

        this.game.scene.add(mesh)

        this.circle.mesh = mesh

        // Hide
        this.circle.hide = (callback = null) =>
        {
            const dummy = { scale: 1 }
            gsap.to(
                dummy,
                {
                    scale: 0,
                    duration: 1.5,
                    ease: 'power4.in',
                    overwrite: true,
                    onUpdate: () =>
                    {
                        mesh.scale.setScalar(dummy.scale)
                    },
                    onComplete: () =>
                    {
                        if(typeof callback === 'function')
                            callback()

                        mesh.removeFromParent()
                    }
                }
            )
        }
    }

    setText()
    {
        this.text = {}

        const canvas = document.createElement('canvas')
        canvas.width = 1024
        canvas.height = 320
        const context = canvas.getContext('2d')
        const canvasTexture = new THREE.CanvasTexture(canvas)
        canvasTexture.colorSpace = THREE.SRGBColorSpace
        canvasTexture.anisotropy = 4

        this.text.updateTexture = () =>
        {
            // Define name
            let name = 'mouseKeyboard'

            const gamepad = this.game.inputs.gamepad
            if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
                name = gamepad.mappingName === 'generic' ? 'gamepadGeneric' : gamepad.type === 'playstation' ? 'gamepadPlaystation' : 'gamepadXbox'

            const lines = LABELS[name]
            context.clearRect(0, 0, canvas.width, canvas.height)
            context.fillStyle = '#ebe8e3'
            context.textBaseline = 'middle'
            context.font = '500 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
            context.fillText(lines[0], 24, 60)
            context.fillText(lines[1], 24, 140)
            context.fillStyle = '#9cbcff'
            context.font = '600 52px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
            context.fillText(lines[2], 24, 246)
            canvasTexture.needsUpdate = true
        }

        this.text.updateTexture()

        const material = new THREE.MeshBasicNodeMaterial({ map: canvasTexture, transparent: true, depthWrite: false })
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), material)
        mesh.renderOrder = 5
        this.label.add(mesh)

        // Face the camera
        this.label.lookAt(this.game.view.camera.position)

        this.game.inputs.gamepad.events.on('typeChange', this.text.updateTexture)
        this.game.inputs.events.on('modeChange', this.text.updateTexture)

        this.text.mesh = mesh
        this.text.texture = canvasTexture
    }

    showLabel()
    {
        const dummy = { scale: 0 }
        gsap.to(
            dummy,
            {
                scale: 1,
                duration: 2,
                delay: 1,
                ease: 'elastic.out(0.5)',
                overwrite: true,
                onUpdate: () =>
                {
                    this.label.scale.setScalar(dummy.scale)
                }
            }
        )
    }

    hideLabel()
    {
        const dummy = { scale: this.label.scale.x }
        gsap.to(
            dummy,
            {
                scale: 0,
                duration: 0.3,
                ease: 'power2.in',
                overwrite: true,
                onUpdate: () =>
                {
                    this.label.scale.setScalar(dummy.scale)
                }
            }
        )
    }

    updateProgress(progress)
    {
        this.circle.progress = progress
    }

    update()
    {
        this.circle.smoothedProgress.value += (this.circle.progress - this.circle.smoothedProgress.value) * this.game.ticker.delta * 10
    }

    destroy()
    {
        this.label.removeFromParent()

        this.circle.mesh.geometry.dispose()
        this.circle.mesh.material.dispose()

        if(this.text)
        {
            this.text.mesh.geometry.dispose()
            this.text.mesh.material.dispose()
            this.text.texture.dispose()
            this.game.inputs.gamepad.events.off('typeChange', this.text.updateTexture)
            this.game.inputs.events.off('modeChange', this.text.updateTexture)
        }

        this.game.ticker.events.off('tick', this.update)
    }
}
