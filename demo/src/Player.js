// Adapted from Player in folio-2025 by Bruno Simon (MIT): turns the driving actions into the driver's inputs
// (accelerating -1..1, steering -1..1 with + to the left, braking 0..1, boosting 0..1). See THIRD_PARTY_NOTICES.md
//
// These are only the driver's wishes. They reach the vehicle when the controllers' command is MANUAL; under RETURN
// and STOP the actuator ignores them (src/Mission/Actuator.js). No controller reads them (docs/interfaces.md).
//
// Changes:
// - Analog values: the left stick drives on its own, as in third-person driving games: forward accelerates,
//   back brakes then reverses, sideways steers, all in proportion and together on a diagonal. The triggers
//   still give 0..1 (RT/R2 accelerate, LT/L2 brake then reverse); the stronger of stick, triggers and keys
//   wins. The stick's dead zones are in Gamepad.js. Keyboard steering eases in and out instead of jumping.
// - No honk, no whispers, no achievements. No respawn and no automatic flip: both would move the rover without
//   driving it, which a mission does not allow (a new mission starts at the base, src/Mission/Mission.js).

import * as THREE from 'three/webgpu'
import { Game } from './Game.js'

export class Player
{
    constructor()
    {
        this.game = Game.getInstance()

        this.accelerating = 0
        this.steering = 0
        this.braking = 0
        this.boosting = 0

        this.setInputs()
        this.setLanding()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 1)
    }

    setInputs()
    {
        this.game.inputs.addActions([
            { name: 'forward', categories: [ 'mission' ], keys: [ 'Keyboard.ArrowUp', 'Keyboard.KeyW', 'Gamepad.r2' ] },
            { name: 'backward', categories: [ 'mission' ], keys: [ 'Keyboard.ArrowDown', 'Keyboard.KeyS', 'Gamepad.l2' ] },
            { name: 'left', categories: [ 'mission' ], keys: [ 'Keyboard.ArrowLeft', 'Keyboard.KeyA' ] },
            { name: 'right', categories: [ 'mission' ], keys: [ 'Keyboard.ArrowRight', 'Keyboard.KeyD' ] },
            { name: 'brake', categories: [ 'mission' ], keys: [ 'Keyboard.Space', 'Gamepad.cross' ] },
            { name: 'boost', categories: [ 'mission' ], keys: [ 'Keyboard.ShiftLeft', 'Keyboard.ShiftRight', 'Gamepad.square' ] }
        ])
    }

    // Hard landings shake the camera a little (folio's roll kick)
    setLanding()
    {
        this.game.physicalVehicle.events.on('land', (airTime) =>
        {
            this.game.view.roll.kick(Math.min(airTime, 2) * 0.25)
        })
    }

    update()
    {
        const actions = this.game.inputs.actions
        const delta = this.game.ticker.delta
        const value = (name) =>
        {
            const action = actions.get(name)
            return action.active ? (typeof action.value === 'number' ? action.value : 1) : 0
        }

        // Left stick: y is + when pulled back, x + to the right
        const stick = this.game.inputs.gamepad.joysticks.left
        const stickActive = this.game.inputs.filters.has('mission') && stick.active
        const stickDrive = stickActive ? - stick.safeY : 0
        const stickSteer = stickActive ? - stick.safeX : 0

        // Accelerating and braking: the stick and a trigger are analog, a key is 1; the stronger one wins
        const keyDrive = value('forward') - value('backward')
        this.accelerating = Math.abs(stickDrive) > Math.abs(keyDrive) ? stickDrive : keyDrive
        this.braking = value('brake')
        this.boosting = value('boost')

        // Driving with the stick brings the camera back onto the rover, as the driving keys do (View)
        if(stickDrive !== 0 || stickSteer !== 0)
            this.game.view.focusPoint.isTracking = true

        // Steering: the stick directly, the keys eased
        const target = value('left') - value('right')
        if(stickSteer !== 0)
        {
            this.steering = stickSteer
        }
        else
        {
            const rate = target === 0 ? 6 : 3.5
            this.steering += THREE.MathUtils.clamp(target - this.steering, - rate * delta, rate * delta)
        }
    }
}
