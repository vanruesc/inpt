import type { InputManager } from "../core/InputManager.js";
import { KeyCode } from "../inputs/enums/KeyCode.js";
import { InputSource } from "./InputSource.js";

/**
 * Listens for key presses and releases on the manager's DOM element and its focused descendants.
 * Make the element focusable, for example with `tabindex="0"`. Leaving the element's focus subtree resets input.
 *
 * @group Core
 */

export class KeyboardSource extends InputSource {

	/**
	 * The manager receiving key transitions.
	 */

	private manager: InputManager | null;

	/**
	 * The element receiving keyboard and focus events.
	 */

	private element: HTMLElement | null;

	/**
	 * Constructs a new keyboard source.
	 */

	constructor() {

		super();

		this.manager = null;
		this.element = null;

	}

	/**
	 * Subscribes to keyboard and focus events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 */

	override attach(manager: InputManager): void {

		const element = manager.domElement;

		if(element !== null && manager.isPrimaryDOMSource(this)) {

			this.manager = manager;
			this.element = element;
			element.addEventListener("keydown", this);
			element.addEventListener("keyup", this);
			element.addEventListener("focusout", this);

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
			this.manager = null;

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

			this.manager?.resetInputState();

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
		const input = keyEvent.code as KeyCode;

		if(event.type === "keyup") {

			this.manager?.releaseInput(input, null, keyEvent);

		} else if(event.type === "keydown" && !keyEvent.repeat) {

			this.manager?.pressInput(input, keyEvent.timeStamp, null, keyEvent);

		}

	}

}
