/**
 * A matching click or tap trigger.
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
