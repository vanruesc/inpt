import { Input } from "../../core/Input.js";
import { Binding } from "../Binding.js";
import { ClickBinding } from "./ClickBinding.js";
import { PinchBinding } from "./PinchBinding.js";
import { RotateBinding } from "./RotateBinding.js";
import { TapBinding } from "./TapBinding.js";

/**
 * Copies and normalizes held requirements into a consistent order.
 *
 * @param inputs - The required inputs.
 * @return The unique requirements in a consistent order.
 */

function normalizeRequirements(inputs: readonly Input[] = []): Input[] {

	return [...new Set(inputs)].sort();

}

/**
 * Validates and fills in the pointer bounds for pinch and rotation bindings.
 *
 * @param binding - The pinch or rotation binding.
 * @return A normalized copy of the binding.
 */

function normalizeGesture(binding: PinchBinding | RotateBinding): PinchBinding | RotateBinding {

	const { action, kind, maxPointers, priority = 0 } = binding;
	const minimum = kind === "pinch" ? 2 : 3;
	const minPointers = binding.minPointers ?? minimum;

	if(!Number.isSafeInteger(minPointers) || minPointers < minimum) {

		throw new RangeError(`${kind} requires an integer minPointers of at least ${minimum}`);

	}

	if(maxPointers !== undefined && (!Number.isSafeInteger(maxPointers) || maxPointers < minPointers)) {

		throw new RangeError(`${kind} requires an integer maxPointers of at least ${minPointers}`);

	}

	return {
		action,
		kind,
		minPointers,
		...(maxPointers === undefined ? {} : { maxPointers }),
		requires: normalizeRequirements(binding.requires),
		priority
	};

}

/**
 * Applies click and tap defaults and validates the contact count for taps.
 *
 * @param binding - The click or tap binding.
 * @return A normalized copy of the binding.
 */

function normalizeClick(binding: ClickBinding | TapBinding): ClickBinding | TapBinding {

	const { action, priority = 0 } = binding;
	const count = binding.count ?? 1;
	const exclusive = binding.exclusive ?? false;
	const requires = normalizeRequirements(binding.requires);

	if(binding.kind === "tap") {

		const { pointers = 1 } = binding;

		if(!Number.isSafeInteger(pointers) || pointers < 1) {

			throw new RangeError("tap requires a positive integer pointer count");

		}

		return { action, kind: "tap", count, pointers, exclusive, requires, priority };

	}

	return { action, kind: "click", count, exclusive, requires, priority };

}

/**
 * Copies a binding and applies the defaults for its kind.
 *
 * Property order matters because the registry uses the serialized binding as its key.
 *
 * @param binding - The binding declaration.
 * @return A normalized copy of the binding.
 * @internal
 */

export function normalizeBinding(binding: Binding): Binding {

	const { action, kind, priority = 0 } = binding;

	switch(kind) {

		case "hold":
			return { action, kind, input: binding.input, requires: normalizeRequirements(binding.requires), priority };

		case "press":
			return { action, kind, input: binding.input, requires: normalizeRequirements(binding.requires), priority };

		case "release":
			return { action, kind, input: binding.input, requires: normalizeRequirements(binding.requires), priority };

		case "orderedHold":
			return { action, kind, inputs: [...binding.inputs], priority };

		case "sequence":
			return { action, kind, inputs: [...binding.inputs], maxGap: binding.maxGap ?? 1000, priority };

		case "wheel":
			return { action, kind, rotation: binding.rotation, requires: normalizeRequirements(binding.requires), priority };

		case "click":
		case "tap":
			return normalizeClick(binding);

		case "pinch":
		case "rotate":
			return normalizeGesture(binding);

		default:
			throw new TypeError("Invalid binding kind");

	}

}

/**
 * Computes the identity of a normalized binding for edits and lookups.
 *
 * @param binding - The normalized binding.
 * @return The serialized binding identity, excluding priority.
 * @internal
 */

export function bindingKey(binding: Binding): string {

	return JSON.stringify({ ...binding, priority: undefined });

}
