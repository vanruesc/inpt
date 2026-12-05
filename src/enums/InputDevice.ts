/**
 * Identifies the device that reports an input transition.
 *
 * @internal
 */

export enum InputDevice {

	/**
	 * A keyboard key.
	 */

	KEY = "key",

	/**
	 * A mouse button.
	 */

	MOUSE = "mouse",

	/**
	 * A touch contact.
	 */

	TOUCH = "touch",

	/**
	 * A pen contact.
	 */

	PEN = "pen",

	/**
	 * A pointer with another or unspecified type.
	 */

	POINTER = "pointer",

	/**
	 * A controller input.
	 */

	CONTROLLER = "controller"

}

/**
 * Devices that report pointer buttons.
 *
 * @internal
 */

export type PointerDevice = InputDevice.MOUSE | InputDevice.TOUCH | InputDevice.PEN | InputDevice.POINTER;

/**
 * Resolves the device reported by a native pointer event.
 *
 * @param pointerType - The browser's pointer type string.
 * @return The device, including a fallback for other pointer types.
 * @internal
 */

export function getPointerDevice(pointerType: string): PointerDevice {

	switch(pointerType) {

		case "mouse":
			return InputDevice.MOUSE;

		case "touch":
			return InputDevice.TOUCH;

		case "pen":
			return InputDevice.PEN;

		default:
			return InputDevice.POINTER;

	}

}
