import type { DigitalInputEvent } from "../events/DigitalInputEvent.js";
import { KeyCode } from "../inputs/enums/KeyCode.js";
import { InputSource } from "./InputSource.js";
import type { InputSourceManager } from "./InputSourceManager.js";

/**
 * Listens for key presses and releases on the manager's DOM element and its focused descendants.
 * Make the element focusable, for example with `tabindex="0"`. Leaving the element's focus subtree resets input.
 *
 * @group Input Sources
 */

export class KeyboardSource extends InputSource {

	/**
	 * The element receiving keyboard and focus events.
	 */

	private element: HTMLElement | null;

	/**
	 * Constructs a new keyboard source.
	 */

	constructor() {

		super();

		this.element = null;

	}

	/**
	 * Subscribes to keyboard and focus events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 * @param target - The DOM element assigned to this source.
	 */

	override attach(manager: InputSourceManager, target = manager.domElement): void {

		if(target !== null) {

			this.element = target;
			target.addEventListener("keydown", this);
			target.addEventListener("keyup", this);
			target.addEventListener("focusout", this);

		}

	}

	/**
	 * Removes keyboard and focus listeners from the element they were attached to.
	 */

	override detach(): void {

		const { element } = this;

		if(element !== null) {

			element.removeEventListener("keydown", this);
			element.removeEventListener("keyup", this);
			element.removeEventListener("focusout", this);
			this.element = null;
			this.dispatchEvent({ type: "cancel" });

		}

	}

	/**
	 * Resets input when focus leaves the element and subsequent key releases may go elsewhere.
	 *
	 * @param event - The bubbling focus event from the element or a descendant.
	 */

	private onFocusOut(event: FocusEvent): void {

		const { element } = this;
		const next = event.relatedTarget as Node | null;

		// The manager already handles window blur.
		if(element !== null && element.ownerDocument.hasFocus() && !element.contains(next)) {

			this.dispatchEvent({ type: "reset" });

		}

	}

	/**
	 * Handles focus loss and forwards fresh key presses and key releases to the manager.
	 *
	 * @param event - The native keyboard or focus event.
	 * @internal
	 */

	handleEvent(event: KeyboardEvent | FocusEvent): void {

		if(event.type === "focusout") {

			this.onFocusOut(event as FocusEvent);
			return;

		}

		const keyEvent = event as KeyboardEvent;

		if(event.type === "keydown" && keyEvent.repeat) {

			return;

		}

		const input = keyEvent.code as KeyCode;
		const change: DigitalInputEvent = event.type === "keyup" ?
			{ type: "release", input } :
			{ type: "press", input, timeStamp: keyEvent.timeStamp };

		this.dispatchEvent(change);

		if(change.handled === true) {

			keyEvent.preventDefault();

		}

	}

}
