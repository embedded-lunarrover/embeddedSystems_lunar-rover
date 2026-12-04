// The drive: carries out the actuator command of the generated controllers (docs/interfaces.md, A4, A5) with the
// vehicle physics, on every physics step. It decides nothing about the mission; it only does what the command says.
//
//   MANUAL  the driver's inputs, unchanged (src/Player.js)
//   RETURN  the return rule (ReturnRule.js): brake, turn in place, drive back; the driver's inputs have no effect
//   STOP    engine off, full brake, wheels straight (A4); the rover stands after its overrun
//
// The command holds until the next control cycle; the physics waits at every cycle boundary until the controllers
// have answered (src/Physics/Physics.js), so no command is ever applied beyond its second. With an empty battery
// the engine gives no force under any command (A1).
//
// The drive's phase (manual, braking, standing, turning, homing, arriving) is logged with every cycle, and the
// moments that matter for the assumptions (aligned towards the base, inside the zone, standstill) are noted with the
// distance travelled at that step (Mission.note), so adapter/check_runs.py can measure the overrun (A3) and the way
// back (A5) exactly.

import { Game } from '../Game.js'
import { returnRule } from './ReturnRule.js'
import { STANDING_SPEED } from './Sensors.js'

export class Actuator
{
    constructor()
    {
        this.game = Game.getInstance()

        this.command = 'STOP' // power-on value of actuator_command
        this.phase = 'standing'
        this.accelerating = 0
        this.steering = 0
        this.braking = 1
        this.boosting = 0
        this.pivoting = 0 // turning in place, + to the left (return rule only)

        // Before the vehicle applies the values (order 0 < the vehicle's 1)
        this.game.physics.events.on('beforeStep', () =>
        {
            this.update()
        }, 0)
    }

    setCommand(command)
    {
        if(command === this.command)
            return

        this.command = command
        if(command === 'RETURN')
            this.phase = 'turning'
        else if(command === 'STOP')
            this.phase = 'braking'
        else
            this.phase = 'manual'
    }

    update()
    {
        const vehicle = this.game.physicalVehicle
        const mission = this.game.mission
        const previous = this.phase
        let values = null

        if(this.command === 'MANUAL')
        {
            const player = this.game.player
            values = { accelerating: player.accelerating, steering: player.steering, braking: player.braking, boosting: player.boosting, pivoting: 0, phase: 'manual' }
        }
        else if(this.command === 'RETURN')
        {
            values = returnRule({
                x: vehicle.position.x,
                z: vehicle.position.z,
                forwardX: vehicle.forward.x,
                forwardZ: vehicle.forward.z,
                velocityX: vehicle.velocity.x,
                velocityZ: vehicle.velocity.z,
                forwardSpeed: vehicle.forwardSpeed,
                speed: vehicle.xzSpeed,
                phase: this.phase,
                pivoting: this.pivoting
            }, this.game.base.center, mission.outside, STANDING_SPEED)
        }
        else
        {
            values = { accelerating: 0, steering: 0, braking: 1, boosting: 0, pivoting: 0, phase: vehicle.xzSpeed < STANDING_SPEED ? 'standing' : 'braking' }
            if(previous === 'standing' && values.phase === 'braking')
                values.phase = 'standing' // a stop once reached stays reached: rocking is not driving off
        }

        // A1: with an empty battery the rover does not drive
        if(mission.batteryExact <= 0)
        {
            values.accelerating = 0
            values.boosting = 0
            values.pivoting = 0
        }

        this.accelerating = values.accelerating
        this.steering = values.steering
        this.braking = values.braking
        this.boosting = values.boosting
        this.pivoting = values.pivoting
        this.phase = values.phase

        if(this.phase !== previous)
        {
            if(this.phase === 'homing')
                mission.note('aligned')
            else if(previous === 'homing' && this.phase === 'turning')
                mission.note('realign')
            else if(this.phase === 'arriving' || (this.phase === 'standing' && previous === 'turning'))
                mission.note('zone')

            if(this.phase === 'standing')
                mission.note('standstill')
        }
    }
}
