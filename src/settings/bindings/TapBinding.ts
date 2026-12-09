import { ClickTapBindingBase, getClickTapOptions } from "./ClickTapBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Triggers on a completed touch or pen tap.
 *
 * A tap completes when the last contact lifts. All contacts must land before the first release.
 * Overlapping contacts cancel pending single-contact taps, and mixing touch and pen interrupts tap recognition.
 * See {@link PointerSettings#tapMaxDuration} and {@link PointerSettings#tapMaxDistance}.
 *
 * Consecutive taps must have the same contact count and satisfy the time and release centroid limits in
 * {@link PointerSettings#multiClickInterval} and {@link PointerSettings#tapMaxDistance}.
 *
 * @group Settings
 */

export interface TapBinding extends ClickTapBindingBase<"tap"> {

	/**
	 * The exact number of overlapping touch contacts. Pen taps use one contact.
	 *
	 * @defaultValue 1
	 */

	readonly pointers?: number;

}

/**
 * A tap binding with a validated contact count.
 *
 * @internal
 */

export class RegisteredTapBinding extends RegisteredBinding {

	/**
	 * Prepares a tap declaration for matching.
	 *
	 * @param binding - The tap declaration.
	 * @throws {RangeError} If the contact count is invalid.
	 */

	constructor(binding: TapBinding) {

		const { action, kind, pointers = 1, priority } = binding;

		if(!Number.isSafeInteger(pointers) || pointers < 1) {

			throw new RangeError("tap requires a positive integer pointer count");

		}

		const { count, exclusive } = getClickTapOptions(binding);
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, count, pointers, exclusive, requires, priority });

	}

}
