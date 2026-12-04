// The base: the lander and the base zone around it (docs/use-case.md). The zone is a circle of BASE_ZONE_RADIUS
// metres around the lander's centre; the lander lies inside it, and so does the rover's start point (A6). The
// distance sensor measures to its edge (src/Mission/Sensors.js), the return rule drives towards its centre.
//
// A thin line on the ground marks the edge, so that "distance 0: stands in the base zone" can be seen.

import * as THREE from 'three/webgpu'
import { Game } from './Game.js'
import { LANDER_POSITION } from './Lander.js'
import { BASE_ZONE_RADIUS } from './Mission/Sensors.js'

const SEGMENTS = 256
const WIDTH = 0.12 // m

export class Base
{
    constructor()
    {
        this.game = Game.getInstance()

        this.center = { x: LANDER_POSITION.x, z: LANDER_POSITION.z }
        this.radius = BASE_ZONE_RADIUS

        this.setEdge()
    }

    // A ribbon lying on the terrain along the zone's edge
    setEdge()
    {
        const terrain = this.game.terrain
        const positions = new Float32Array((SEGMENTS + 1) * 2 * 3)
        const indices = []

        for(let i = 0; i <= SEGMENTS; i++)
        {
            const angle = i / SEGMENTS * Math.PI * 2
            for(const [ side, r ] of [ [ 0, this.radius - WIDTH / 2 ], [ 1, this.radius + WIDTH / 2 ] ])
            {
                const x = this.center.x + Math.cos(angle) * r
                const z = this.center.z + Math.sin(angle) * r
                positions.set([ x, terrain.getHeight(x, z) + 0.03, z ], (i * 2 + side) * 3)
            }
            if(i < SEGMENTS)
                indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
        }

        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
        geometry.setIndex(indices)

        const material = this.game.reveal.applyMask(new THREE.MeshBasicNodeMaterial({ color: 0x9cbcff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }))
        this.edge = new THREE.Mesh(geometry, material)
        this.edge.renderOrder = 1
        this.game.scene.add(this.edge)
    }
}
