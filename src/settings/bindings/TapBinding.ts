import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on a completed touch or pen tap.
 *
 * A tap completes when the last contact lifts. All contacts must land before the first release.
 * Overlapping contacts cancel pending single-contact taps, and mixing touch and pen interrupts tap recognition.
 * See {@link PointerSettings#tapMaxDuration} and {@link PointerSettings#tapMaxDistance}.
 *
 * @group Settings
 */

export interface TapBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "tap";

	/**
	 * The number of consecutive taps with the same contact count.
	 * Consecutive taps must meet the configured time and release centroid limits.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * The exact number of overlapping touch contacts. Pen taps use one contact.
	 *
	 * @defaultValue 1
	 */

	readonly pointers?: number;

	/**
	 * Uses {@link PointerSettings#multiClickInterval} to wait for a higher tap count with the same contact count.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the tap completes.
	 */

	readonly requires?: readonly Input[];

}
