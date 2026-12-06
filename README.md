# Inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

Inpt is a browser input manager for games and interactive editors. Give keyboard shortcuts and pointer gestures the same named action so users can rebind controls without changing your app logic.

*[Demo](https://vanruesc.github.io/inpt/demo)&ensp;&middot;&ensp;[API reference](https://vanruesc.github.io/inpt/docs)*

## Features

- Held actions and shortcuts with modifiers, ordered combinations, and key sequences.
- Mouse clicks, wheel shortcuts, and touch and pen taps, including multi-finger touch taps.
- Pinch, rotation, and multi-touch panning for canvas and viewport controls.
- Per-button pointer lock for camera controls and dragging.
- JSON import and export for bindings, defaults, and pointer settings.

## Installation

```sh
npm install inpt
```

## Usage

In a drawing app, bind the same undo action to Ctrl+Z, Cmd+Z, and a two-finger tap on the canvas.

```js
import { InputManager } from "inpt";

const canvas = document.querySelector("#drawing");
const manager = new InputManager({ domElement: canvas });

manager.settings.bindings.set([
	{ action: "undo", kind: "press", input: "KeyZ", requires: ["Ctrl"] },
	{ action: "undo", kind: "press", input: "KeyZ", requires: ["Meta"] },
	{ action: "undo", kind: "tap", pointers: 2 }
]);

manager.addEventListener("trigger", ({ action }) => {
	if(action === "undo") {
		undoLastStroke(); // Your app's undo handler.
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
