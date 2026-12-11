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
import { InputManager, WheelRotation } from "inpt";

const manager = new InputManager({ domElement: document.querySelector("#container") });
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
bindings.bind({ action: "myAction", kind: "wheel", rotation: WheelRotation.POSITIVE_Y });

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
manager.addEventListener("scale", ({ action, scale }) => console.log(action, scale));
manager.addEventListener("rotate", ({ action, rotation }) => console.log(action, rotation));
```

### Gamepads and custom sources

```js
import { GamepadSource } from "inpt";

const gamepad = new GamepadSource(manager);
bindings.bind({ action: "jump", kind: "press", input: "gamepad:South" });

// In your input update loop:
gamepad.update();
```

For two players sharing a manager, give each controller a player namespace and each held action a distinct name.

```js
// Assign indices for two connected controllers.
const p1 = new GamepadSource(manager, { index: 0, namespace: "p1" });
const p2 = new GamepadSource(manager, { index: 1, namespace: "p2" });
bindings.bind({ action: "p1-jump", kind: "hold", input: "p1:South" });
bindings.bind({ action: "p2-jump", kind: "hold", input: "p2:South" });

// Run once per input tick.
GamepadSource.updateAll([p1, p2]);
```

Use `index: null` if a player starts without a controller. After a disconnect, that player stays unassigned until the app
calls `p1.assign(index)` with a connected controller's current browser index. Save the player namespaces and bindings
separately from those runtime indices.

For a custom device, call `manager.addInputSource("foo")` and report transitions with `source.press("Bar")` and
`source.release("Bar")`. Use `foo:Bar` in bindings.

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
