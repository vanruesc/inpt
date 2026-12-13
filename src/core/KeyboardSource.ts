import { KeyCode } from "./enums/KeyCode.js";
import type { InputManager } from "./InputManager.js";
import { InputSource } from "./InputSource.js";

/**
 * Listens for key presses and releases in the target's owner document.
 *
 * @group Core
 */

export class KeyboardSource extends InputSource {

	/**
	 * The manager receiving key transitions.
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

		if(document !== null && manager.isPrimaryDOMSource(this)) {

			this.manager = manager;
			this.document = document;
			document.addEventListener("keydown", this);
			document.addEventListener("keyup", this);

		}

	}

	/**
	 * Removes keyboard listeners.
	 */

	override detach(): void {

		const { document } = this;

		if(document !== null) {

			document.removeEventListener("keydown", this);
			document.removeEventListener("keyup", this);
			this.document = null;
			this.manager = null;

		}

	}

	/**
	 * Forwards fresh key presses and key releases to the manager.
	 *
	 * @param event - The native keyboard event.
	 * @internal
	 */

	handleEvent(event: KeyboardEvent): void {

		const input = event.code as KeyCode;

		if(event.type === "keyup") {

			this.manager?.releaseInput(input, null, event);

		} else if(event.type === "keydown" && !event.repeat) {

			this.manager?.pressInput(input, event.timeStamp, null, event);

		}

	}

}
