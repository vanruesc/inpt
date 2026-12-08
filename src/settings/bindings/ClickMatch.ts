/**
 * The result of matching a click or tap binding.
 *
 * @internal
 */

export interface ClickMatch {

	/**
	 * The matching action.
	 */

	action: string;

	/**
	 * Whether to wait for a higher count.
	 */

	defer: boolean;

}
