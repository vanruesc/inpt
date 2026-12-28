import { EventTarget } from "synthetic-event";
import type { InputSourceEventMap } from "./InputSourceEventMap.js";
import type { InputSourceManager } from "./InputSourceManager.js";

/**
 * An event target for input samples. Use one instance per manager.
 *
 * @see {@link InputSourceEventMap}
 * @group Input Sources
 */

export abstract class InputSource extends EventTarget<InputSourceEventMap> {

	/**
	 * Called after the manager subscribes to this source's input events.
	 *
	 * Override to start source-specific input handling.
	 *
	 * @param manager - The manager receiving input.
	 * @param target - The DOM target assigned to this source, if any.
	 */

	attach(manager: InputSourceManager, target?: HTMLElement | null): void {}

	/**
	 * Called after the manager unsubscribes from this source's input events.
	 * Release attachment resources and stop pending input callbacks before the source can attach again.
	 *
	 * Override to stop source-specific input handling.
	 */

	detach(): void {}

	/**
	 * Receives the page's visibility before {@link attach} and whenever it changes while attached.
	 *
	 * Override this method if the source needs to react to visibility changes.
	 *
	 * @param hidden - Whether the page is hidden. False when the manager has no document.
	 */

	setPageHidden?(hidden: boolean): void;

	/**
	 * Clears source-owned input as part of a manager reset.
	 */

	resetInputState?(): void;

}
