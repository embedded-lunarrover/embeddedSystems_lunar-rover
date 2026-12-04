// Lunar terrain built from "Moon - Petavius crater" by Sebastian Sosnowski (CC BY 4.0).
//
// Takes the role of Terrain/Floor in folio-2025 (a height field the vehicle drives on, sampled on the CPU
// and displayed by a shaded mesh), rebuilt for this model:
//
//  1. The low-poly Sketchfab mesh is rasterised into a height map. Its baked colour and normal maps (from the
//     high-poly sculpt) are kept and mapped by the same linear UVs.
//  2. Around the base the surface gets the detail the model cannot have at rover scale: small craters with
//     raised rims and gentle undulation. A strip north of the base (the straight track of V1, CLEAR_STRIP long)
//     stays free of craters, so the start looks as before.
//  3. One mesh, a grid whose cells are about 0.4 m near the base and grow towards the edges.
//  4. The long shadows of the crater relief beyond the shadow map are precomputed once (the Sun stands
//     still) by marching towards the Sun through the height map.

import * as THREE from 'three/webgpu'
import { Fn, float, mx_noise_float, normalWorld, positionWorld, texture, uv, vec2, vec3 } from 'three/tsl'
import { Game } from './Game.js'
import { SurfaceMaterial } from './SurfaceMaterial.js'
import { fbm, random } from './utilities/noise.js'
import { smoothstep } from './utilities/maths.js'

const MODEL_EXTENT = 0.95  // the model spans -0.95..0.95 on both horizontal axes
const SIZE = 1400          // metres across in the scene
const SITE = { x: - 156, z: - 10 } // the base, on a level part of the crater floor (metres from the model centre)
export const CLEAR_STRIP = 20      // metres north of the base without craters
export const DETAIL_CENTER = { x: 0, z: - CLEAR_STRIP * 0.5 } // centre of the detailed surface around the base

export class Terrain
{
    constructor()
    {
        this.game = Game.getInstance()

        this.scale = SIZE / (MODEL_EXTENT * 2) // model units -> metres
        this.offset = new THREE.Vector3(SITE.x, 0, SITE.z)

        this.setHeightMap()
        this.offset.y = this.getBaseHeight(0, 0)
        this.setCraters()
        this.setGeometry()
        this.setHorizonShadow()
        this.setMaterial()

        this.mesh = new THREE.Mesh(this.geometry, this.material)
        this.mesh.castShadow = true
        this.mesh.receiveShadow = true
        this.game.scene.add(this.mesh)
    }

    // 1. Height map ---------------------------------------------------------------------------------------

    setHeightMap()
    {
        const mesh = this.game.resources.terrainModel.scene.getObjectByProperty('isMesh', true)
        const source = mesh.material
        this.colorTexture = source.map
        this.normalTexture = source.normalMap
        for(const map of [ this.colorTexture, this.normalTexture ])
            map.anisotropy = 8

        // The attribute is interleaved with normals and UVs, so read it vertex by vertex
        const attribute = mesh.geometry.attributes.position
        const position = new Float32Array(attribute.count * 3)
        for(let i = 0; i < attribute.count; i++)
            position.set([ attribute.getX(i), attribute.getY(i), attribute.getZ(i) ], i * 3)
        const index = mesh.geometry.index.array

        // Model axes: x east, y north, z up
        this.resolution = 1024
        const n = this.resolution
        this.heights = new Float32Array(n * n)
        const cell = (MODEL_EXTENT * 2) / (n - 1)
        const toGrid = (value) => (value + MODEL_EXTENT) / cell

        for(let i = 0; i < index.length; i += 3)
        {
            const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
            const ax = toGrid(position[a]), ay = toGrid(position[a + 1]), az = position[a + 2]
            const bx = toGrid(position[b]), by = toGrid(position[b + 1]), bz = position[b + 2]
            const cx = toGrid(position[c]), cy = toGrid(position[c + 1]), cz = position[c + 2]

            const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if(Math.abs(det) < 1e-12)
                continue

            const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(n - 1, Math.ceil(Math.max(ax, bx, cx)))
            const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(n - 1, Math.ceil(Math.max(ay, by, cy)))

            for(let y = y0; y <= y1; y++)
            {
                for(let x = x0; x <= x1; x++)
                {
                    const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det
                    const l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det
                    const l3 = 1 - l1 - l2
                    if(l1 >= -1e-4 && l2 >= -1e-4 && l3 >= -1e-4)
                        this.heights[y * n + x] = l1 * az + l2 * bz + l3 * cz
                }
            }
        }
    }

    // Scene (x, z) -> continuous height map coordinates
    toMap(x, z)
    {
        const cell = (MODEL_EXTENT * 2) / (this.resolution - 1)
        return [
            ((x + this.offset.x) / this.scale + MODEL_EXTENT) / cell,
            (- (z + this.offset.z) / this.scale + MODEL_EXTENT) / cell
        ]
    }

    // Height of the Sketchfab model alone, bilinear, in metres relative to the base
    getBaseHeight(x, z)
    {
        const n = this.resolution
        let [ gx, gy ] = this.toMap(x, z)
        gx = Math.min(Math.max(gx, 0), n - 1.001)
        gy = Math.min(Math.max(gy, 0), n - 1.001)
        const ix = Math.floor(gx), iy = Math.floor(gy)
        const fx = gx - ix, fy = gy - iy
        const i = iy * n + ix
        const h = this.heights
        const top = h[i] + (h[i + 1] - h[i]) * fx
        const bottom = h[i + n] + (h[i + n + 1] - h[i + n]) * fx
        return (top + (bottom - top) * fy) * this.scale - this.offset.y
    }

    // 2. Surface detail -----------------------------------------------------------------------------------

    setCraters()
    {
        const rng = random(7)
        this.craters = []
        this.craterCellSize = 16
        this.craterCells = new Map()

        for(let i = 0; i < 2600; i++)
        {
            // Size-frequency like real crater populations: many small, few large
            const diameter = Math.min(0.7 / Math.sqrt(rng() + 1e-4), 36)
            const radius = diameter / 2
            const distance = Math.sqrt(rng()) * 260
            const angle = rng() * Math.PI * 2
            const x = Math.cos(angle) * distance
            const z = DETAIL_CENTER.z + Math.sin(angle) * distance

            // Keep the strip free
            const along = - z
            const lateral = Math.abs(x)
            if(lateral < 3.2 + radius * 1.6 && along > - 6 - radius * 1.6 && along < CLEAR_STRIP + 6 + radius * 1.6)
                continue

            const freshness = rng()
            const depth = diameter * (0.06 + 0.12 * freshness)
            const crater = { x, z, radius, depth, rim: depth * (0.15 + 0.25 * freshness) }
            this.craters.push(crater)

            const reach = radius * 1.7
            const c0 = Math.floor((x - reach) / this.craterCellSize), c1 = Math.floor((x + reach) / this.craterCellSize)
            const r0 = Math.floor((z - reach) / this.craterCellSize), r1 = Math.floor((z + reach) / this.craterCellSize)
            for(let cx = c0; cx <= c1; cx++)
            {
                for(let cz = r0; cz <= r1; cz++)
                {
                    const key = `${cx},${cz}`
                    if(!this.craterCells.has(key))
                        this.craterCells.set(key, [])
                    this.craterCells.get(key).push(crater)
                }
            }
        }
    }

    getDetailHeight(x, z)
    {
        const distance = Math.hypot(x - DETAIL_CENTER.x, z - DETAIL_CENTER.z)
        const fade = 1 - smoothstep(distance, 240, 330)
        if(fade <= 0)
            return 0

        // Undulation, calmer on the strip
        const onTrack = smoothstep(Math.abs(x), 1.8, 5) * 0.75 + 0.25
        let height = fbm(x / 26, z / 26, 4) * 0.32 + fbm(x / 3, z / 3, 3) * 0.04 * onTrack

        // Craters
        const cell = this.craterCells.get(`${Math.floor(x / this.craterCellSize)},${Math.floor(z / this.craterCellSize)}`)
        if(cell)
        {
            for(const crater of cell)
            {
                const r = Math.hypot(x - crater.x, z - crater.z) / crater.radius
                if(r < 1)
                    height += crater.rim - (crater.depth + crater.rim) * (1 - r * r)
                else if(r < 1.7)
                    height += crater.rim * Math.pow(1 - (r - 1) / 0.7, 2)
            }
        }

        return height * fade
    }

    // Height the rover drives on, also used to build the mesh
    getHeight(x, z)
    {
        return this.getBaseHeight(x, z) + this.getDetailHeight(x, z)
    }

    // 3. Mesh ---------------------------------------------------------------------------------------------

    setGeometry()
    {
        const segments = 512
        const vertices = segments + 1
        const sharpness = 4

        // Model border in scene coordinates
        const half = MODEL_EXTENT * this.scale
        const min = { x: - half - this.offset.x, z: - half - this.offset.z }
        const max = { x: half - this.offset.x, z: half - this.offset.z }
        const center = DETAIL_CENTER

        // Dense around the base, coarse towards the border
        const warp = (t, low, middle, high) =>
        {
            const s = Math.sinh(sharpness * t) / Math.sinh(sharpness)
            return s < 0 ? middle + (middle - low) * s : middle + (high - middle) * s
        }

        const positions = new Float32Array(vertices * vertices * 3)
        const uvs = new Float32Array(vertices * vertices * 2)

        for(let row = 0; row < vertices; row++)
        {
            const z = warp(row / segments * 2 - 1, min.z, center.z, max.z)
            for(let column = 0; column < vertices; column++)
            {
                const x = warp(column / segments * 2 - 1, min.x, center.x, max.x)
                const i = row * vertices + column

                // Lower the outer edge a little so the end of the model hides behind the crater rim
                const edge = Math.max(Math.abs(x + this.offset.x), Math.abs(z + this.offset.z)) / half
                const drop = smoothstep(edge, 0.82, 1) * 70

                positions[i * 3] = x
                positions[i * 3 + 1] = this.getHeight(x, z) - drop
                positions[i * 3 + 2] = z

                // The model's UVs are linear in position: u = (x + 1) / 2, v = (y + 1) / 2 in model units
                uvs[i * 2] = (x + this.offset.x) / this.scale * 0.5 + 0.5
                uvs[i * 2 + 1] = - (z + this.offset.z) / this.scale * 0.5 + 0.5
            }
        }

        const indices = new Uint32Array(segments * segments * 6)
        let k = 0
        for(let row = 0; row < segments; row++)
        {
            for(let column = 0; column < segments; column++)
            {
                const a = row * vertices + column
                const b = a + 1
                const c = a + vertices
                const d = c + 1
                indices.set([ a, c, b, b, c, d ], k)
                k += 6
            }
        }

        this.geometry = new THREE.BufferGeometry()
        this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
        this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
        this.geometry.setIndex(new THREE.BufferAttribute(indices, 1))
        this.geometry.computeVertexNormals()
        this.geometry.computeBoundingSphere()
    }

    // The rendered surface itself is the ground (a fixed triangle mesh, 'floor' category), so the
    // wheels touch exactly what is drawn. Internal edges are fixed so the wheels do not catch on them.
    setPhysical()
    {
        const RAPIER = this.game.physics.RAPIER

        this.physical = this.game.physics.getPhysical({
            type: 'fixed',
            friction: 0.6,
            restitution: 0,
            colliders: [ {
                shape: 'trimesh',
                parameters: [ this.geometry.attributes.position.array, this.geometry.index.array, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES ],
                category: 'floor'
            } ]
        })
    }

    // 4. Shadows of the large relief ---------------------------------------------------------------------

    setHorizonShadow()
    {
        const n = 512
        const step = (this.resolution - 1) / (n - 1)
        const metersPerTexel = (MODEL_EXTENT * 2 * this.scale) / (this.resolution - 1)
        const sun = this.game.lighting.direction
        const horizontal = Math.hypot(sun.x, sun.z)
        const rise = sun.y / horizontal * metersPerTexel // metres per height map texel along the ray
        // Height map rows run north (model +y), the scene's north is -z
        const dx = sun.x / horizontal
        const dy = - sun.z / horizontal

        const h = this.heights
        const size = this.resolution
        let maxHeight = - Infinity
        for(const value of h)
            maxHeight = Math.max(maxHeight, value * this.scale)

        const sample = (x, y) =>
        {
            const ix = Math.floor(x), iy = Math.floor(y)
            const fx = x - ix, fy = y - iy
            const i = iy * size + ix
            const top = h[i] + (h[i + 1] - h[i]) * fx
            const bottom = h[i + size] + (h[i + size + 1] - h[i + size]) * fx
            return (top + (bottom - top) * fy) * this.scale
        }

        const data = new Uint8Array(n * n)
        const softness = 6 // metres of clearance over which the shadow edge fades

        for(let y = 0; y < n; y++)
        {
            for(let x = 0; x < n; x++)
            {
                let px = x * step, py = y * step
                let ray = sample(Math.min(px, size - 1.001), Math.min(py, size - 1.001)) + 0.5
                let clearance = softness

                while(clearance > 0 && ray < maxHeight)
                {
                    px += dx
                    py += dy
                    ray += rise
                    if(px < 0 || py < 0 || px >= size - 1 || py >= size - 1)
                        break
                    clearance = Math.min(clearance, ray - sample(px, py))
                }

                data[y * n + x] = Math.max(0, clearance) / softness * 255
            }
        }

        this.horizonShadowTexture = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType)
        this.horizonShadowTexture.magFilter = THREE.LinearFilter
        this.horizonShadowTexture.minFilter = THREE.LinearFilter
        this.horizonShadowTexture.needsUpdate = true
    }

    // Material --------------------------------------------------------------------------------------------

    setMaterial()
    {
        const tracks = this.game.tracks

        const colorNode = Fn(() =>
        {
            // The baked albedo is a lunar photograph: keep its variation, set the overall level
            const photo = texture(this.colorTexture, uv()).r
            const grain = mx_noise_float(positionWorld.xz.mul(1.7)).mul(0.04).add(mx_noise_float(positionWorld.xz.mul(0.23)).mul(0.06))
            const albedo = photo.mul(0.55).add(0.1).add(grain).toVar()

            // Disturbed regolith in the wheel tracks is slightly darker
            const track = tracks.sampleNode(positionWorld.xz)
            albedo.mulAssign(track.mul(- 0.3).add(1))

            return vec3(albedo).mul(vec3(1, 0.975, 0.94))
        })()

        const normalNode = Fn(() =>
        {
            const normal = normalWorld.toVar()

            // Baked detail of the high-poly sculpt (tangent space: +x east, +y south in this scene)
            const baked = texture(this.normalTexture, uv()).xyz.mul(2).sub(1)
            normal.addAssign(vec3(baked.x, 0, baked.y).mul(1.1))

            // Fine regolith relief near the camera
            const epsilon = float(0.04)
            const relief = (p) => mx_noise_float(p.mul(2.6)).mul(0.016).add(mx_noise_float(p.mul(9)).mul(0.0035))
            const p = positionWorld.xz
            const r0 = relief(p)
            const rx = relief(p.add(vec2(epsilon, 0)))
            const rz = relief(p.add(vec2(0, epsilon)))
            normal.subAssign(vec3(rx.sub(r0), 0, rz.sub(r0)).div(epsilon))

            // Chevron tread of the wheel tracks
            const t0 = tracks.sampleNode(p)
            const tx = tracks.sampleNode(p.add(vec2(0.03, 0)))
            const tz = tracks.sampleNode(p.add(vec2(0, 0.03)))
            normal.addAssign(vec3(tx.sub(t0), 0, tz.sub(t0)).mul(2))

            return normal.normalize()
        })()

        const horizonUv = Fn(() =>
        {
            // Scene -> horizon shadow texture (rows run north)
            const extent = MODEL_EXTENT * 2 * this.scale
            return vec2(
                positionWorld.x.add(this.offset.x).div(extent).add(0.5),
                positionWorld.z.add(this.offset.z).negate().div(extent).add(0.5)
            )
        })
        const shadowNode = texture(this.horizonShadowTexture, horizonUv()).r

        this.material = new SurfaceMaterial({ colorNode, normalNode, shadowNode, lunarWeight: 0.65, ambient: 0.035 })
    }
}
