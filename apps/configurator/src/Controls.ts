import { GamepadButton, PointerButton } from "inpt";
import type { GamepadInput, Input, KeyCode, Modifier } from "inpt";

/**
 * Labels for pointer buttons in the device settings and binding fields.
 */

export const pointerButtons = new Map([
	[PointerButton.MAIN, "Primary button"],
	[PointerButton.AUXILIARY, "Middle button"],
	[PointerButton.SECONDARY, "Secondary button"]
]);

/**
 * Gamepad button names indexed by their position in the standard mapping.
 */

export const gamepadButtons = Object.values(GamepadButton);

/**
 * Generic modifiers match either physical side.
 */

const modifiers: readonly Modifier[] = ["Alt", "Ctrl", "Meta", "Shift"];

/**
 * Physical key codes accepted by the binding editor.
 */

const keyCodes = new Set<KeyCode>([
	"Backspace", "Tab", "Enter", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight",
	"Pause", "CapsLock", "Escape", "Space", "PageUp", "PageDown", "End", "Home", "ArrowLeft", "ArrowUp", "ArrowRight",
	"ArrowDown", "Insert", "Delete", "OSLeft", "OSRight", "MetaLeft", "MetaRight", "MediaSelect", "NumpadMultiply",
	"NumpadAdd", "NumpadSubtract", "NumpadDecimal", "NumpadDivide", "NumLock", "ScrollLock", "Semicolon", "Equal",
	"Comma", "Minus", "Period", "Slash", "Backquote", "BracketLeft", "BracketRight", "Backslash",
	...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", letter => `Key${letter}` as KeyCode),
	...Array.from({ length: 10 }, (_, index) => `Digit${index}` as KeyCode),
	...Array.from({ length: 10 }, (_, index) => `Numpad${index}` as KeyCode),
	...Array.from({ length: 12 }, (_, index) => `F${index + 1}` as KeyCode)
]);

/**
 * Punctuation used to distinguish simultaneous inputs from ordered steps.
 */

export type InputSeparator = "+" | ">";

/**
 * Converts a stored input to its display label.
 *
 * @param input - A stored input identifier.
 * @return The pointer label, physical key code, modifier or namespaced button.
 */

export function inputLabel(input: Input): string {

	return typeof input === "number" ? pointerButtons.get(input) ?? String(input) : input;

}

/**
 * Reads a control name without assuming a connected device.
 *
 * @param value - The control name, with any quoting already removed.
 * @return The binding input, or null if the value is unsupported.
 */

export function parseInput(value: string): Input | null {

	if(keyCodes.has(value as KeyCode) || modifiers.includes(value as Modifier)) {

		return value as KeyCode | Modifier;

	}

	if(/^[a-z]$/i.test(value)) {

		return `Key${value.toUpperCase()}` as KeyCode;

	}

	if(/^\d$/.test(value)) {

		return `Digit${value}` as KeyCode;

	}

	const parts = value.split(":");

	if(parts.length === 2 && parts[0].length > 0 && gamepadButtons.includes(parts[1] as GamepadButton)) {

		return value as GamepadInput;

	}

	for(const [button, label] of pointerButtons) {

		if(value === label) {

			return button;

		}

	}

	return null;

}

/**
 * Formats controls for a text field. Quoting preserves namespaces that contain separator characters.
 *
 * @param inputs - The binding's controls in order.
 * @param separator - The delimiter appropriate to the binding kind.
 * @return The editable source text.
 */

export function formatInputs(inputs: readonly Input[], separator: InputSeparator): string {

	return inputs.map(input => {

		const label = inputLabel(input);
		return /[+>"\\\r\n]/.test(label) || label !== label.trim() ? JSON.stringify(label) : label;

	}).join(` ${separator} `);

}

/**
 * Parses a shortcut or list of steps. A blank field yields an empty list.
 *
 * @param source - The text entered or recorded in the field.
 * @param separator - The delimiter appropriate to the binding kind.
 * @return The controls in field order, or null when the expression is invalid.
 */

export function parseInputs(source: string, separator: InputSeparator): Input[] | null {

	const tokens = source.match(/"(?:[^"\\]|\\.)*"|[^"+>]+|[+>]/g) ?? [];

	if(tokens.join("") !== source) {

		return null;

	}

	const parts = tokens.map(token => token.trim()).filter(token => token.length > 0);

	if(parts.length === 0) {

		return [];

	}

	if(parts.length % 2 === 0) {

		return null;

	}

	const inputs: Input[] = [];

	for(let index = 0; index < parts.length; index += 2) {

		const token = parts[index];
		let value = token;

		if(token.startsWith("\"")) {

			try {

				value = JSON.parse(token) as string;

			} catch {

				return null;

			}

		}

		const input = parseInput(value);

		if(input === null || (index > 0 && parts[index - 1] !== separator)) {

			return null;

		}

		inputs.push(input);

	}

	return inputs;

}

/**
 * Reads connected standard-mapped gamepads in browser slot order.
 *
 * @return The controllers available to the configurator.
 */

export function standardGamepads(): Gamepad[] {

	try {

		return (navigator.getGamepads?.() ?? []).filter((gamepad): gamepad is Gamepad =>
			gamepad?.connected === true && gamepad.mapping === "standard");

	} catch(error) {

		if(error instanceof DOMException && error.name === "SecurityError") {

			return [];

		}

		throw error;

	}

}
