import { PointerButton } from "../../inputs/enums/PointerButton.js";

/**
 * A pressed pointer's button and last position.
 *
 * @internal
 */

export class PointerPosition {

	/**
	 * The button from the original press.
	 */

	readonly button: PointerButton;

	/**
	 * Whether the original press came from a mouse.
	 */

	readonly isMouse: boolean;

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
	 * Other pointers use viewport coordinates in CSS pixels.
	 *
	 * @param event - The pointer press.
	 */

	constructor(event: PointerEvent) {

		this.button = event.button;
		this.isMouse = event.pointerType === "mouse";
		this.x = this.isMouse ? event.screenX : event.clientX;
		this.y = this.isMouse ? event.screenY : event.clientY;

	}

}
