/**
 * A pressed pointer's button and last position.
 *
 * @internal
 */

export class PointerPosition {

	/**
	 * The button from the original press.
	 */

	readonly button: number;

	/**
	 * The native pointer type.
	 */

	readonly type: string;

	/**
	 * The last horizontal position.
	 */

	x: number;

	/**
	 * The last vertical position.
	 */

	y: number;

	/**
	 * Records the initial position. Mouse positions use screen coordinates for movement fallback.
	 * Touch and pen positions use viewport coordinates in CSS pixels.
	 *
	 * @param event - The pointer press.
	 */

	constructor(event: PointerEvent) {

		this.button = event.button;
		this.type = event.pointerType;
		this.x = this.type === "mouse" ? event.screenX : event.clientX;
		this.y = this.type === "mouse" ? event.screenY : event.clientY;

	}

}
