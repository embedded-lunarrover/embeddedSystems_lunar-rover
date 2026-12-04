// Black sky without atmosphere: the Sun and the Earth, nothing else. Stars are left out on purpose: next to
// the sunlit surface they are far too faint to show, as in every Apollo surface photograph.
//
// The Earth stands where it stands for Petavius (25° S, 60° E): about 27° above the horizon towards
// west-north-west (bearing 284°), and it is lit by the same Sun direction as the terrain, so its phase is
// consistent with the shadows. Both bodies follow the camera, so they behave as if infinitely far away.
// They are not part of the reveal disc of the spawn sequence: they fade in once the disc has covered the world.

import * as THREE from 'three/webgpu'
import { Fn, cameraPosition, color, float, mix, mx_fractal_noise_float, normalWorld, positionLocal, positionWorld, texture, uniform, uv, vec3, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Game } from './Game.js'

const DISTANCE = 1800

export class Sky
{
    constructor()
    {
        this.game = Game.getInstance()

        this.game.scene.background = new THREE.Color(0x000000)

        this.visibility = uniform(0)

        this.group = new THREE.Group()
        this.game.scene.add(this.group)

        this.setSun()
        this.setEarth()

        this.game.ticker.events.on('tick', () =>
        {
            this.group.position.copy(this.game.view.camera.position)
            this.sun.lookAt(this.game.view.camera.position)
        }, 8)
    }

    setSun()
    {
        // Angular diameter 0.53°, rendered far above the bloom threshold
        const radius = DISTANCE * Math.tan(THREE.MathUtils.degToRad(0.265))
        const material = new THREE.MeshBasicNodeMaterial({ depthWrite: false, fog: false })
        material.colorNode = color(0xfff6ea).mul(40).mul(this.visibility)

        this.sun = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), material)
        this.sun.position.copy(this.game.lighting.direction).multiplyScalar(DISTANCE)
        this.sun.renderOrder = - 1
        this.group.add(this.sun)
    }

    setEarth()
    {
        const bearing = THREE.MathUtils.degToRad(284)
        const elevation = THREE.MathUtils.degToRad(27)
        const direction = new THREE.Vector3(
            Math.sin(bearing) * Math.cos(elevation),
            Math.sin(elevation),
            - Math.cos(bearing) * Math.cos(elevation)
        )

        // Angular diameter 1.9°
        const radius = DISTANCE * Math.tan(THREE.MathUtils.degToRad(0.95))
        const material = new THREE.MeshBasicNodeMaterial({ depthWrite: false })

        material.outputNode = Fn(() =>
        {
            const normal = normalWorld.normalize()
            const light = normal.dot(this.game.lighting.directionUniform)
            const day = light.smoothstep(- 0.08, 0.2)

            const surface = texture(this.game.resources.earthTexture, uv()).rgb.toVar()

            // Clouds: the Blue Marble map is cloud-free. Stretched along the latitudes like weather systems
            const cloudNoise = mx_fractal_noise_float(positionLocal.mul(vec3(0.16, 0.42, 0.16)), 6, 2.2, 0.6)
            const clouds = cloudNoise.smoothstep(0.12, 0.45)
            surface.assign(mix(surface, vec3(0.92), clouds.mul(0.8)))

            // Thin atmosphere at the limb
            const view = cameraPosition.sub(positionWorld).normalize()
            const rim = float(1).sub(normal.dot(view).max(0)).pow(3)
            surface.addAssign(color(0x4f86ff).mul(rim).mul(0.9))

            return vec4(surface.mul(day).mul(0.95).mul(this.visibility), 1)
        })()

        this.earth = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), material)
        this.earth.position.copy(direction).multiplyScalar(DISTANCE)
        this.earth.quaternion.copy(this.facing(direction.clone().negate(), 20, 8)) // Africa and Europe towards the Moon
        this.earth.renderOrder = - 1
        this.group.add(this.earth)
    }

    show(duration = 1.5)
    {
        gsap.to(this.visibility, { value: 1, duration, ease: 'power1.inOut', overwrite: true })
    }

    // Rotation that turns longitude/latitude (degrees) of the Earth map towards the viewer, north up
    facing(towardsViewer, longitude, latitude)
    {
        // Point on a THREE.SphereGeometry for a longitude/latitude of an equirectangular map
        const phi = THREE.MathUtils.degToRad(longitude + 180)
        const theta = THREE.MathUtils.degToRad(90 - latitude)
        const local = new THREE.Vector3(- Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta))

        const basis = (forward, up) =>
        {
            const second = up.clone().sub(forward.clone().multiplyScalar(up.dot(forward))).normalize()
            return new THREE.Matrix4().makeBasis(forward, second, forward.clone().cross(second))
        }
        const from = basis(local, new THREE.Vector3(0, 1, 0))
        const to = basis(towardsViewer.normalize(), new THREE.Vector3(0, 1, 0))

        return new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()))
    }
}
