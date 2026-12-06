import { Event } from "synthetic-event";

/**
 * Movement of a tracked or locked pointer.
 *
 * For multi-pointer gestures, movement deltas track the centroid. Adding or removing an eligible pointer
 * rebases the deltas so panning stays smooth. Pointer sensitivity scales both deltas.
 *
 * Centroid coordinates use viewport CSS pixels and include single-contact movement.
 * Mouse moves and pointer lock leave both coordinates undefined.
 *
 * @group Events
 */

export interface MovementEvent extends Event<"move"> {

	/**
	 * The number of active pointers.
	 */

	pointerCount: number;

	/**
	 * The number of active non-mouse pointers eligible for gestures. Zero during pointer lock.
	 */

	gesturePointerCount: number;

	/**
	 * The horizontal movement delta.
	 */

	deltaX: number;

	/**
	 * The vertical movement delta.
	 */

	deltaY: number;

	/**
	 * The position on the X-axis.
	 */

	x: number;

	/**
	 * The position on the Y-axis.
	 */

	y: number;

	/**
	 * The horizontal centroid on an eligible non-mouse move.
	 */

	centroidX?: number;

	/**
	 * The vertical centroid on an eligible non-mouse move.
	 */

	centroidY?: number;

	/**
	 * The ratio of current to previous mean pairwise distance, available when at least two eligible pointers
	 * define a usable distance.
	 */

	scale?: number;

	/**
	 * The signed change in angle in radians, positive clockwise. Available when at least three eligible pointers
	 * define a usable angle.
	 */

	rotation?: number;

}
