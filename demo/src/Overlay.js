// From Overlay in folio-2025 by Bruno Simon (MIT): a full-screen wipe that hides the scene while the vehicle is
// moved (respawn), sweeping diagonally from one corner, then away towards the other. See THIRD_PARTY_NOTICES.md
//
// Changes: the original's pattern texture is replaced by its own procedural diagonal strokes, in the
// interface's dark grey; durations are shorter (0.7 s in, 1.1 s out instead of 2 s and 4 s) because it also
// covers mode changes; no sound.

import * as THREE from 'three/webgpu'
import { Fn, If, color, mix, positionGeometry, screenUV, uniform, vec4, viewportCoordinate } from 'three/tsl'
import gsap from 'gsap'
import { Game } from './Game.js'

export class Overlay
{
    constructor()
    {
        this.game = Game.getInstance()

        const colorA = uniform(color('#101112'))
        const colorB = uniform(color('#050505'))
        this.progress = uniform(0)
        this.strokeSize = uniform(14 * this.game.viewport.pixelRatio)
        this.inverted = uniform(0)
        const diagonalAmplitude = 0.5
        const diagonalInvertMultipilier = 1 + diagonalAmplitude * 2

        const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
        material.outputNode = Fn(() =>
        {
            // Stroke
            const mask = viewportCoordinate.x.add(viewportCoordinate.y).div(this.strokeSize).mod(1).sub(0.5).mul(2).abs().toVar()

            If(this.inverted.greaterThan(0.5), () =>
            {
                mask.assign(mask.oneMinus())
            })

            // Diagonal
            const diagonalRatio = screenUV.length().div(1.414).toVar()
            If(this.inverted.greaterThan(0.5), () =>
            {
                diagonalRatio.assign(diagonalRatio.oneMinus())
            })
            const diagonalProgress = this.progress.sub(diagonalRatio.mul(diagonalAmplitude)).mul(diagonalInvertMultipilier)

            // Discard
            diagonalProgress.lessThan(mask).discard()

            return vec4(mix(colorA, colorB, screenUV.length()), 1)
        })()
        material.vertexNode = vec4(positionGeometry.x, positionGeometry.y, 0, 1)

        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = 99
        this.mesh.visible = false
        this.game.scene.add(this.mesh)

        this.game.viewport.events.on('change', () =>
        {
            this.strokeSize.value = 14 * this.game.viewport.pixelRatio
        })
    }

    show(callback)
    {
        this.inverted.value = 0
        this.mesh.visible = true
        gsap.to(this.progress, { value: 1, ease: 'power1.inOut', overwrite: true, duration: 0.7, onComplete: () =>
        {
            if(typeof callback === 'function')
                callback()
        } })
    }

    hide(callback)
    {
        this.inverted.value = 1
        gsap.to(this.progress, { value: 0, ease: 'power1.inOut', overwrite: true, duration: 1.1, onComplete: () =>
        {
            this.mesh.visible = false

            if(typeof callback === 'function')
                callback()
        } })
    }
}
