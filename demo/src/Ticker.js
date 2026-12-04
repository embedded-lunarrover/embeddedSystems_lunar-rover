// From folio-2025 by Bruno Simon (MIT): the renderer's animation loop drives the ticker, modules subscribe to
// 'tick' with an order, wait(frames, callback) defers work by a number of frames. See THIRD_PARTY_NOTICES.md
//
// Change: folio runs its whole world at twice real time (scale = 2) to make the car snappier. Here the scale
// is 1: under lunar gravity, real time is what makes jumps and bounces look lunar.

import { uniform } from 'three/tsl'
import { Events } from './Events.js'

export class Ticker
{
    constructor()
    {
        this.elapsed = 0
        this.delta = 1 / 60
        this.maxDelta = 1 / 30
        this.scale = 1
        this.deltaScaled = this.delta * this.scale
        this.elapsedScaled = 0
        this.deltaAverage = this.delta
        this.waits = []
        this.lastDeltas = []

        this.elapsedUniform = uniform(this.elapsed)

        this.events = new Events()
    }

    update(elapsed)
    {
        const elapsedSeconds = elapsed / 1000
        this.delta = Math.min(elapsedSeconds - this.elapsed, this.maxDelta)
        this.elapsed = elapsedSeconds
        this.deltaScaled = this.delta * this.scale
        this.elapsedScaled += this.deltaScaled

        this.lastDeltas.unshift(this.delta)
        if(this.lastDeltas.length > 30)
            this.lastDeltas.length = 30
        this.deltaAverage = this.lastDeltas.reduce((total, value) => total + value) / this.lastDeltas.length

        this.elapsedUniform.value = this.elapsed

        for(let i = 0; i < this.waits.length; i++)
        {
            const wait = this.waits[i]
            wait[0]--

            if(wait[0] === 0)
            {
                wait[1]()
                this.waits.splice(i, 1)
                i--
            }
        }

        this.events.trigger('tick')
    }

    wait(frames, callback)
    {
        this.waits.push([ frames, callback ])
    }
}
