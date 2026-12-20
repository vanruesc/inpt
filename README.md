# inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

An advanced input manager for interactive web applications that routes inputs to named actions.

*[Demo](https://vanruesc.github.io/inpt/demo)&ensp;&middot;&ensp;[Configurator](https://vanruesc.github.io/inpt/configurator)&ensp;&middot;&ensp;[API reference](https://vanruesc.github.io/inpt/docs)*

## Features

- Input combinations with modifiers
- Mouse buttons and wheel shortcuts
- Multi-finger touch and pen taps
- Pinch, rotate and drag gestures
- Multiplayer gamepad support
- Configurable bindings with defaults
- Stackable bindings for different contexts
- Per-button pointer lock configuration
- Settings JSON import/export

## Installation

```sh
npm install inpt
```

## Usage

Keyboard bindings receive input while `domElement` or one of its descendants has focus.
For a container such as a `<div>`, add `tabindex="0"` so users can focus it.

```js
import { InputManager } from "inpt";

const domElement = document.querySelector("#container");
const manager = new InputManager({ domElement });
const bindings = manager.settings.bindings;

// Press C while Shift is held.
bindings.bind({ action: "myAction", kind: "press", input: "KeyC", requires: ["Shift"] });

// Release D.
bindings.bind({ action: "myAction", kind: "release", input: "KeyD" });

// Hold A.
bindings.bind({ action: "myAction", kind: "hold", input: "KeyA" });

// Press Shift, then B, and keep both held.
bindings.bind({ action: "myAction", kind: "orderedHold", inputs: ["Shift", "KeyB"] });

// Press and release G, then press H.
bindings.bind({ action: "myAction", kind: "sequence", inputs: ["KeyG", "KeyH"] });

// Scroll down.
bindings.bind({ action: "myAction", kind: "wheel", rotation: "down" });

// Double-click the primary mouse button.
bindings.bind({ action: "myAction", kind: "click", count: 2 });

// Tap once with two fingers.
bindings.bind({ action: "myAction", kind: "tap", pointers: 2 });

// Pinch with two fingers.
bindings.bind({ action: "myAction", kind: "pinch", maxPointers: 2 });

// Rotate with three fingers.
bindings.bind({ action: "myAction", kind: "rotate", maxPointers: 3 });
```

### Listening for actions

```js
manager.addEventListener("trigger", ({ action }) => console.log("trigger", action));
manager.addEventListener("activate", ({ action }) => console.log("activate", action));
manager.addEventListener("deactivate", ({ action }) => console.log("deactivate", action));
manager.addEventListener("wheel", ({ action, deltaX, deltaY, deltaMode }) => console.log(action, deltaX, deltaY, deltaMode));
manager.addEventListener("scale", ({ action, scale }) => console.log(action, scale));
manager.addEventListener("rotate", ({ action, rotation }) => console.log(action, rotation));
```

### Controls by context

```js
const vehicle = bindings.defineContext("vehicle", [
  { action: "accelerate", kind: "hold", input: "KeyW" }
]);

bindings.defineContext("pause", [
  { action: "resume", kind: "press", input: "Escape" }
], { mode: "modal" });

vehicle.set([{ action: "accelerate", kind: "hold", input: "ArrowUp" }]);

manager.pushContext("vehicle");
manager.pushContext("pause");
manager.popContext("pause");   // Returns to vehicle controls.
manager.popContext("vehicle"); // Returns to the base controls.
```

By default, unmatched inputs fall through to older contexts and then to the base bindings. Modal contexts stop that
fallback. Changes to current bindings and context switches rematch held controls and clear unfinished gestures and
sequences.

> [!NOTE]
> Input dispatched synchronously from a settings `change` listener can still use the old bindings.
> A binding change during a gamepad poll can affect later button presses and releases in the same poll.

### Gamepads

```js
import { GamepadSource, InputManager } from "inpt";

const gamepad = new GamepadSource();
const manager = new InputManager({ sources: [gamepad] });
manager.settings.bindings.bind({ action: "jump", kind: "press", input: "gamepad:South" });
manager.settings.bindings.bind({ action: "steer", kind: "analog", input: "gamepad:LeftStick" });
manager.addEventListener("analog", ({ action, value }) => console.log(action, value));
```

Analog actions report absolute values when they change. Sticks give `{ x, y }` from −1 to 1, with positive Y down.
Triggers give a number from 0 to 1 and can also be bound as buttons. A control sends a neutral value when it stops
driving an action. Adjust `manager.settings.gamepad.stickDeadZone` and `triggerDeadZone` to filter small movements.

The manager polls its gamepads together at 60 Hz and pauses while the page is hidden. Change
`manager.settings.gamepad.pollingRateHz` to set the rate. Set it to `0` to poll manually with
`gamepad.update()` or `GamepadSource.updateAll()`.

#### Multiple gamepads

```js
// Give each player's gamepad a distinct namespace.
const p1 = new GamepadSource({ index: 0, namespace: "p1" });
const p2 = new GamepadSource({ index: 1, namespace: "p2" });

const manager = new InputManager({ sources: [p1, p2] });
manager.settings.bindings.bind({ action: "p1-jump", kind: "hold", input: "p1:South" });
manager.settings.bindings.bind({ action: "p2-jump", kind: "hold", input: "p2:South" });
```

When a player reconnects or switches controllers, call `p1.assign(controller.index)` with the connected gamepad your
app selects from `navigator.getGamepads()`. Player 1's `p1:` bindings then apply to that controller.

> [!NOTE]
> The `InputManager` uses keyboard and pointer input sources by default. An explicit list replaces them.
> Include `new KeyboardSource()` or `new PointerSource()` alongside the gamepad to use them together.

## Saving and loading

```js
const { settings } = manager;
const json = JSON.stringify(settings);
settings.fromJSON(json);

// Load settings from a JSON file.
const response = await fetch("./inpt.json");
settings.fromJSON(await response.text());

// Export settings for download.
const url = URL.createObjectURL(settings.toBlob());
const link = document.createElement("a");
link.href = url;
link.download = "inpt.json";
link.click();
URL.revokeObjectURL(url);
```

## Contributing

See the [contribution guidelines](.github/CONTRIBUTING.md).
