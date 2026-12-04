// From folio-2025 by Bruno Simon (MIT): polls navigator.getGamepads() every frame, maps Xbox, PlayStation and
// generic controllers (standard mapping, plus Firefox's PS5 layouts) to named buttons and joysticks, with dead
// zones. Polling makes connecting and disconnecting work at any time without a reload. See THIRD_PARTY_NOTICES.md
//
// Changes:
// - Layout choice: folio picks its Firefox PS5 layouts for any non-standard device with 10 or 7 axes. Other
//   devices with 10 axes, such as an RC transmitter in joystick mode (ExpressLRS), were read as a DualSense:
//   the throttle, which rests at -1, became the right stick (the camera turned without end) and two centred
//   channels became L2 and R2 (half throttle and half reverse at once). The PS5 layouts now need a Sony id;
//   other non-standard devices get the 'generic' layout, which keeps only what HID makes certain (buttons, and
//   X / Y as the left stick) and guesses neither a right stick nor triggers.
// - Neutral check: after a connect or a change of device, a joystick or an analog trigger (on a device of unknown
//   layout: any button) counts only once it has been seen at rest. A stick held while connecting, a trigger axis
//   that reads 0 (= half pressed) until it is first touched, an axis that is not a centred stick and a switch
//   left on give no input.
// - Device: a standard-mapped pad is preferred to other devices (folio takes the last one); missing axes read 0
//   instead of NaN; analog triggers (l2, r2) are remapped past their dead zone to 0..1.
// - Disconnect or change of device releases every held button and joystick (the original kept the last state,
//   so a pad unplugged with a trigger held kept accelerating).
// - Calibration (GamepadCalibration.js): a controller calibrated on this computer gets both sticks from its
//   calibration, whatever its layout; its buttons come from the layout. While a calibration runs, the
//   controller is suspended: it reads, but gives no input.
// - The raw state, the layout and the processed values are kept for the diagnostics panel (#gamepad).

import { Events } from '../Events.js'
import { remapClamp } from '../utilities/maths.js'
import { loadCalibration, saveCalibration, forgetCalibration, readCalibrated } from './GamepadCalibration.js'

const RELEASED_JOYSTICK = { x: 0, y: 0, safeX: 0, safeY: 0, angle: 0, radius: 0, safeRadius: 0, active: false }

export class Gamepad
{
    constructor()
    {
        this.events = new Events()
        this.connected = false
        this.id = null
        this.index = null
        this.mappingName = null
        this.raw = null           // last navigator.getGamepads() entry used, for the diagnostics
        this.neutral = new Set()  // joysticks and triggers seen at rest since the device was connected
        this.calibrations = new Map()
        this.calibrated = false
        this.suspended = false    // true while a calibration runs

        this.setMappings()
        this.setType()
        this.setButtons()
        this.setJoysticks()
    }

    /**
     * Actions:
     * - buttonRaw: Take the value directly from the buttons at specified index
     * - axesToCircle: Convert two axes at specified indexes to circle coordinates
     * - axisToArrow: Convert axes at specified index according to specified angles
     * - axisToTrigger: Convert axis at specified index to button with value from 0 to 1
     */
    setMappings()
    {
        this.mappings = {}
        
        this.mappings.list = {}
        this.mappings.list.standard = [
            { name: 'cross',    type: 'button', action: 'buttonRaw', index: 0 },
            { name: 'circle',   type: 'button', action: 'buttonRaw', index: 1 },
            { name: 'square',   type: 'button', action: 'buttonRaw', index: 2 },
            { name: 'triangle', type: 'button', action: 'buttonRaw', index: 3 },
            { name: 'l1',       type: 'button', action: 'buttonRaw', index: 4 },
            { name: 'r1',       type: 'button', action: 'buttonRaw', index: 5 },
            { name: 'l2',       type: 'button', action: 'buttonRaw', index: 6 },
            { name: 'r2',       type: 'button', action: 'buttonRaw', index: 7 },
            { name: 'select',   type: 'button', action: 'buttonRaw', index: 8 },
            { name: 'start',    type: 'button', action: 'buttonRaw', index: 9 },
            { name: 'l3',       type: 'button', action: 'buttonRaw', index: 10 },
            { name: 'r3',       type: 'button', action: 'buttonRaw', index: 11 },
            { name: 'up',       type: 'button', action: 'buttonRaw', index: 12 },
            { name: 'down',     type: 'button', action: 'buttonRaw', index: 13 },
            { name: 'left',     type: 'button', action: 'buttonRaw', index: 14 },
            { name: 'right',    type: 'button', action: 'buttonRaw', index: 15 },

            { name: 'left',  type: 'joystick', action: 'axesToCircle', indexes: [ 0, 1 ] },
            { name: 'right', type: 'joystick', action: 'axesToCircle', indexes: [ 2, 3 ] },
        ]
        // Non-standard device of unknown layout: buttons by index as in folio's fallback, HID X / Y (axes 0 and
        // 1, the primary stick of a joystick) as the left stick. No right stick and no triggers: their axes mean
        // something different on every device
        this.mappings.list.generic = [
            ...this.mappings.list.standard.filter((map) => map.type === 'button' && map.name !== 'l2' && map.name !== 'r2'),
            { name: 'left', type: 'joystick', action: 'axesToCircle', indexes: [ 0, 1 ] },
        ]
        this.mappings.list.windowsFirefoxPS5 = [
            { name: 'cross',    type: 'button', action: 'buttonRaw', index: 1 },
            { name: 'circle',   type: 'button', action: 'buttonRaw', index: 2 },
            { name: 'square',   type: 'button', action: 'buttonRaw', index: 0 },
            { name: 'triangle', type: 'button', action: 'buttonRaw', index: 3 },
            { name: 'l1',       type: 'button', action: 'buttonRaw', index: 4 },
            { name: 'r1',       type: 'button', action: 'buttonRaw', index: 5 },
            { name: 'l2',       type: 'button', action: 'axisToTrigger', index: 3 },
            { name: 'r2',       type: 'button', action: 'axisToTrigger', index: 4 },
            { name: 'select',   type: 'button', action: 'buttonRaw', index: 8 },
            { name: 'start',    type: 'button', action: 'buttonRaw', index: 9 },
            { name: 'l3',       type: 'button', action: 'buttonRaw', index: 10 },
            { name: 'r3',       type: 'button', action: 'buttonRaw', index: 11 },
            { name: 'up',       type: 'button', action: 'axisToArrow', index: 9, angles: [ -1, -0.7142857142857143, 1 ] },
            { name: 'down',     type: 'button', action: 'axisToArrow', index: 9, angles: [ -0.1428571428571429, 0.1428571428571428, 0.4285714285714286  ] },
            { name: 'left',     type: 'button', action: 'axisToArrow', index: 9, angles: [ 0.4285714285714286, 0.7142857142857142, 1 ] },
            { name: 'right',    type: 'button', action: 'axisToArrow', index: 9, angles: [ -0.7142857142857143, -0.4285714285714286, -0.1428571428571429 ] },

            { name: 'left',  type: 'joystick', action: 'axesToCircle', indexes: [ 0, 1 ] },
            { name: 'right', type: 'joystick', action: 'axesToCircle', indexes: [ 2, 5 ] },
        ]
        this.mappings.list.macOSFirefoxPS5 = [
            { name: 'cross',    type: 'button', action: 'buttonRaw', index: 1 },
            { name: 'circle',   type: 'button', action: 'buttonRaw', index: 2 },
            { name: 'square',   type: 'button', action: 'buttonRaw', index: 0 },
            { name: 'triangle', type: 'button', action: 'buttonRaw', index: 3 },
            { name: 'l1',       type: 'button', action: 'buttonRaw', index: 4 },
            { name: 'r1',       type: 'button', action: 'buttonRaw', index: 5 },
            { name: 'l2',       type: 'button', action: 'axisToTrigger', index: 4 },
            { name: 'r2',       type: 'button', action: 'axisToTrigger', index: 5 },
            { name: 'select',   type: 'button', action: 'buttonRaw', index: 8 },
            { name: 'start',    type: 'button', action: 'buttonRaw', index: 9 },
            { name: 'l3',       type: 'button', action: 'buttonRaw', index: 10 },
            { name: 'r3',       type: 'button', action: 'buttonRaw', index: 11 },
            { name: 'up',       type: 'button', action: 'axisToArrow', index: 6, angles: [ -1, -0.7142857142857143, 1 ] },
            { name: 'down',     type: 'button', action: 'axisToArrow', index: 6, angles: [ -0.1428571428571429, 0.1428571428571428, 0.4285714285714286  ] },
            { name: 'left',     type: 'button', action: 'axisToArrow', index: 6, angles: [ 0.4285714285714286, 0.7142857142857142, 1 ] },
            { name: 'right',    type: 'button', action: 'axisToArrow', index: 6, angles: [ -0.7142857142857143, -0.4285714285714286, -0.1428571428571429 ] },

            { name: 'left',  type: 'joystick', action: 'axesToCircle', indexes: [ 0, 1 ] },
            { name: 'right', type: 'joystick', action: 'axesToCircle', indexes: [ 2, 3 ] },
        ]

        const joystickDeadZone = 0.2
        const buttonPressedZone = 0.2
        const triggerDeadZone = 0.06
        this.mappings.joystickDeadZone = joystickDeadZone

        this.mappings.getNameForGamepad = (gamepad) =>
        {
            if(gamepad.mapping === 'standard')
                return 'standard'

            // Firefox names a device "054c-0ce6-DualSense Wireless Controller" (vendor-product-name)
            const isSony = /(^|\W)054c(\W|$)|dualsense/i.test(gamepad.id)

            if(isSony && gamepad.axes.length === 10)
                return 'windowsFirefoxPS5'
            else if(isSony && gamepad.axes.length === 7)
                return 'macOSFirefoxPS5'

            return 'generic'
        }

        // Joystick from two axis values, with folio's dead zones
        this.mappings.joystick = (name, x, y, deadZone = joystickDeadZone) =>
        {
            const radius = Math.hypot(y, x)
            return {
                name,
                x,
                y,
                safeX: remapClamp(Math.abs(x), deadZone, 1, 0, 1) * Math.sign(x),
                safeY: remapClamp(Math.abs(y), deadZone, 1, 0, 1) * Math.sign(y),
                angle: Math.atan2(y, x),
                radius,
                safeRadius: remapClamp(radius, deadZone, 1, 0, 1),
                active: radius > deadZone,
                deadZone
            }
        }

        // Axis value, 0 when the device has no such axis or reports something that is not a number
        const axis = (gamepad, index) =>
        {
            const value = gamepad.axes[index]
            return Number.isFinite(value) ? value : 0
        }

        this.mappings.parseGamepad = (gamepad) =>
        {
            // Find mapping
            const mappingName = this.mappings.getNameForGamepad(gamepad)
            const mapping = this.mappings.list[mappingName]

            // Data
            const data = {}
            data.buttons = {}
            data.joysticks = {}

            for(const map of mapping)
            {
                // Buttons
                if(map.type === 'button')
                {
                    const button = { name: map.name, value: 0 }
                    data.buttons[map.name] = button

                    if(map.action === 'buttonRaw')
                    {
                        const mapButton = gamepad.buttons[map.index]

                        if(mapButton && Number.isFinite(mapButton.value))
                            button.value = mapButton.value
                    }

                    else if(map.action === 'axisToTrigger')
                    {
                        const mapAxes = axis(gamepad, map.index)

                        if(mapAxes)
                            button.value = mapAxes * 0.5 + 0.5
                    }

                    else if(map.action === 'axisToArrow')
                    {
                        const mapAxes = axis(gamepad, map.index)

                        if(mapAxes)
                        {
                            const arrowAngle = mapAxes
                            let isInAngles = false

                            for(const angle of map.angles)
                            {
                                if(Math.abs(angle - arrowAngle) < 0.1)
                                    isInAngles = true
                            }
                            
                            if(isInAngles)
                                button.value = 1
                        }
                    }

                    // Analog triggers (l2, r2) start at 0 past the dead zone
                    if(map.name === 'l2' || map.name === 'r2')
                        button.value = remapClamp(button.value, triggerDeadZone, 1, 0, 1)

                    button.pressed = button.value > (map.name === 'l2' || map.name === 'r2' ? 0 : buttonPressedZone)
                }

                // Joysticks
                if(map.type === 'joystick' && map.action === 'axesToCircle')
                    data.joysticks[map.name] = this.mappings.joystick(map.name, axis(gamepad, map.indexes[0]), axis(gamepad, map.indexes[1]))
            }

            // Calibrated on this computer: both sticks from the calibration, every other axis ignored
            const calibration = this.getCalibration(gamepad.id)
            if(calibration)
            {
                const sticks = readCalibrated(calibration, gamepad.axes)
                data.joysticks.left = this.mappings.joystick('left', sticks.left.x, sticks.left.y, calibration.deadZone)
                data.joysticks.right = this.mappings.joystick('right', sticks.right.x, sticks.right.y, calibration.deadZone)
            }
            data.calibrated = calibration !== null

            data.mappingName = mappingName

            return data
        }
    }

    setType()
    {
        this.type = 'default'
        document.documentElement.classList.add(`is-gamepad-${this.type}`)
    }

    setButtons()
    {
        this.buttons = {}

        for(const map of this.mappings.list.standard)
        {
            if(map.type === 'button')
                this.buttons[ map.name ] = { name: map.name, value: 0, pressed: false }
        }
    }

    setJoysticks()
    {
        this.joysticks = {}

        for(const map of this.mappings.list.standard)
        {
            if(map.type === 'joystick')
            {
                this.joysticks[ map.name ] = { name: map.name, ...RELEASED_JOYSTICK }
            }
        }
    }

    getCalibration(id)
    {
        if(!this.calibrations.has(id))
            this.calibrations.set(id, loadCalibration(id))
        return this.calibrations.get(id)
    }

    // Save (or with null, forget) the calibration of a controller; its sticks must be seen at rest again
    setCalibration(id, calibration)
    {
        if(calibration)
            saveCalibration(calibration)
        else
            forgetCalibration(id)

        this.calibrations.set(id, calibration ?? null)
        this.neutral.clear()
        this.events.trigger('calibrationChange', [ id, calibration ?? null ])
    }

    // Release every button and joystick of the device in use (disconnect, or another device takes over)
    release()
    {
        for(const buttonName in this.buttons)
        {
            const button = this.buttons[buttonName]
            const pressed = button.pressed
            button.value = 0
            button.pressed = false
            if(pressed)
                this.events.trigger('up', [ button ])
        }

        for(const joystickName in this.joysticks)
            Object.assign(this.joysticks[joystickName], RELEASED_JOYSTICK)

        this.neutral.clear()
    }

    update()
    {
        // A standard-mapped pad first, else the last device (folio takes the last non-null one, which can be a
        // joystick or a virtual device next to the pad)
        let gamepad = null
        for(const _gamepad of navigator.getGamepads?.() ?? [])
        {
            if(_gamepad && _gamepad.connected !== false && (gamepad === null || gamepad.mapping !== 'standard' || _gamepad.mapping === 'standard'))
                gamepad = _gamepad
        }

        // Didn't find gamepad, or another one took over: release whatever the last one held
        const changed = this.connected && gamepad !== null && (gamepad.index !== this.index || gamepad.id !== this.id)
        if(this.connected && (gamepad === null || changed))
        {
            this.connected = false
            this.raw = null
            this.release()
            this.events.trigger('disconnected')
        }

        if(gamepad === null)
            return

        // Parse gamepad data
        const gamepadData = this.mappings.parseGamepad(gamepad)
        this.raw = gamepad
        this.calibrated = gamepadData.calibrated

        if(!this.connected)
        {
            this.connected = true
            this.id = gamepad.id
            this.index = gamepad.index
            this.mappingName = gamepadData.mappingName
            this.events.trigger('connected', [ gamepad.id, this.mappingName, this.calibrated ])
        }

        // Calibrating: read (this.raw), but give no input
        if(this.suspended)
        {
            this.release()
            return
        }

        /**
         * Neutral check: a joystick or an analog trigger gives nothing until it has been seen at rest
         */
        for(const joystickName in this.joysticks)
        {
            const joystick = gamepadData.joysticks[joystickName] ?? { name: joystickName, ...RELEASED_JOYSTICK }
            gamepadData.joysticks[joystickName] = joystick
            const key = `joystick.${joystickName}`

            if(!this.neutral.has(key) && joystick.radius <= (joystick.deadZone ?? this.mappings.joystickDeadZone))
                this.neutral.add(key)
            if(!this.neutral.has(key))
                Object.assign(joystick, RELEASED_JOYSTICK)
        }

        // Buttons too on a device of unknown layout, whose "buttons" can be latched switches (an RC transmitter):
        // one left on while connecting must not fire an action. On a known pad the press that wakes it counts
        const checkButtons = gamepadData.mappingName === 'generic'
        for(const buttonName in this.buttons)
        {
            const button = gamepadData.buttons[buttonName] ?? { name: buttonName, value: 0, pressed: false }
            gamepadData.buttons[buttonName] = button

            if(!checkButtons && buttonName !== 'l2' && buttonName !== 'r2')
                continue

            const key = `button.${buttonName}`
            if(!this.neutral.has(key) && button.value === 0)
                this.neutral.add(key)
            if(!this.neutral.has(key))
            {
                button.value = 0
                button.pressed = false
            }
        }

        /**
         * Buttons
         */
        for(const buttonName in this.buttons)
        {
            const savedButton = this.buttons[ buttonName ]
            const newButton = gamepadData.buttons[ buttonName ]

            const oldValue = savedButton.value
            const oldPressed = savedButton.pressed

            Object.assign(savedButton, newButton)

            if(newButton.pressed)
            {
                if(!oldPressed)
                    this.events.trigger('down', [ savedButton ])
            }
            else
            {
                if(oldPressed)
                    this.events.trigger('up', [ savedButton ])
            }

            if(newButton.value !== oldValue)
                this.events.trigger('change', [ savedButton ])
        }

        /**
         * Joysticks
         */
        for(const joystickName in this.joysticks)
        {
            const savedJoystick = this.joysticks[ joystickName ]
            const newJoystick = gamepadData.joysticks[ joystickName ]

            Object.assign(savedJoystick, newJoystick)
        }

        /**
         * Type
         */
        let type = 'default'
        
        if(/xbox/i.test(gamepad.id))
            type = 'xbox'
        else if(/playstation|dualshock|dualsense|ps\d/i.test(gamepad.id))
            type = 'playstation'

        if(type !== this.type)
        {
            const oldType = this.type
            this.type = type
            document.documentElement.classList.remove(`is-gamepad-${oldType}`)
            document.documentElement.classList.add(`is-gamepad-${this.type}`)
            this.events.trigger('typeChange', [ this.type ])
        }
    }
}

/*
    https://w3c.github.io/gamepad/#remapping
    PS5
        Firefox on Windows
            Mapping
                ""
            Axes
                0: Left joystick H [-1, +1]
                1: Left joystick V [-1, +1]
                2: Right joystick H [-1, +1]
                3: L2 [-1, +1]
                4: L2 [-1, +1]
                5: Right joystick V [-1, +1]
                6: ???
                7: ???
                8: ???
                9: Arrows (-1, 1.2857, -0.4286, 0.7142, 0.1429)
            Buttons
                0: square
                1: cross
                2: circle
                3: triangle
                4: l1
                5: r1
                6: l2
                7: r2
                8: select
                9: start
                10: l3
                11: r3
                12: home
                13: pad
                14: microphone
                15: ???

        Firefox on MacOS
            Mapping
                ""
            Axes
                0: Left joystick H [-1, +1]
                1: Left joystick V [-1, +1]
                2: Right joystick H [-1, +1]
                3: Right joystick V [-1, +1]
                4: L2 [-1, +1]
                5: R2 [-1, +1]
                6: Arrows (-1, 1.2857, -0.4286, 0.7142, 0.1429)
            Buttons
                0: square
                1: cross
                2: circle
                3: triangle
                4: l1
                5: r1
                6: l2
                7: r2
                8: select
                9: start
                10: l3
                11: r3
                12: home
                13: pad
                14: microphone

        Chrome & Safari on MacOS & Windows
            Mapping
                "standard"
            Axes
                0: Left joystick H [-1, +1]
                1: Left joystick V [-1, +1]
                2: Right joystick H [-1, +1]
                3: Right joystick V [-1, +1]
            Buttons
                0: cross
                1: circle
                2: square
                3: triangle
                4: l1
                5: r1
                6: l2
                7: r2
                8: select
                9: start
                10: l3
                11: r3
                12: up
                13: down
                14: left
                15: right
                16: home
                17: pad

    Xbox
        *
            Mapping
                "standard"
            Axes
                0: Left joystick H [-1, +1]
                1: Left joystick V [-1, +1]
                2: Right joystick H [-1, +1]
                3: Right joystick V [-1, +1]
            Buttons
                0: cross
                1: circle
                2: square
                3: triangle
                4: l1
                5: r1
                6: l2
                7: r2
                8: select
                9: start
                10: l3
                11: r3
                12: up
                13: down
                14: left
                15: right
                16: home

*/
