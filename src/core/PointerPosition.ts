import { getPointerDevice, InputDevice, PointerDevice } from "../enums/InputDevice.js";
import { PointerButton } from "../enums/PointerButton.js";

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
	 * The device that pressed the pointer.
	 */

	readonly device: PointerDevice;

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
		this.device = getPointerDevice(event.pointerType);
		this.x = this.device === InputDevice.MOUSE ? event.screenX : event.clientX;
		this.y = this.device === InputDevice.MOUSE ? event.screenY : event.clientY;

	}

}
