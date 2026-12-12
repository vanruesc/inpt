# inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

An advanced input manager for interactive applications that routes complex inputs to named actions.

*[Demo](https://vanruesc.github.io/inpt/demo)&ensp;&middot;&ensp;[API reference](https://vanruesc.github.io/inpt/docs)*

## Features

- Held actions and shortcuts with modifiers, ordered combinations, and key sequences.
- Mouse clicks, wheel shortcuts, and touch and pen taps, including multi-finger touch taps.
- Pinch, rotation, and multi-touch panning for canvas and viewport controls.
- Per-button pointer lock for camera controls and dragging.
- Fully configurable with JSON import/export for bindings, defaults and input device settings.

## Installation

```sh
npm install inpt
```

## Usage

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
manager.addEventListener("release", ({ action }) => console.log("release", action));
manager.addEventListener("activate", ({ action }) => console.log("activate", action));
manager.addEventListener("deactivate", ({ action }) => console.log("deactivate", action));
manager.addEventListener("scale", ({ action, scale }) => console.log(action, scale));
manager.addEventListener("rotate", ({ action, rotation }) => console.log(action, rotation));
```

### Gamepads

```js
import { GamepadSource, InputManager } from "inpt";

const gamepad = new GamepadSource();
const manager = new InputManager({ sources: [gamepad] });
manager.settings.bindings.bind({ action: "jump", kind: "press", input: "gamepad:South" });

// Poll gamepad input independently of the rendering framerate.
const pollingRateHz = 60;
const timer = setInterval(() => gamepad.update(), 1000 / pollingRateHz);
```

Use `visibilitychange` to stop the polling timer when the page is hidden and restart it when visible.

#### Multiple gamepads

```js
// For multiple players, give each gamepad a distinct namespace and poll them together.
const p1 = new GamepadSource({ index: 0, namespace: "p1" });
const p2 = new GamepadSource({ index: 1, namespace: "p2" });

// Omit `sources` to use keyboard and pointer input. An explicit list replaces those defaults.
// Include `new KeyboardSource()` or `new PointerSource()` alongside the gamepad to use them together.
const manager = new InputManager({ sources: [p1, p2] });
manager.settings.bindings.bind({ action: "p1-jump", kind: "hold", input: "p1:South" });
manager.settings.bindings.bind({ action: "p2-jump", kind: "hold", input: "p2:South" });

const pollingRateHz = 60;
const timer = setInterval(() => GamepadSource.updateAll([p1, p2]), 1000 / pollingRateHz);
```

When a player reconnects or switches controllers, call `p1.assign(controller.index)` with the connected gamepad your
app selects from `navigator.getGamepads()`. Player 1's `p1:` bindings then apply to that controller.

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
