import {
	GamepadButton,
	GamepadSource,
	InputManager,
	InputSettings,
	KeyboardSource,
	PointerButton,
	PointerSource
} from "inpt";

import { EventInspector } from "./EventInspector.js";
import { inputEventTypes } from "./EventLog.js";

const surface = document.querySelector<HTMLElement>("#test-surface")!;
const status = document.querySelector<HTMLElement>("#test-status")!;
const starterBindings = document.querySelector<HTMLDetailsElement>("#starter-bindings")!;
starterBindings.open = window.matchMedia("(width > 55rem)").matches;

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
	{ action: "gamepad confirm", kind: "press", input: `gamepad:${GamepadButton.SOUTH}` }
]).applyDefault();

const manager = new InputManager({
	domElement: surface,
	settings,
	sources: [new KeyboardSource(), new PointerSource(), new GamepadSource()]
});

manager.enabled = false;

const inspector = new EventInspector({
	viewport: document.querySelector<HTMLElement>("#log-viewport")!,
	rows: document.querySelector<HTMLTableSectionElement>("#log-rows")!,
	count: document.querySelector<HTMLElement>("#log-count")!,
	empty: document.querySelector<HTMLElement>("#log-empty")!,
	filters: document.querySelector<HTMLFieldSetElement>("#event-filters")!,
	follow: document.querySelector<HTMLInputElement>("#follow-latest")!,
	clear: document.querySelector<HTMLButtonElement>("#clear-log")!
});

for(const type of inputEventTypes) {

	manager.addEventListener(type, inspector);

}

/**
 * Starts or stops testing, including automatic gamepad polling, as the surface gains or loses focus.
 *
 * @param active - Whether the test surface is focused in the active window.
 */

function setTesting(active: boolean): void {

	manager.enabled = active;
	surface.dataset.active = String(active);
	status.textContent = active ? "Testing input" : "Input paused";

}

// Focus during capture so the source can receive the first pointerdown as it reaches the surface.
surface.addEventListener("pointerdown", () => surface.focus({ preventScroll: true }), { capture: true });
surface.addEventListener("focus", () => setTesting(true));
surface.addEventListener("blur", () => setTesting(false));
window.addEventListener("blur", () => setTesting(false));
window.addEventListener("focus", () => setTesting(document.activeElement === surface));
