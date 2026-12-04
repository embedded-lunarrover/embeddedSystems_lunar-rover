// Gamepad diagnostics: with #gamepad in the URL (also with #skip, e.g. #skip-gamepad), a panel shows every
// device the browser lists, the raw axes and buttons of the one in use, the layout chosen for it and the
// processed values the game reads (joysticks, triggers, buttons, and whether each was seen at rest). It reads
// Gamepad.js and the browser's Gamepad API and changes nothing.

const signed = (value) => (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(3)

export class GamepadDiagnostics
{
    static isRequested()
    {
        return /gamepad/i.test(location.hash)
    }

    constructor(inputs)
    {
        this.inputs = inputs
        this.gamepad = inputs.gamepad
        this.frame = 0

        this.element = document.createElement('pre')
        this.element.className = 'gamepad-diagnostics'
        this.element.setAttribute('aria-label', 'Gamepad diagnostics')
        document.body.append(this.element)
    }

    update()
    {
        // Ten times a second is enough to read, and keeps the DOM out of every frame
        if(this.frame++ % 6 !== 0)
            return

        const gamepad = this.gamepad
        const lines = [ 'GAMEPAD DIAGNOSTICS  (remove #gamepad from the URL to hide)', '' ]

        const devices = [ ...(navigator.getGamepads?.() ?? []) ].filter(Boolean)
        lines.push(`devices listed by the browser: ${devices.length}`)
        for(const device of devices)
            lines.push(`  [${device.index}] ${device.id}  mapping "${device.mapping}"  ${device.axes.length} axes  ${device.buttons.length} buttons`)
        if(devices.length === 0)
            lines.push('  none (press a button on the controller: browsers list a pad only after an input)')

        const raw = gamepad.raw
        if(gamepad.connected && raw)
        {
            lines.push('', `in use: [${raw.index}] ${raw.id}`, `layout: ${gamepad.mappingName}   type: ${gamepad.type}`, '')

            lines.push('raw axes')
            raw.axes.forEach((value, index) => lines.push(`  ${String(index).padStart(2)}  ${signed(value)}  ${'█'.repeat(Math.round(Math.abs(value) * 10)).padEnd(10, '·')}`))

            const pressed = raw.buttons.map((button, index) => [ index, button ]).filter(([ , button ]) => button.pressed || button.value > 0)
            lines.push('raw buttons', `  ${pressed.length ? pressed.map(([ index, button ]) => `${index}=${button.value.toFixed(2)}`).join('  ') : 'none pressed'}`)

            lines.push('', 'processed (what the game reads)')
            for(const name of [ 'left', 'right' ])
            {
                const joystick = gamepad.joysticks[name]
                const rest = gamepad.neutral.has(`joystick.${name}`) ? 'seen at rest' : 'NOT YET SEEN AT REST: ignored'
                lines.push(`  ${name.padEnd(5)} stick  x ${signed(joystick.x)}  y ${signed(joystick.y)}  safe ${signed(joystick.safeX)} ${signed(joystick.safeY)}  ${joystick.active ? 'ACTIVE' : 'idle  '}  ${rest}`)
            }
            for(const name of [ 'l2', 'r2' ])
            {
                const button = gamepad.buttons[name]
                const rest = gamepad.neutral.has(`button.${name}`) ? 'seen at rest' : 'NOT YET SEEN AT REST: ignored'
                lines.push(`  ${name} trigger  ${button.value.toFixed(3)}  ${rest}`)
            }
            const down = Object.values(gamepad.buttons).filter((button) => button.pressed).map((button) => button.name)
            lines.push(`  buttons down: ${down.length ? down.join(' ') : 'none'}`)
        }
        else
        {
            lines.push('', 'no controller in use')
        }

        const modes = [ null, 'mouse / keyboard', 'gamepad', 'touch' ]
        lines.push('', `input mode: ${modes[this.inputs.mode]}   filters: ${[ ...this.inputs.filters ].join(', ') || 'none'}`)

        this.element.textContent = lines.join('\n')
    }
}
