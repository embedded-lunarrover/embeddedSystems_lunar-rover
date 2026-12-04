// Scattered rocks, partly buried in the regolith: many pebbles, few boulders, more of them on crater rims
// where impacts threw out fresh material. None on the strip north of the base or under the lander.
//
// Boulders (BOULDER and larger) are solid, so they only lie outside the exploration area: docs/assumptions.md
// requires an area without fixed obstacles, so that the return rule can drive straight back to the base (A5,
// A8). Inside it lie only pebbles, which the wheels roll over (they are not solid).

import * as THREE from 'three/webgpu'
import { color, mx_noise_float, positionWorld } from 'three/tsl'
import { Game } from './Game.js'
import { SurfaceMaterial } from './SurfaceMaterial.js'
import { fbm, random } from './utilities/noise.js'
import { LANDER_POSITION } from './Lander.js'
import { CLEAR_STRIP, DETAIL_CENTER } from './Terrain.js'
import { BASE_ZONE_RADIUS, DISTANCE_UNIT } from './Mission/Sensors.js'

const BOULDER = 0.3 // m
// Beyond distance 4 (AREA_LIMIT) with some room: the rover never gets there within a mission
const AREA_RADIUS = BASE_ZONE_RADIUS + 4 * DISTANCE_UNIT + 20

export class Rocks
{
    constructor()
    {
        this.game = Game.getInstance()

        const rng = random(11)
        const variants = 5
        const perVariant = 700

        const material = new SurfaceMaterial({
            colorNode: color(0xb4afa6).mul(mx_noise_float(positionWorld.mul(3.1)).mul(0.1).add(0.42)),
            lunarWeight: 0.35,
            ambient: 0.04
        })

        const placements = this.place(rng, variants * perVariant)
        this.solid = []
        const matrix = new THREE.Matrix4()
        const quaternion = new THREE.Quaternion()
        const euler = new THREE.Euler()
        const scale = new THREE.Vector3()
        const position = new THREE.Vector3()

        for(let v = 0; v < variants; v++)
        {
            const mesh = new THREE.InstancedMesh(this.createGeometry(rng), material, perVariant)
            mesh.castShadow = true
            mesh.receiveShadow = true

            for(let i = 0; i < perVariant; i++)
            {
                const p = placements[v * perVariant + i]
                euler.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6)
                quaternion.setFromEuler(euler)
                scale.set(p.size * (0.8 + rng() * 0.5), p.size * (0.5 + rng() * 0.4), p.size * (0.8 + rng() * 0.5))
                position.set(p.x, this.game.terrain.getHeight(p.x, p.z) - p.size * 0.25, p.z)
                matrix.compose(position, quaternion, scale)
                mesh.setMatrixAt(i, matrix)

                // Rocks the wheels cannot just roll over
                if(p.size >= BOULDER)
                    this.solid.push({ x: position.x, y: position.y, z: position.z, radius: Math.min(scale.x, scale.z) * 0.85, height: scale.y })
            }

            mesh.computeBoundingSphere()
            this.game.scene.add(mesh)
        }
    }

    // One fixed body, a squashed ball per boulder (the visible part of the stone above the ground)
    setPhysical()
    {
        this.physical = this.game.physics.getPhysical({
            type: 'fixed',
            friction: 0.7,
            restitution: 0.1,
            colliders: this.solid.map((rock) => ({ shape: 'ball', parameters: [ Math.min(rock.radius, rock.height * 1.2) ], position: { x: rock.x, y: rock.y, z: rock.z }, category: 'object' }))
        })
    }

    // An irregular, angular stone of radius ~1
    createGeometry(rng)
    {
        const geometry = new THREE.IcosahedronGeometry(1, 2)
        const position = geometry.attributes.position
        const seed = rng() * 100
        const vertex = new THREE.Vector3()

        for(let i = 0; i < position.count; i++)
        {
            vertex.fromBufferAttribute(position, i)
            const bump = 1 + fbm(vertex.x * 1.3 + seed, vertex.y * 1.3 + vertex.z * 0.7 - seed, 3) * 0.55
            vertex.multiplyScalar(bump)
            vertex.y = Math.max(vertex.y, - 0.35) // flat underside, sits in the ground
            position.setXYZ(i, vertex.x, vertex.y, vertex.z)
        }

        // The icosahedron is not indexed, so these normals are per face: faceted, like fractured basalt
        geometry.computeVertexNormals()
        return geometry
    }

    place(rng, count)
    {
        const terrain = this.game.terrain
        const placements = []

        while(placements.length < count)
        {
            let x, z

            // Half of them on the rims of the larger craters
            const crater = terrain.craters[Math.floor(rng() * terrain.craters.length)]
            if(rng() < 0.5 && crater.radius > 2)
            {
                const angle = rng() * Math.PI * 2
                const r = crater.radius * (0.9 + rng() * 0.8)
                x = crater.x + Math.cos(angle) * r
                z = crater.z + Math.sin(angle) * r
            }
            else
            {
                const angle = rng() * Math.PI * 2
                const distance = Math.sqrt(rng()) * 160
                x = Math.cos(angle) * distance
                z = DETAIL_CENTER.z + Math.sin(angle) * distance
            }

            const size = Math.min(0.04 / Math.pow(rng() + 0.003, 0.6), 1.2)

            // Keep the strip free, and the boulders away from the camera's usual path
            const along = - z
            const corridor = 3.2 + size + (size > 0.5 ? 6 : 0)
            if(Math.abs(x) < corridor && along > - 6 && along < CLEAR_STRIP + 6)
                continue

            // And the ground around the lander; no boulders in the exploration area
            const fromBase = Math.hypot(x - LANDER_POSITION.x, z - LANDER_POSITION.z)
            if(fromBase < 5 + size || (size >= BOULDER && fromBase < AREA_RADIUS))
                continue

            placements.push({ x, z, size })
        }

        return placements
    }
}
