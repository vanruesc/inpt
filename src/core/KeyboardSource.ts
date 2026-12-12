import type { InputManager } from "./InputManager.js";
import { InputSource } from "./InputSource.js";

/**
 * Listens for key presses and releases in the target's owner document.
 *
 * @group Core
 */

export class KeyboardSource extends InputSource {

	/**
	 * The attached manager and DOM listener.
	 */

	private manager: InputManager | null;

	/**
	 * The document receiving key events.
	 */

	private document: Document | null;

	/**
	 * Constructs a new keyboard source.
	 */

	constructor() {

		super();

		this.manager = null;
		this.document = null;

	}

	/**
	 * Subscribes to keyboard events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 */

	override attach(manager: InputManager): void {

		const document = manager.domElement?.ownerDocument ?? null;

		if(document !== null) {

			this.manager = manager;
			this.document = document;
			document.addEventListener("keydown", manager);
			document.addEventListener("keyup", manager);

		}

	}

	/**
	 * Removes keyboard listeners.
	 */

	override detach(): void {

		const { document, manager } = this;

		if(document !== null && manager !== null) {

			document.removeEventListener("keydown", manager);
			document.removeEventListener("keyup", manager);
			this.document = null;
			this.manager = null;

		}

	}

}
