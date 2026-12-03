/**
 * An exclusive gesture waiting for a possible higher count.
 *
 * @internal
 */

export interface PendingGesture {

	/**
	 * The action to fire if the wait expires.
	 */

	action: string;

	/**
	 * The timer for the pending action.
	 */

	timer: ReturnType<typeof setTimeout>;

}
