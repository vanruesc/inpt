# inpt

[![CI](https://github.com/vanruesc/inpt/actions/workflows/ci.yml/badge.svg)](https://github.com/vanruesc/inpt/actions/workflows/ci.yml)
[![Version](https://badgen.net/npm/v/inpt?color=green)](https://www.npmjs.com/package/inpt)

An advanced input manager for interactive web applications that routes inputs to named actions.

*[Demo](https://vanruesc.github.io/inpt/demo/#bindings)&ensp;&middot;&ensp;[Configurator](https://vanruesc.github.io/inpt/configurator)&ensp;&middot;&ensp;[API reference](https://vanruesc.github.io/inpt/docs)*

## Features

- Input combinations with modifiers
- Mouse buttons and wheel shortcuts
- Multi-finger touch and pen taps
- Pinch, rotate and drag gestures
- Multiplayer gamepad support
- Custom input sources
- Configurable bindings with defaults
- Stackable bindings for different contexts
- Per-button pointer lock configuration
- Settings JSON import/export

## Installation

```sh
npm install inpt
```

## Quick start

```html
<div id="controls" tabindex="0">Press Space to jump</div>
```

```js
import { InputManager } from "inpt";

const manager = new InputManager({ domElement: document.querySelector("#controls") });
manager.settings.bindings.bind({ action: "jump", kind: "press", input: "Space" });
manager.addEventListener("trigger", ({ action }) => console.log(action));
```

Click or tab into the input surface, then press Space to log `jump`. Keyboard bindings work while the surface or
one of its descendants has focus.

## Action events

| Listen for | Binding kinds | What it reports |
| --- | --- | --- |
| `trigger` | `press`, `release`, `sequence`, `click`, `tap` | A one-time action |
| `activate`, `deactivate` | `hold`, `orderedHold`, `pinch`, `rotate` | When an action starts or ends |
| `wheel` | `wheel` | Signed scroll deltas |
| `scale`, `rotate` | `pinch`, `rotate` | A pinch scale factor or rotation delta |
| `analog` | `analog` | Stick position `{ x, y }` (−1 to 1) or trigger travel (0 to 1) when it changes |

An action activates when its first binding becomes active and deactivates when its last active binding ends.

## Binding contexts

Custom contexts let an app switch binding sets when a menu opens or an app mode changes. Contexts defined with
`manager.settings.bindings.defineContext()` can be switched with `manager.pushContext(id)` and
`manager.popContext(id)`.

When an overlay context has no matching binding, the manager checks the next context down the stack, or the base
bindings if there is no context below it. A modal context ends the lookup even if none of its bindings match.

## Gamepads

Gamepads attach through `GamepadSource` entries in the manager's `sources` array. For multiple controllers, give each
source a different browser gamepad `index` and a unique `namespace` such as `p1` or `p2`. Use inputs like `p1:South`
and `p2:South` to bind the same button separately for each player.

> [!NOTE]
> An explicit source list replaces the defaults, so keyboard and pointer input require `KeyboardSource` and
> `PointerSource` entries when used alongside a gamepad.

## Settings

Bindings and device settings can be saved as JSON with `JSON.stringify(manager.settings)` and restored with
`manager.settings.fromJSON(json)`. The [configurator](https://vanruesc.github.io/inpt/configurator/) can be used to
edit, test, and export settings.

> [!NOTE]
> Editing bindings resets the input state.

## Contributing

See the [contribution guidelines](.github/CONTRIBUTING.md).
