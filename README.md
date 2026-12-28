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

| Use case | Event | Binding kinds |
| --- | --- | --- |
| Track when an action starts and ends | `activate`, `deactivate` | `hold`, `orderedHold`, `pinch`, `rotate` |
| Run a command once | `trigger` | `press`, `release`, `sequence`, `click`, `tap` |
| Read a gamepad stick or trigger value | `analog` | `analog` |
| Read scroll deltas | `wheel` | `wheel` |
| Read a pinch scale factor | `scale` | `pinch` |
| Read a rotation delta | `rotate` | `rotate` |

An action activates when its first binding becomes active and deactivates when its last active binding ends.
For example, holding a key can activate `charge`, and releasing it can deactivate `charge` and trigger `fire`.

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
fallback. Context switches rematch held controls and clear unfinished gestures and sequences. Later matches in the same
input sample use the current stack.

Configure or load bindings outside action listeners. Editing bindings resets input. Use `pushContext()` and
`popContext()` to switch controls in an action listener.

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

### Custom input sources

Extend `InputSource` to connect your own input sources to the binding system. For example, a ghost player can replay
recorded button presses and releases alongside live keyboard input using its own button namespace.

```ts
import { InputManager, InputSource, KeyboardSource } from "inpt";

class GhostPlayerSource extends InputSource {

  setMovingRight(moving: boolean): void {

    this.dispatchEvent({ type: moving ? "press" : "release", input: "ghost:DPadRight" });

  }

}

const ghost = new GhostPlayerSource();
const domElement = document.querySelector<HTMLElement>("#container");
const manager = new InputManager({ domElement, sources: [new KeyboardSource(), ghost] });

manager.settings.bindings.set([
  { action: "player.moveRight", kind: "hold", input: "KeyD" },
  { action: "ghost.moveRight", kind: "hold", input: "ghost:DPadRight" }
]);

// Call at the corresponding press and release times in the replay.
ghost.setMovingRight(true);
ghost.setMovingRight(false);
```

Dispatch `cancel` if the replay is interrupted to clear the source's held inputs. If the source starts timers or
subscriptions in `attach()`, stop them in `detach()`. Use `reset` for interruptions that affect the whole manager.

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
