// Adapted from Tracks in folio-2025 by Bruno Simon (MIT): wheel tracks are drawn from above into a render
// target that the terrain shader samples. See THIRD_PARTY_NOTICES.md
//
// Differences: there is no wind or rain on the Moon, so tracks never fade; a new mission clears them. Each wheel
// in contact stamps a segment from its previous contact point to the current one into a render target of
// FREE_SIZE metres around the base, large enough for the whole exploration area (distance 4 = 160 m beyond the
// base zone). A plain rut: at about 9 cm per texel the texels are too coarse for a tread pattern.

import * as THREE from 'three/webgpu'
import { Fn, abs, max, step, texture, uniform, uv, vec2, vec4 } from 'three/tsl'
import { Game } from './Game.js'
import { LANDER_POSITION } from './Lander.js'

const FREE_SIZE = 380     // metres
const FREE_RESOLUTION = 4096

export class Tracks
{
    constructor()
    {
        this.game = Game.getInstance()
        this.setFree()
    }

    setFree()
    {
        const free = {}
        free.center = new THREE.Vector2(LANDER_POSITION.x, LANDER_POSITION.z)
        free.size = FREE_SIZE

        const half = free.size / 2
        free.camera = new THREE.OrthographicCamera(- half, half, half, - half, 0.1, 10)
        free.camera.position.set(free.center.x, 5, free.center.y)
        free.camera.rotation.x = - Math.PI * 0.5

        free.renderTarget = new THREE.RenderTarget(FREE_RESOLUTION, FREE_RESOLUTION, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter
        })
        free.cleared = false
        this.freeActive = uniform(0)

        // One quad per wheel, rewritten for every stamp
        const wheels = 6
        free.positions = new Float32Array(wheels * 6 * 3)
        const uvs = new Float32Array(wheels * 6 * 2)
        for(let w = 0; w < wheels; w++)
            uvs.set([ 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1 ], w * 12)
        free.geometry = new THREE.BufferGeometry()
        free.geometry.setAttribute('position', new THREE.BufferAttribute(free.positions, 3))
        free.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))

        // Maximum blending: a wheel passing twice does not darken the rut further
        const material = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide })
        material.blending = THREE.CustomBlending
        material.blendEquation = THREE.MaxEquation
        material.blendSrc = THREE.OneFactor
        material.blendDst = THREE.OneFactor
        material.outputNode = Fn(() =>
        {
            const across = uv().x.sub(0.5).mul(2)
            return vec4(abs(across).smoothstep(1, 0.6).mul(0.8), 0, 0, 1)
        })()

        free.mesh = new THREE.Mesh(free.geometry, material)
        free.mesh.frustumCulled = false
        free.scene = new THREE.Scene()
        free.scene.add(free.camera, free.mesh)

        free.last = []
        this.free = free
    }

    // wheels [ { inContact, contactPoint, width } ], called every frame
    stampFree(wheels)
    {
        const free = this.free
        const side = new THREE.Vector3()
        const direction = new THREE.Vector3()
        let stamped = false

        free.positions.fill(0)

        for(let i = 0; i < wheels.length; i++)
        {
            const wheel = wheels[i]
            const last = free.last[i]

            if(!wheel.inContact)
            {
                free.last[i] = null
                continue
            }
            if(!last)
            {
                free.last[i] = wheel.contactPoint.clone()
                continue
            }

            direction.subVectors(wheel.contactPoint, last).setY(0)
            const length = direction.length()
            if(length < 0.05)
                continue
            if(length > 2) // teleported
            {
                last.copy(wheel.contactPoint)
                continue
            }

            side.set(- direction.z, 0, direction.x).divideScalar(length).multiplyScalar(wheel.width / 2)
            const a = [ last.x - side.x, last.z - side.z ], b = [ last.x + side.x, last.z + side.z ]
            const c = [ wheel.contactPoint.x - side.x, wheel.contactPoint.z - side.z ], d = [ wheel.contactPoint.x + side.x, wheel.contactPoint.z + side.z ]
            const quad = [ a, b, c, b, d, c ]
            for(let v = 0; v < 6; v++)
                free.positions.set([ quad[v][0], 0, quad[v][1] ], (i * 6 + v) * 3)

            last.copy(wheel.contactPoint)
            stamped = true
        }

        if(!stamped)
            return

        free.geometry.attributes.position.needsUpdate = true

        const renderer = this.game.rendering.renderer
        const state = THREE.RendererUtils.resetRendererState(renderer)
        renderer.setPixelRatio(1)
        renderer.setRenderTarget(free.renderTarget)
        if(!free.cleared)
        {
            renderer.setClearColor(0x000000, 0)
            renderer.clear()
            free.cleared = true
            this.freeActive.value = 1
        }
        renderer.autoClear = false
        renderer.render(free.scene, free.camera)
        renderer.setRenderTarget(null)
        THREE.RendererUtils.restoreRendererState(renderer, state)
    }

    // New mission: no tracks, and the next contact starts a new segment
    clear()
    {
        this.free.last = []
        this.free.cleared = false
        this.freeActive.value = 0
    }

    // Track value (0 untouched .. 1 tread ridge) at a world position, for the terrain shader
    sampleNode(positionXZ)
    {
        // The layer exists only after the first stamp; outside its square it is 0
        const freeUv = vec2(
            positionXZ.x.sub(this.free.center.x).div(this.free.size).add(0.5),
            positionXZ.y.sub(this.free.center.y).div(this.free.size).add(0.5)
        )
        const offset = freeUv.sub(0.5).abs()
        const inside = step(max(offset.x, offset.y), 0.499)
        return texture(this.free.renderTarget.texture, freeUv).r.mul(inside).mul(this.freeActive)
    }
}
