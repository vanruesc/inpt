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
* Disables the context menu when any action is bound to the secondary button.
  * This does not apply if the action also requires a modifier.

## Usage

```js
import { InputManager } from "inpt";

const inputManager = new InputManager(settings.input, domElement);
inputManager.addEventListener("activate", event => console.log(event));
inputManager.addEventListener("deactivate", event => console.log(event));
inputManager.addEventListener("move", event => console.log(event));
```

## Settings

### Configuration

```js
import { KeyCode, Input, PointerButton } from "inpt";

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
	.then(response => response.text())
	.then(data => settings.fromJSON(data))
	.catch(e => console.error(e));
```

## Contributing

Maintain the existing coding style. Add unit tests for any new or changed functionality. Lint and test your code.
