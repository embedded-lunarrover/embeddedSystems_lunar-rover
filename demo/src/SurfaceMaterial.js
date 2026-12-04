// Adapted from MeshDefaultMaterial in folio-2025 by Bruno Simon (MIT): a Lambert node material whose output
// is computed by hand, catching the shadow map value instead of letting three.js apply it. See
// THIRD_PARTY_NOTICES.md
//
// The stylised core shadow, light bounce, fog and water of the original are replaced by a lunar
// reflectance: a mix of Lambert and Lommel-Seeliger, which is why the full Moon looks flat rather than like
// a shaded ball, plus a small opposition surge when looking away from the Sun. The reveal of the spawn
// sequence applies as in the original (Reveal.applyMask, Reveal.ringOutput).

import * as THREE from 'three/webgpu'
import { Fn, cameraPosition, color, float, max, mix, normalWorld, positionWorld, vec4 } from 'three/tsl'
import { Game } from './Game.js'

export class SurfaceMaterial extends THREE.MeshLambertNodeMaterial
{
    constructor(parameters = {})
    {
        super()

        this.game = Game.getInstance()

        const albedoNode = parameters.colorNode ?? color(0x9a958e)
        const surfaceNormalNode = parameters.normalNode ?? normalWorld
        const extraShadowNode = parameters.shadowNode ?? float(1)
        const lunarWeight = parameters.lunarWeight ?? 0.6
        const ambient = parameters.ambient ?? 0.03

        this.side = parameters.side ?? THREE.FrontSide

        // Shadow catcher
        const catchedShadow = float(1).toVar()
        this.receivedShadowNode = Fn(([ shadow ]) =>
        {
            catchedShadow.mulAssign(shadow.r)
            return float(1)
        })

        this.outputNode = Fn(() =>
        {
            const albedo = albedoNode.toVar()
            const normal = surfaceNormalNode.normalize().toVar()
            const lightDirection = this.game.lighting.directionUniform
            const viewDirection = cameraPosition.sub(positionWorld).normalize()

            const shadow = catchedShadow.mul(extraShadowNode)
            const mu0 = max(normal.dot(lightDirection), 0)
            const mu = max(normal.dot(viewDirection), 0.05)

            // Lambert / Lommel-Seeliger mix
            const reflectance = mu0.mul(mix(float(1), float(2).div(mu0.add(mu)), lunarWeight))

            // Opposition surge: brighter where the viewer looks along the sunlight
            const phase = viewDirection.dot(lightDirection).max(0)
            const surge = phase.pow(24).mul(0.35).add(1)

            const direct = reflectance.mul(shadow).mul(surge).mul(this.game.lighting.intensityUniform)
            const fill = normal.y.mul(- 0.5).add(0.5).mul(ambient).add(ambient)

            return this.game.reveal.ringOutput(vec4(albedo.mul(direct.add(fill)), 1))
        })()

        this.game.reveal.applyMask(this)
    }
}
