// From Respawns in folio-2025 by Bruno Simon (MIT), reduced to the one place this world has: the start point in
// the base zone beside the lander, facing north (heading pi: the model's +z towards -z). Every mission starts here.
// See THIRD_PARTY_NOTICES.md
//
// The spawn sequence needs the point before the terrain is loaded (the loading ring is drawn there); the
// terrain is levelled so that the base is at height 0, and once it exists the exact height is used.

import * as THREE from 'three/webgpu'
import { Game } from './Game.js'

export class Respawns
{
    constructor()
    {
        this.game = Game.getInstance()
        this.base = { name: 'base', position: new THREE.Vector3(0, 0, 0), rotation: Math.PI }
    }

    getDefault()
    {
        if(this.game.terrain)
            this.base.position.y = this.game.terrain.getHeight(this.base.position.x, this.base.position.z)

        return { name: this.base.name, position: this.base.position.clone(), rotation: this.base.rotation }
    }
}
