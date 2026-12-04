// From folio-2025 by Bruno Simon (MIT): named actions bound to keys of several devices
// ('Keyboard.KeyW', 'Gamepad.r2', 'Pointer.any', 'Wheel.roll'), each with categories, and filters that decide
// which categories are live. The mode (mouse/keyboard or gamepad) follows the device used last.
// See THIRD_PARTY_NOTICES.md
//
// Changes: the touch joystick (Nipple), the on-screen buttons and the normalize-wheel dependency are left out;
// filters are a plain Set mirrored as classes on <html>. An action held by keys of two devices takes the
// strongest value, so a trigger released while W is held no longer leaves 'forward' active at 0. #gamepad in the
// URL shows the gamepad diagnostics panel.
//
// Filters used here: 'intro' before the start, 'mission' while driving, 'cinematic' while the overlay covers the
// screen (nothing but the view), 'calibration' while the calibration panel is open.

import { Events } from '../Events.js'
import { Game } from '../Game.js'
import { Gamepad } from './Gamepad.js'
import { GamepadDiagnostics } from './GamepadDiagnostics.js'
import { Pointer } from './Pointer.js'
import Keyboard from './Keyboard.js'

export class Inputs
{
    static MODE_MOUSEKEYBOARD = 1
    static MODE_GAMEPAD = 2
    static MODE_TOUCH = 3

    constructor(actions = [], filters = [])
    {
        this.game = Game.getInstance()
        this.events = new Events()

        this.actions = new Map()
        this.filters = new Set()
        this.mode = Inputs.MODE_MOUSEKEYBOARD

        this.setKeyboard()
        this.setGamepad()
        this.setPointer()

        if(GamepadDiagnostics.isRequested())
            this.gamepadDiagnostics = new GamepadDiagnostics(this)
        this.setWheel()

        this.addActions(actions)
        this.setFilters(filters)

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 0)

        document.documentElement.classList.add('is-mode-mouse-keyboard')
    }

    setFilters(filters)
    {
        for(const filter of this.filters)
            document.documentElement.classList.remove(`input-filter-${filter}`)

        // Release what the old filters allowed, so nothing stays held across a mode change
        for(const action of this.actions.values())
        {
            if(action.active && !filters.some((filter) => action.categories.includes(filter)) && action.categories.length)
            {
                action.activeKeys.clear()
                action.keyValues.clear()
                action.active = false
                action.value = 0
                action.trigger = 'end'
                this.events.trigger('actionEnd', [ action ])
                this.events.trigger(action.name, [ action ])
            }
        }

        this.filters = new Set(filters)

        for(const filter of this.filters)
            document.documentElement.classList.add(`input-filter-${filter}`)
    }

    setKeyboard()
    {
        this.keyboard = new Keyboard()

        this.keyboard.events.on('down', (key, code) =>
        {
            this.updateMode(Inputs.MODE_MOUSEKEYBOARD)
            this.start(`Keyboard.${key}`)
            this.start(`Keyboard.${code}`)
        })

        this.keyboard.events.on('up', (key, code) =>
        {
            this.updateMode(Inputs.MODE_MOUSEKEYBOARD)
            this.end(`Keyboard.${key}`)
            this.end(`Keyboard.${code}`)
        })
    }

    setGamepad()
    {
        this.gamepad = new Gamepad()

        this.gamepad.events.on('down', (key) =>
        {
            this.updateMode(Inputs.MODE_GAMEPAD)
            this.start(`Gamepad.${key.name}`, key.value)
        })

        this.gamepad.events.on('up', (key) =>
        {
            this.updateMode(Inputs.MODE_GAMEPAD)
            this.end(`Gamepad.${key.name}`)
        })

        this.gamepad.events.on('typeChange', () =>
        {
            this.updateMode(Inputs.MODE_GAMEPAD)
        })

        this.gamepad.events.on('change', (key) =>
        {
            this.updateMode(Inputs.MODE_GAMEPAD)
            this.change(`Gamepad.${key.name}`, key.value)
        })

        this.gamepad.events.on('disconnected', () =>
        {
            this.updateMode(Inputs.MODE_MOUSEKEYBOARD)
        })
    }

    setPointer()
    {
        this.pointer = new Pointer(this.game.canvasElement)

        this.pointer.events.on('down', () =>
        {
            this.updateMode(this.pointer.mode === Pointer.MODE_MOUSE ? Inputs.MODE_MOUSEKEYBOARD : Inputs.MODE_TOUCH)
            this.start('Pointer.any', { x: this.pointer.current.x, y: this.pointer.current.y })
        })

        this.pointer.events.on('up', () =>
        {
            this.end('Pointer.any', { x: this.pointer.current.x, y: this.pointer.current.y })
        })

        this.pointer.events.on('move', () =>
        {
            this.change('Pointer.any', { x: this.pointer.current.x, y: this.pointer.current.y })
        })
    }

    setWheel()
    {
        // Normalised to about 1 per notch of a mouse wheel; trackpads give smaller, continuous values
        this.game.canvasElement.addEventListener('wheel', (event) =>
        {
            const pixels = event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY
            this.updateMode(Inputs.MODE_MOUSEKEYBOARD)
            this.start('Wheel.roll', Math.max(- 3, Math.min(pixels / 100, 3)), false)
        }, { passive: true })
    }

    addActions(actions)
    {
        for(const action of actions)
        {
            const formatedAction = { categories: [], ...action }
            formatedAction.active = false
            formatedAction.value = 0
            formatedAction.trigger = null
            formatedAction.activeKeys = new Set()
            formatedAction.keyValues = new Map() // value of each held key, so that keys of two devices combine

            this.actions.set(action.name, formatedAction)
        }
    }

    checkCategory(action)
    {
        // No filter or no category on the action => allow
        if(this.filters.size === 0 || action.categories.length === 0)
            return true

        // Has a matching category and filter => allow
        for(const category of action.categories)
        {
            if(this.filters.has(category))
                return true
        }

        return false
    }

    start(key, value = 1, isToggle = true)
    {
        const filteredActions = [ ...this.actions.values() ].filter((_action) => _action.keys.indexOf(key) !== - 1)

        for(const action of filteredActions)
        {
            if(action && this.checkCategory(action))
            {
                action.activeKeys.add(key)
                action.keyValues.set(key, value)
                action.value = this.combinedValue(action, value)
                action.trigger = 'start'

                // Can be active or inactive => trigger event only on change
                if(isToggle)
                {
                    if(!action.active)
                    {
                        action.active = true

                        this.events.trigger('actionStart', [ action ])
                        this.events.trigger(action.name, [ action ])
                    }
                }

                // Trigger event whenever action starts (no "end")
                else
                {
                    this.events.trigger('actionStart', [ action ])
                    this.events.trigger(action.name, [ action ])
                }
            }
        }
    }

    end(key, value = 0)
    {
        const filteredActions = [ ...this.actions.values() ].filter((_action) => _action.keys.indexOf(key) !== - 1)

        for(const action of filteredActions)
        {
            if(action && action.active)
            {
                action.activeKeys.delete(key)
                action.keyValues.delete(key)

                // Still held by another key: its value
                if(action.activeKeys.size !== 0)
                    action.value = this.combinedValue(action, action.value)

                if(action.activeKeys.size === 0)
                {
                    action.active = false
                    action.value = value
                    action.trigger = 'end'

                    this.events.trigger('actionEnd', [ action ])
                    this.events.trigger(action.name, [ action ])
                }
            }
        }
    }

    change(key, value = 1)
    {
        const filteredActions = [ ...this.actions.values() ].filter((_action) => _action.keys.indexOf(key) !== - 1)

        for(const action of filteredActions)
        {
            // Held by other keys only (W held while a resting trigger reports 0): their value stands
            if(action && action.active && !action.activeKeys.has(key))
                continue

            if(action && this.checkCategory(action))
            {
                if(action.active)
                {
                    action.keyValues.set(key, value)
                    value = this.combinedValue(action, value)
                }

                // Test if value has changed
                // - number => Direct comparaison
                // - object => Every property comparaison
                let hasChanged = false

                if(typeof value === 'number')
                {
                    if(action.value !== value)
                        hasChanged = true
                }
                else if(typeof value === 'object')
                {
                    for(const valueKey of Object.keys(value))
                    {
                        if(action.value[valueKey] !== value[valueKey])
                            hasChanged = true
                    }
                }

                if(hasChanged)
                {
                    action.value = value
                    action.trigger = 'change'

                    this.events.trigger('actionChange', [ action ])
                    this.events.trigger(action.name, [ action ])
                }
            }
        }
    }

    // Value of an action from its held keys: the one key's value, or with several (W and a trigger) the
    // strongest number
    combinedValue(action, fallback)
    {
        let combined = fallback
        let first = true
        for(const keyValue of action.keyValues.values())
        {
            if(typeof keyValue !== 'number')
                return keyValue
            if(first || Math.abs(keyValue) > Math.abs(combined))
                combined = keyValue
            first = false
        }
        return combined
    }

    updateMode(mode)
    {
        if(mode === this.mode)
            return

        const oldMode = this.mode
        this.mode = mode

        const modeClasses = [
            null,
            'mouse-keyboard',
            'gamepad',
            'touch'
        ]

        document.documentElement.classList.remove(`is-mode-${modeClasses[oldMode]}`)
        document.documentElement.classList.add(`is-mode-${modeClasses[this.mode]}`)

        this.events.trigger('modeChange', [ this.mode ])
    }

    update()
    {
        this.pointer.update()
        this.gamepad.update()
        this.gamepadDiagnostics?.update()

        // A stick in use makes the gamepad the current device (a controller without buttons, such as an RC
        // transmitter, would otherwise never switch the hints)
        if(this.gamepad.joysticks.left.active || this.gamepad.joysticks.right.active)
            this.updateMode(Inputs.MODE_GAMEPAD)
    }
}
