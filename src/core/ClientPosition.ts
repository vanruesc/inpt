/**
 * A position in viewport CSS pixels.
 *
 * @internal
 */

export interface ClientPosition {

	/**
	 * The horizontal position.
	 */

	readonly clientX: number;

	/**
	 * The vertical position.
	 */

	readonly clientY: number;

}

/**
 * Returns the distance between two pointer positions in CSS pixels.
 *
 * @param a - The first position.
 * @param b - The second position.
 * @return The distance.
 * @internal
 */

export function distance(a: ClientPosition, b: ClientPosition): number {

	return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

}
