// Structure adapted from folio-2025 by Bruno Simon (MIT): one Game singleton that owns every module, modules
// subscribe to the ticker with an order, and the same start-up as the original: renderer, view and intro
// first, so the loading ring is drawn while the world loads, then the world, then the reveal.
// See THIRD_PARTY_NOTICES.md
//
// Tick order: 0 inputs · 1 player (the driver's inputs) · 3 physics, in fixed steps: before each step the actuator,
// then the vehicle; after it the vehicle's measures, then the mission (sensors, control cycle) · 5 rover pose and
// parts · 7 view · 8 sky, intro · 9 lighting · 10 reveal · 14 interface · 998 render

import * as THREE from 'three/webgpu'
import { Ticker } from './Ticker.js'
import { Viewport } from './Viewport.js'
import { Inputs } from './Inputs/Inputs.js'
import { Rendering } from './Rendering.js'
import { ResourcesLoader } from './ResourcesLoader.js'
import { Respawns } from './Respawns.js'
import { Reveal } from './Reveal.js'
import { Intro } from './Intro.js'
import { Grid } from './Grid.js'
import { Overlay } from './Overlay.js'
import { Physics } from './Physics/Physics.js'
import { PhysicsVehicle } from './Physics/PhysicsVehicle.js'
import { Terrain } from './Terrain.js'
import { Sky } from './Sky.js'
import { Lighting } from './Lighting.js'
import { Rocks } from './Rocks.js'
import { Tracks } from './Tracks.js'
import { Rover } from './Rover.js'
import { Lander } from './Lander.js'
import { Base } from './Base.js'
import { Player } from './Player.js'
import { Mission } from './Mission/Mission.js'
import { Actuator } from './Mission/Actuator.js'
import { View } from './View.js'
import { Interface } from './Interface.js'

export class Game
{
    static getInstance()
    {
        return Game.instance
    }

    constructor()
    {
        if(Game.instance)
            return Game.instance

        Game.instance = this

        this.init()
    }

    async init()
    {
        this.domElement = document.querySelector('.game')
        this.canvasElement = this.domElement.querySelector('.js-canvas')

        // First: what the loading screen needs
        this.scene = new THREE.Scene()
        this.ticker = new Ticker()
        this.viewport = new Viewport(this.domElement)
        this.inputs = new Inputs([], [ 'intro' ])
        this.respawns = new Respawns()
        this.rendering = new Rendering()
        await this.rendering.setRenderer()
        this.reveal = new Reveal()
        this.view = new View()
        this.intro = new Intro()
        this.grid = new Grid()
        this.overlay = new Overlay()
        this.rendering.setPostprocessing()
        this.rendering.start()

        // Load: models and textures (by bytes), the physics engine, and the link to the generated controllers
        const progress = { files: 0, rapier: 0, controllers: 0 }
        const updateProgress = () => this.intro.updateProgress(progress.files * 0.8 + progress.rapier * 0.1 + progress.controllers * 0.1)

        this.resourcesLoader = new ResourcesLoader()
        this.mission = new Mission()

        const [ resources, RAPIER ] = await Promise.all([
            this.resourcesLoader.load([
                [ 'terrainModel', 'terrain/petavius.glb', 'gltf' ],
                [ 'earthTexture', 'earth/blue-marble.webp', 'texture', (texture) => { texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4 } ],
                [ 'roverModel', 'rover/curiosity.glb', 'gltf' ],
                [ 'landerModel', 'lander/lk-lander.glb', 'gltf' ]
            ], (ratio) => { progress.files = ratio; updateProgress() }),
            import('@dimforge/rapier3d-compat').then(async ({ default: RAPIER }) =>
            {
                await RAPIER.init()
                progress.rapier = 1
                updateProgress()
                return RAPIER
            }),
            this.mission.connect().then(() => { progress.controllers = 1; updateProgress() })
        ])
        this.resources = resources

        // World
        this.lighting = new Lighting()
        this.tracks = new Tracks()
        this.terrain = new Terrain()
        this.sky = new Sky()
        this.rocks = new Rocks()
        this.lander = new Lander()
        this.base = new Base()
        this.rover = new Rover()

        // Physics, the drive and the mission's control cycle
        this.physics = new Physics(RAPIER)
        this.terrain.setPhysical()
        this.rocks.setPhysical()
        this.lander.setPhysical()
        this.physicalVehicle = new PhysicsVehicle()
        this.player = new Player()
        this.actuator = new Actuator()
        this.mission.setPhysics()

        // The rover waits at the base on its wheels, braked (STOP, the power-on command) until the mission starts
        const respawn = this.respawns.getDefault()
        respawn.position.y += 0.15
        this.physicalVehicle.moveTo(respawn.position, respawn.rotation)
        this.physicalVehicle.activate()
        this.physics.active = true

        this.interface = new Interface()
        this.interface.start()

        document.documentElement.classList.add('is-ready')

        this.ticker.wait(3, () =>
        {
            this.reveal.updateStep(0)
        })
    }

    // End of the spawn sequence: the driver's inputs come alive and the first mission starts
    start()
    {
        this.inputs.setFilters([ 'mission' ])
        this.view.focusPoint.isTracking = true
        this.view.focusPoint.magnet.active = true
        document.documentElement.classList.add('is-started')
        this.mission.start()
    }
}
