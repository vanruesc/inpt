# Inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

A fast, event-based input management library for the browser.

*[Demo](https://vanruesc.github.io/inpt/demo)&ensp;&middot;&ensp;[Documentation](https://vanruesc.github.io/inpt/docs)*

## Installation

```sh
npm install inpt
```

## Features

* Emits action events for bound inputs.
* Emits normalized events for different pointer types and gestures.
* Supports input bindings with user-defined actions.
* Supports input combinations with modifiers.
  * Input matching uses fast bitwise operations.
  * Matches are reevaluated immediately when any input changes.
* Supports different pointer lock behaviors per pointer button: `none`, `lock` and `lock-hold`.
* Disables the context menu when an action is bound to the secondary button (without modifiers).

## Usage

```js
import { InputManager } from "inpt";

const inputManager = new InputManager({ domElement });
inputManager.addEventListener("activate", event => console.log(event));
inputManager.addEventListener("deactivate", event => console.log(event));
inputManager.addEventListener("move", event => console.log(event));
```

### Centroid panning

Every move reports `gesturePointerCount`, the number of eligible non-mouse pointers. On eligible non-mouse moves, `centroidX` and `centroidY` give their center in viewport CSS pixels, including the position of a single contact. Mouse moves leave the centroid coordinates undefined. During pointer lock the centroid coordinates are undefined and the eligible count is zero.

On multi-pointer movement, `deltaX` and `deltaY` describe the centroid's movement in CSS pixels, scaled by the pointer sensitivity. Adding or removing a pointer rebases these deltas so panning stays smooth.

```js
inputManager.addEventListener("move", ({ centroidX, centroidY, gesturePointerCount, deltaX, deltaY }) => {
	if(centroidX !== undefined && centroidY !== undefined && gesturePointerCount >= 2) {
		panBy(deltaX, deltaY);
	}
});
```

## Settings

### Configuration

```js
import { Input, InputManager, PointerButton } from "inpt";

const inputManager = new InputManager({ domElement });
const settings = inputManager.settings;
settings.pointer.setBehavior(PointerButton.MAIN, "lock");

const keyBindings = settings.keyBindings;
keyBindings.set("Space", "jump");
keyBindings.set(new Input("KeyS", { modifiers: ["Ctrl"] }), "save");

const pointerBindings = settings.pointerBindings;
pointerBindings.set(PointerButton.MAIN, "drag");
pointerBindings.set(Gesture.PINCH, "zoom");
pointerBindings.set(Gesture.ROTATE, "rotate");
```

See the [docs](https://vanruesc.github.io/inpt/docs/classes/Settings.html) for more information.

### Saving and Loading

```js
// JSON round-trip.
const json = JSON.stringify(settings);
settings.fromJSON(json);

// Via local storage.
localStorage.setItem("inpt", JSON.stringify(settings));
settings.fromJSON(localStorage.getItem("inpt"));

// Save as JSON file.
const settingsURL = URL.createObjectURL(settings.toBlob());
const a = document.createElement("a");
a.setAttribute("href", settingsURL);
a.setAttribute("download", "inpt.json");
a.click();
URL.revokeObjectURL(settingsURL);

// Load from JSON file.
fetch("./inpt.json")
	.then(response => settings.fromJSON(response.text()))
	.catch(e => console.error(e));
```

## Contributing

See the [contribution guidelines](.github/CONTRIBUTING.md).
