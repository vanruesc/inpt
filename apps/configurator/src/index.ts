import { GamepadAnalogControl, GamepadButton, InputSettings, PointerButton } from "inpt";

import { EventInspector } from "./EventInspector.js";
import { LiveInputTest } from "./LiveInputTest.js";
import { SettingsEditor } from "./SettingsEditor.js";

const settings = new InputSettings();
settings.bindings.setDefault([
	{ action: "confirm", kind: "press", input: "Space" },
	{ action: "hold", kind: "hold", input: "KeyH" },
	{ action: "drag", kind: "hold", input: PointerButton.MAIN },
	{ action: "scroll up", kind: "wheel", rotation: "up" },
	{ action: "scroll down", kind: "wheel", rotation: "down" },
	{ action: "tap", kind: "tap" },
	{ action: "pinch", kind: "pinch" },
	{ action: "rotate", kind: "rotate" },
	{ action: "gamepad confirm", kind: "press", input: `gamepad:${GamepadButton.SOUTH}` },
	{ action: "gamepad move", kind: "analog", input: `gamepad:${GamepadAnalogControl.LEFT_STICK}` }
]).applyDefault();

const inspector = new EventInspector({
	viewport: document.querySelector<HTMLElement>("#log-viewport")!,
	rows: document.querySelector<HTMLTableSectionElement>("#log-rows")!,
	empty: document.querySelector<HTMLElement>("#log-empty")!,
	filters: document.querySelector<HTMLFieldSetElement>("#event-filters")!,
	follow: document.querySelector<HTMLInputElement>("#follow-latest")!,
	clear: document.querySelector<HTMLButtonElement>("#clear-log")!,
	clearFocusTarget: document.querySelector<HTMLElement>("#test-surface")!
});

const tester = new LiveInputTest(settings, inspector, document.querySelector<HTMLElement>("#test-zone")!);
const editor = new SettingsEditor(settings, tester, document.querySelector<HTMLElement>("#configuration")!);
editor.load();
