import { ClickTapBindingBase } from "./ClickTapBindingBase.js";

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

export interface TapBinding extends ClickTapBindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "tap";

	/**
	 * The exact number of overlapping touch contacts. Pen taps use one contact.
	 *
	 * @defaultValue 1
	 */

	readonly pointers?: number;

}
