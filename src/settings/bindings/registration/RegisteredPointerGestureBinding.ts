import type { PinchBinding } from "../PinchBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import type { RotateBinding } from "../RotateBinding.js";

/**
 * A held pointer gesture with validated pointer bounds.
 *
 * @internal
 */

export abstract class RegisteredPointerGestureBinding extends RegisteredBinding {

	/**
	 * Prepares a gesture declaration and validates both pointer bounds.
	 *
	 * @param binding - The pinch or rotate declaration.
	 * @throws {RangeError} If either pointer bound is invalid.
	 */

	protected constructor(binding: PinchBinding | RotateBinding) {

		const { action, kind, maxPointers, priority } = binding;
		const minPointers = binding.minPointers ?? 2;

		if(!Number.isSafeInteger(minPointers) || minPointers < 2) {

			throw new RangeError(`${kind} requires an integer minPointers of at least 2`);

		}

		const pointerBounds: { minPointers: number; maxPointers?: number } = { minPointers };

		if(maxPointers !== undefined) {

			if(!Number.isSafeInteger(maxPointers) || maxPointers < minPointers) {

				throw new RangeError(`${kind} requires an integer maxPointers of at least ${minPointers}`);

			}

			pointerBounds.maxPointers = maxPointers;

		}

		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, ...pointerBounds, requires, priority }, {
			primary: kind,
			pointerCount: minPointers,
			maxPointers
		});

	}

}
