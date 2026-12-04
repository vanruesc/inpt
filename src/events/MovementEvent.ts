import { Event } from "synthetic-event";

/**
 * A movement event.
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
	 * The position change along the X-axis. Multi-pointer gestures report centroid movement.
	 */

	deltaX: number;

	/**
	 * The position change along the Y-axis. Multi-pointer gestures report centroid movement.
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
	 * The horizontal center of eligible pointers in viewport CSS pixels, available on eligible non-mouse moves.
	 */

	centroidX?: number;

	/**
	 * The vertical center of eligible pointers in viewport CSS pixels, available on eligible non-mouse moves.
	 */

	centroidY?: number;

	/**
	 * The multiplicative change in mean pointer distance, available with at least two non-mouse pointers.
	 */

	scale?: number;

	/**
	 * The signed change in angle in radians, available with at least three non-mouse pointers.
	 * Clockwise rotation is positive.
	 */

	rotation?: number;

}
