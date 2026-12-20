import { InputSettings } from "inpt";
import type { Binding, BindingSetJSON, InputSettingsJSON, PointerSettingsJSON } from "inpt";
import { parseInput, pointerButtons } from "./Controls.js";

/**
 * Checks a serialized input identifier. Editor aliases are accepted only in the text fields.
 */

function isInput(value: unknown): boolean {

	return typeof value === "number" ? pointerButtons.has(value) :
		typeof value === "string" && parseInput(value) === value;

}

/**
 * Checks the normalized binding values that the editor needs to display and edit.
 */

function validateBinding(binding: Binding, path: string): void {

	const { action, kind, priority } = binding;

	if(typeof action !== "string") {

		throw new TypeError(`${path}.action must be a string.`);

	}

	if(priority !== undefined && !Number.isFinite(priority)) {

		throw new TypeError(`${path}.priority must be a finite number.`);

	}

	if(kind === "orderedHold" || kind === "sequence") {

		if(binding.inputs.length < 2 || !binding.inputs.every(isInput)) {

			throw new TypeError(`${path}.inputs must contain at least two valid input identifiers.`);

		}

		if(kind === "sequence" && binding.maxGap !== undefined &&
			(!Number.isFinite(binding.maxGap) || binding.maxGap < 0)) {

			throw new TypeError(`${path}.maxGap must be a nonnegative finite number.`);

		}

		return;

	}

	if(binding.requires !== undefined && !binding.requires.every(isInput)) {

		throw new TypeError(`${path}.requires must be an array of valid input identifiers.`);

	}

	if(kind === "press" || kind === "hold" || kind === "release") {

		const { input } = binding;

		if(!isInput(input) || (kind === "release" && typeof input === "number")) {

			throw new TypeError(`${path}.input is invalid for a ${kind} binding.`);

		}

	}

	if(kind === "click" || kind === "tap") {

		const { count, exclusive } = binding;

		if(count !== undefined && (!Number.isSafeInteger(count) || count < 1)) {

			throw new TypeError(`${path}.count must be a positive integer.`);

		}

		if(exclusive !== undefined && typeof exclusive !== "boolean") {

			throw new TypeError(`${path}.exclusive must be a boolean.`);

		}

	}

}

/**
 * Checks both binding lists in a base or contextual binding set.
 */

function validateBindingSet(set: BindingSetJSON, path: string): void {

	for(const list of ["current", "defaults"] as const) {

		set[list].forEach((binding, index) => validateBinding(binding, `${path}.${list}[${index}]`));

	}

}

/**
 * Checks that pointer values can be represented and applied by the device editor.
 */

function validatePointer(pointer: PointerSettingsJSON): void {

	const fields = ["sensitivityX", "sensitivityY", "tapMaxDuration", "tapMaxDistance", "multiClickInterval"] as const;

	for(const key of fields) {

		const setting = pointer[key];

		if(!Number.isFinite(setting)) {

			throw new TypeError(`pointer.${key} must be a finite number.`);

		}

		if(setting < 0 && key !== "sensitivityX" && key !== "sensitivityY") {

			throw new TypeError(`pointer.${key} must be nonnegative.`);

		}

	}

	pointer.lockBehavior.forEach(([button, behavior], index) => {

		if(!pointerButtons.has(button) || (behavior !== "none" && behavior !== "lock" && behavior !== "lock-hold")) {

			throw new TypeError(`pointer.lockBehavior[${index}] must pair a pointer button with a valid lock behavior.`);

		}

	});

}

/**
 * Validates a settings file and returns a normalized draft without changing the live settings.
 *
 * @param source - The contents of the local JSON file.
 * @return The versioned settings with the library's binding defaults applied.
 * @throws If the file contains invalid JSON or incompatible settings.
 */

export function parseSettingsJSON(source: string): InputSettingsJSON {

	let data: InputSettingsJSON;

	try {

		data = new InputSettings().fromJSON(source).toJSON();

	} catch(error) {

		if(error instanceof SyntaxError) {

			throw new SyntaxError("Choose a valid JSON file.", { cause: error });

		}

		throw error;

	}

	validatePointer(data.pointer);
	validateBindingSet(data.bindings, "bindings");
	data.bindings.contexts.forEach((context, index) => validateBindingSet(context, `bindings.contexts[${index}]`));

	return data;

}
