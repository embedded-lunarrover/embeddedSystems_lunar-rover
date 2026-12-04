// From World/Grid in folio-2025 by Bruno Simon (MIT): the grid floor seen outside the revealed disc during the
// spawn sequence, two line scales (1 m crosses, 10 m lines), discarded inside the disc. See
// THIRD_PARTY_NOTICES.md
//
// Changes: lunar colours (cold grey-blue on black instead of violet) and no lighting (folio shades it with
// its default material).

import * as THREE from 'three/webgpu'
import { Fn, positionWorld } from 'three/tsl'
import { Game } from './Game.js'
import MeshGridMaterial, { MeshGridMaterialLine } from './Materials/MeshGridMaterial.js'

export class Grid
{
    constructor()
    {
        this.game = Game.getInstance()

        const lines = [
            new MeshGridMaterialLine('#6f86ad', 10, 0.02, 0.2),
            new MeshGridMaterialLine('#3c4350', 100, 0.002, 1)
        ]

        const material = new MeshGridMaterial({
            color: 0x060708,
            scale: 0.001,
            antialiased: true,
            reference: 'uv',
            side: THREE.DoubleSide,
            lines
        })

        const gridOutput = material.outputNode
        material.outputNode = Fn(() =>
        {
            const distanceToCenter = positionWorld.xz.sub(this.game.reveal.position2Uniform).length()
            distanceToCenter.lessThan(this.game.reveal.distance).discard()

            return gridOutput
        })()

        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), material)
        this.mesh.rotation.x = - Math.PI * 0.5

        const defaultRespawn = this.game.respawns.getDefault()
        this.mesh.position.copy(defaultRespawn.position)
        this.mesh.position.y -= 0.05
    }

    show()
    {
        this.game.scene.add(this.mesh)
    }

    destroy()
    {
        this.mesh.material.dispose()
        this.mesh.geometry.dispose()
        this.mesh.removeFromParent()
    }
}
