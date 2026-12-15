import { GamepadButton, GamepadSource, InputManager, InputSource } from "inpt";
import { MockGamepads, pollGamepad, pollGamepads, recordGamepadPolls } from "../../support/gamepads.ts";
import { record, setPageHidden } from "../../support/inputEvents.ts";

const domElement = document.querySelector<HTMLElement>("#surface");

if(domElement === null) {

	throw new Error("Missing input surface");

}

const manager = new InputManager({ domElement });
const events = record(manager);
const movement: number[] = [];
const keydownPrevented: boolean[] = [];
const wheelPrevented: boolean[] = [];

manager.addEventListener("move", ({ deltaX }) => movement.push(deltaX));
document.addEventListener("keydown", event => keydownPrevented.push(event.defaultPrevented));
domElement.addEventListener("wheel", event => wheelPrevented.push(event.defaultPrevented), { passive: true });

const inputFixture = {
	manager,
	events,
	movement,
	keydownPrevented,
	wheelPrevented,
	GamepadButton,
	GamepadSource,
	InputManager,
	InputSource,
	MockGamepads,
	pollGamepad,
	pollGamepads,
	record,
	recordGamepadPolls,
	setPageHidden
};

declare global {

	interface Window {

		/**
		 * The attached manager and observations available to browser specs.
		 */

		inputFixture: typeof inputFixture;

	}

}

window.inputFixture = inputFixture;
