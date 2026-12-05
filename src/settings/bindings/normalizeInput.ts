import { Input } from "../../core/Input.js";
import { BindingInput } from "./BindingInput.js";

/**
 * Copies and normalizes a set of held requirements for comparison.
 *
 * Pointer buttons and key codes use the lexicographic order of their string representations,
 * so registration and lookup produce the same key regardless of requirement order.
 *
 * @param inputs - The required inputs.
 * @return The unique requirements in a consistent order.
 */

function normalizeRequirements(inputs: readonly Input[] = []): Input[] {

	return [...new Set(inputs)].sort();

}

/**
 * Copies a descriptor into a consistent form for registration and lookup.
 *
 * @param input - The descriptor.
 * @return The normalized descriptor.
 * @internal
 */

export function normalizeInput(input: BindingInput): BindingInput {

	switch(input.type) {

		case "input":
			return { type: "input", input: input.input };

		case "chord":
			return { type: "chord", primary: input.primary, requires: normalizeRequirements(input.requires) };

		case "hold":
			return { type: "hold", inputs: [...input.inputs] };

		case "pinch":
		case "rotate": {

			const minimum = input.type === "pinch" ? 2 : 3;
			const pointers = input.pointers ?? minimum;
			const { maxPointers } = input;

			if(!Number.isSafeInteger(pointers) || pointers < minimum) {

				throw new RangeError(`${input.type} requires an integer pointer count of at least ${minimum}`);

			}

			if(maxPointers !== undefined && (!Number.isSafeInteger(maxPointers) || maxPointers < pointers)) {

				throw new RangeError(`${input.type} requires an integer maxPointers of at least ${pointers}`);

			}

			return {
				type: input.type,
				pointers,
				...(maxPointers === undefined ? {} : { maxPointers }),
				requires: normalizeRequirements(input.requires)
			};

		}

		case "trigger":
			switch(input.event) {

				case "press":
					return {
						type: "trigger", event: "press", input: input.input, requires: normalizeRequirements(input.requires)
					};

				case "sequence":
					return { type: "trigger", event: "sequence", inputs: [...input.inputs], maxGap: input.maxGap ?? 1000 };

				case "wheel":
					return {
						type: "trigger", event: "wheel", rotation: input.rotation, requires: normalizeRequirements(input.requires)
					};

				case "click":
				case "tap": {

					const { pointers = 1 } = input;

					if(input.event === "tap" && (!Number.isSafeInteger(pointers) || pointers < 1)) {

						throw new RangeError("tap requires a positive integer pointer count");

					}

					return {
						type: "trigger",
						event: input.event,
						count: input.count ?? 1,
						...(input.event === "tap" ? { pointers } : {}),
						exclusive: input.exclusive ?? false,
						requires: normalizeRequirements(input.requires)
					};

				}

			}

	}

	throw new TypeError("Invalid binding descriptor");

}
