// Adapted from folio-2025 by Bruno Simon (MIT): WebGPU renderer (WebGL 2 fallback) driving the ticker,
// render pipeline with bloom. The depth-of-field pass is dropped: in vacuum the far crater rim is as sharp
// as the ground in front of the rover. See THIRD_PARTY_NOTICES.md

import * as THREE from 'three/webgpu'
import { pass } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { Game } from './Game.js'

export class Rendering
{
    constructor()
    {
        this.game = Game.getInstance()
    }

    async setRenderer()
    {
        this.renderer = new THREE.WebGPURenderer({
            canvas: this.game.canvasElement,
            powerPreference: 'high-performance',
            antialias: this.game.viewport.pixelRatio < 2
        })
        this.renderer.setSize(this.game.viewport.width, this.game.viewport.height)
        this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = THREE.PCFShadowMap
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping
        this.renderer.toneMappingExposure = 1

        await this.renderer.init()

        this.renderer.setAnimationLoop((elapsed) => { this.game.ticker.update(elapsed) })
    }

    setPostprocessing()
    {
        this.pipeline = new THREE.RenderPipeline(this.renderer)

        const scenePass = pass(this.game.scene, this.game.view.camera)
        const scenePassColor = scenePass.getTextureNode('output')

        // Only the sun is brighter than 1, so only the sun blooms
        this.bloomPass = bloom(scenePassColor)
        this.bloomPass.threshold.value = 1
        this.bloomPass.strength.value = 0.35
        this.bloomPass.radius.value = 0.6

        this.pipeline.outputNode = scenePassColor.add(this.bloomPass)
    }

    start()
    {
        this.game.ticker.events.on('tick', () =>
        {
            this.pipeline.render()
        }, 998)

        this.game.viewport.events.on('change', () =>
        {
            this.renderer.setSize(this.game.viewport.width, this.game.viewport.height)
            this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
        })
    }
}
