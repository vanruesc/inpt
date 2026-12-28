/**
 * An exclusive action waiting for a possible higher gesture count.
 *
 * @internal
 */

export interface PendingGesture {

	/**
	 * The action to fire if the wait expires.
	 */

	action: string;

	/**
	 * The number of simultaneous contacts in the gesture.
	 */

	pointers: number;

	/**
	 * The timer for the pending action.
	 */

	timer: ReturnType<typeof setTimeout>;

}
