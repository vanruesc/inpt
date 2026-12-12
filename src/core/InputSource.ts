import type { InputManager } from "./InputManager.js";

/**
 * An input source installed on an input manager. Use one instance per manager.
 *
 * @group Core
 */

export abstract class InputSource {

	/**
	 * Starts receiving input for an enabled manager.
	 *
	 * @param manager - The manager receiving input.
	 */

	abstract attach(manager: InputManager): void;

	/**
	 * Stops receiving input. The source can be attached again afterward.
	 */

	abstract detach(): void;

}
