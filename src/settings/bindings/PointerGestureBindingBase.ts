import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";
import { PinchBinding } from "./PinchBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import { RotateBinding } from "./RotateBinding.js";

/**
 * Shared fields for pinch and rotate bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface PointerGestureBindingBase<TKind extends string = string> extends BindingBase<TKind> {

	/**
	 * The inclusive maximum number of non-mouse pointers, an integer at least as large as the minimum.
	 *
	 * Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}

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
	 * @param minimum - The lowest valid pointer count for the gesture.
	 * @throws {RangeError} If either pointer bound is invalid.
	 */

	protected constructor(binding: PinchBinding | RotateBinding, minimum: number) {

		const { action, kind, maxPointers, priority } = binding;
		const minPointers = binding.minPointers ?? minimum;

		if(!Number.isSafeInteger(minPointers) || minPointers < minimum) {

			throw new RangeError(`${kind} requires an integer minPointers of at least ${minimum}`);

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
