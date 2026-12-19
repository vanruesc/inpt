import type { InputManager } from "../core/InputManager.js";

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

	/**
	 * Receives the page's visibility before {@link attach} and whenever it changes while attached.
	 * Override this method if the source needs to react to visibility changes.
	 *
	 * @param hidden - Whether the page is hidden. False when the manager has no document.
	 */

	setPageHidden?(hidden: boolean): void;

	/**
	 * Clears source-owned input as part of a manager reset.
	 *
	 * @internal
	 */

	resetInputState?(): void;

}
