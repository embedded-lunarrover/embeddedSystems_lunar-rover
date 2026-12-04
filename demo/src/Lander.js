// The mission base: "Lunar Ship LK LANDER" by leopro (CC BY 4.0), the Soviet LK lunar lander. It stands in the
// middle of the base zone (src/Base.js), where every mission starts and ends; the rover starts beside it.
//
// Scale: the real LK is about 5.2 m tall with its legs spread over about 4.5 m; the model is two units tall.
// Placement: south-west of the base, so that the rover starts in front of it, its long shadow (the Sun is
// 12° above the east-north-east horizon) falls away from the start, and the default camera, which looks
// north-west, sees both.
//
// It is a fixed body whose collider is the model's own triangle mesh, so the rover can drive
// around and between its legs and bumps into them where they are.

import * as THREE from 'three/webgpu'
import { Game } from './Game.js'

const HEIGHT = 5.2
export const LANDER_POSITION = { x: - 7.2, z: 3.6 }
const HEADING = THREE.MathUtils.degToRad(28)

export class Lander
{
    constructor()
    {
        this.game = Game.getInstance()

        this.group = new THREE.Group()
        this.model = this.game.resources.landerModel.scene

        // Normalise: two units tall -> HEIGHT metres, origin at the lowest point (the footpads)
        const bounds = new THREE.Box3().setFromObject(this.model)
        const scale = HEIGHT / (bounds.max.y - bounds.min.y)
        this.model.scale.setScalar(scale)
        this.model.position.y = - bounds.min.y * scale
        this.group.add(this.model)

        // Stand on the ground: the footpads sink a few centimetres into the regolith
        this.group.position.set(LANDER_POSITION.x, 0, LANDER_POSITION.z)
        this.group.rotation.y = HEADING
        this.group.updateMatrixWorld(true)
        this.group.position.y = this.footprintHeight() - 0.06

        this.model.traverse((child) =>
        {
            if(!child.isMesh)
                return

            child.castShadow = true
            child.receiveShadow = true
            child.material = this.game.reveal.nodeMaterial(child.material)
        })

        this.game.scene.add(this.group)
        this.group.updateMatrixWorld(true)

        this.position = this.group.position.clone()
        this.radius = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) * scale / 2
    }

    // Lowest terrain under the outer ring of the footprint, so no footpad floats
    footprintHeight()
    {
        const bounds = new THREE.Box3().setFromObject(this.model)
        const center = bounds.getCenter(new THREE.Vector3())
        const radius = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) / 2
        let lowest = Infinity
        for(let i = 0; i < 16; i++)
        {
            const angle = (i / 16) * Math.PI * 2
            lowest = Math.min(lowest, this.game.terrain.getHeight(center.x + Math.cos(angle) * radius * 0.85, center.z + Math.sin(angle) * radius * 0.85))
        }
        return lowest
    }

    // Fixed trimesh collider in world space
    setPhysical()
    {
        const vertices = []
        const indices = []
        const vertex = new THREE.Vector3()

        this.group.updateMatrixWorld(true)
        this.model.traverse((child) =>
        {
            if(!child.isMesh)
                return

            const position = child.geometry.attributes.position
            const offset = vertices.length / 3
            for(let i = 0; i < position.count; i++)
            {
                vertex.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld)
                vertices.push(vertex.x, vertex.y, vertex.z)
            }

            const index = child.geometry.index
            if(index)
            {
                for(let i = 0; i < index.count; i++)
                    indices.push(index.getX(i) + offset)
            }
            else
            {
                for(let i = 0; i < position.count; i++)
                    indices.push(i + offset)
            }
        })

        this.physical = this.game.physics.getPhysical({
            type: 'fixed',
            friction: 0.4,
            restitution: 0.1,
            colliders: [ { shape: 'trimesh', parameters: [ new Float32Array(vertices), new Uint32Array(indices) ], category: 'object' } ]
        })
    }
}
