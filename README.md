# Inpt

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

## Usage Examples

### Drawing app

```js
import { InputManager } from "inpt";

const manager = new InputManager({ domElement: document.querySelector("#canvas") });

// Example: bind the same undo action to Ctrl+Z, Cmd+Z, and a two-finger tap on the canvas
manager.settings.bindings.set([
	{ action: "undo", kind: "press", input: "KeyZ", requires: ["Ctrl"] },
	{ action: "undo", kind: "press", input: "KeyZ", requires: ["Meta"] },
	{ action: "undo", kind: "tap", pointers: 2 }
]);

manager.addEventListener("trigger", ({ action }) => {

	if(action === "undo") {

		// Your app's undo handler.
		undoLastStroke();

	}

});
```

### Model viewer

```js
import { InputManager } from "inpt";

const manager = new InputManager({ domElement: document.querySelector("#viewer") });

manager.settings.bindings.set([
	{ action: "scale-model", kind: "pinch", maxPointers: 2 },
	{ action: "rotate-model", kind: "rotate" }
]);

const active = new Set();
manager.addEventListener("activate", ({ action }) => active.add(action));
manager.addEventListener("deactivate", ({ action }) => active.delete(action));

manager.addEventListener("move", ({ scale, rotation }) => {

	// Pinch gestures generate a scale factor.
	if(active.has("scale-model") && scale !== undefined) {

		scaleModelBy(scale);

	}

	// Three-tap gestures generate a rotation delta in radians.
	if(active.has("rotate-model") && rotation !== undefined) {

		rotateModelBy(rotation);

	}

});
```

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
