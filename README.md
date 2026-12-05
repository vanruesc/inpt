# Inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

A browser input manager for keyboard and pointer controls.

*[Demo](https://vanruesc.github.io/inpt/demo)&ensp;&middot;&ensp;[Documentation](https://vanruesc.github.io/inpt/docs)*

## Installation

```sh
npm install inpt
```

## Usage

```js
import { InputManager, PointerButton, WheelRotation } from "inpt";

const manager = new InputManager({ domElement });
const { bindings, pointer } = manager.settings;

bindings.set([
	{ input: { type: "input", input: PointerButton.MAIN }, action: "move" },
	{ input: { type: "chord", primary: PointerButton.MAIN, requires: ["Ctrl"] }, action: "resize" },
	{ input: { type: "hold", inputs: ["KeyG", "KeyX"] }, action: "constrain" },
	{ input: { type: "trigger", event: "press", input: "KeyS", requires: ["Ctrl"] }, action: "save" },
	{ input: { type: "trigger", event: "sequence", inputs: ["KeyG", "KeyG"] }, action: "center" },
	{ input: { type: "trigger", event: "wheel", rotation: WheelRotation.NEGATIVE_Y }, action: "zoom-in" },
	{ input: { type: "trigger", event: "click", exclusive: true }, action: "select" },
	{ input: { type: "trigger", event: "click", count: 2 }, action: "open" },
	{ input: { type: "trigger", event: "tap" }, action: "select" }
]);

manager.addEventListener("activate", ({ action }) => console.log("started", action));
manager.addEventListener("deactivate", ({ action }) => console.log("ended", action));
manager.addEventListener("trigger", ({ action }) => console.log("fired", action));
manager.addEventListener("move", ({ deltaX, deltaY }) => console.log(deltaX, deltaY));
manager.addEventListener("reset", () => console.log("input cleared"));
```

### Held inputs and triggers

A chord matches as soon as its primary input and all required inputs are down, in any order. Pressing Ctrl during a drag ends `move` and starts `resize`. Releasing Ctrl switches back. An ordered hold requires every input to remain down in the specified order. Unrelated presses can occur between its steps. The last input is the primary one.

For a given primary input, higher `priority` wins, followed by more requirements and then earlier registration. The default priority is zero. Different primary inputs can activate actions together. If multiple matches activate the same action, the manager emits one `activate` when the action begins and one `deactivate` when its last match ends. It emits deactivations before activations when switching actions.

Use physical key codes such as `ControlLeft` to require a specific key. Generic `Alt`, `Ctrl`, `Meta`, and `Shift` stay held while either side is down. A `press` trigger fires when the primary input is freshly pressed with its requirements held. A `sequence` trigger requires releasing each step before pressing the next. The gap between presses defaults to 1,000 ms and can be set with `maxGap`. Unrelated presses and input resets clear sequence progress.

### Pointer settings

Pointer lock behavior is configurable per mouse button with `pointer.setLockBehavior(button, behavior)`. The default `"none"` supports ordinary dragging with pointer capture. Use `"lock"` to keep a button active until pointer lock ends or `"lock-hold"` to keep pointer lock only while the button is down.

Wheel rotations, primary mouse clicks, and touch or pen taps emit `trigger`. For diagonal wheel input, a nonzero vertical delta takes precedence over the horizontal delta. Mouse click counts come from the browser. A single click fires immediately by default, followed by a double-click action on the second click if one is bound. Set `exclusive: true` on a lower-count binding to wait for a possible higher match. The wait is configurable with `pointer.multiClickInterval` (400 ms by default), which also controls the gap between taps.

A tap defaults to one touch or pen contact. Set `pointers` to the exact number of overlapping touch contacts and `count` to the number of consecutive taps. The group completes when the last contact lifts. All contacts must land before the first release, and the entire tap must finish within `pointer.tapMaxDuration` (250 ms by default). Each contact must stay within `pointer.tapMaxDistance` (10 CSS pixels by default) of where it landed. Consecutive taps use the same contact count and must have release centroids within that distance. Exclusive taps wait for a higher `count` at the same `pointers` value. Overlapping contacts cancel pending single-contact taps, and mixing touch and pen interrupts tap recognition.

```js
bindings.bind({ type: "trigger", event: "tap", pointers: 3, count: 2 }, "undo");
```

### Multi-pointer gestures

Pinch defaults to two active non-mouse pointers. Rotation defaults to three. Use `pointers` to raise a binding's inclusive minimum, `maxPointers` to set an inclusive maximum, and `requires` to add held inputs such as Ctrl. Omitting `maxPointers` allows any count at or above the minimum. Gesture bindings of the same type follow the usual priority and requirement rules. Pointer lock suspends gesture matching.

```js
bindings.bind({ type: "pinch", pointers: 2, maxPointers: 2 }, "zoom");
bindings.bind({ type: "rotate" }, "rotate");

const active = new Set();
manager.addEventListener("activate", ({ action }) => active.add(action));
manager.addEventListener("deactivate", ({ action }) => active.delete(action));
manager.addEventListener("move", ({ scale, rotation, centroidX, centroidY, gesturePointerCount, deltaX, deltaY }) => {
	if(active.has("zoom") && scale !== undefined) applyZoom(scale);
	if(active.has("rotate") && rotation !== undefined) applyRotation(rotation);
	if(centroidX !== undefined && centroidY !== undefined && gesturePointerCount >= 2) {
		panBy(deltaX, deltaY);
	}
});
```

Every move reports `gesturePointerCount`, the number of eligible non-mouse pointers. On eligible non-mouse moves, `centroidX` and `centroidY` give their center in viewport CSS pixels, including the position of a single contact. Mouse moves leave the centroid coordinates undefined. During pointer lock the centroid coordinates are undefined and the eligible count is zero.

On multi-pointer movement, `deltaX` and `deltaY` describe the centroid's movement in CSS pixels, scaled by the pointer sensitivity. Adding or removing a pointer rebases these deltas so panning stays smooth. `scale` is the ratio of the current mean distance between pointers to its previous value. `rotation` is a signed delta in radians, positive clockwise. Each optional field is available when its geometry is defined.

### Live editing and persistence

Use `bindings.bind(input, action, priority)` or `bindings.unbind(input, action)` for individual edits and `bindings.set(entries)` for a bulk replacement. Each live edit clears held inputs and unfinished gestures, emits any outstanding deactivations, and then emits one `reset`. Fresh input uses the new bindings. Disabling the manager and losing focus also clear input state.

Call `bindings.useCurrentBindingsAsDefault()` to save a snapshot and `bindings.applyDefault()` to restore it. The version 1 JSON format preserves the current bindings, defaults, registration order, and pointer settings. The registry stores both binding lists in order under `bindings.current` and `bindings.defaults`. `settings.copy()` and `settings.fromJSON()` each emit one settings-level `change` after applying both sections.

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
