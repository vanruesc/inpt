import type { InputManager } from "./InputManager.js";
import { InputSource } from "./InputSource.js";

/**
 * Listens for mouse, touch, pen and wheel input.
 *
 * @group Core
 */

export class PointerSource extends InputSource {

	/**
	 * The attached manager and DOM listener.
	 */

	private manager: InputManager | null;

	/**
	 * The element receiving pointer events.
	 */

	private element: HTMLElement | null;

	/**
	 * The target's original inline touch-action.
	 */

	private touchAction: string;

	/**
	 * Constructs a new pointer source.
	 */

	constructor() {

		super();

		this.manager = null;
		this.element = null;
		this.touchAction = "";

	}

	/**
	 * Subscribes to pointer events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 */

	override attach(manager: InputManager): void {

		const element = manager.domElement;

		if(element === null) {

			return;

		}

		this.manager = manager;
		this.element = element;
		this.touchAction = element.style.touchAction;
		element.style.touchAction = "none";

		element.addEventListener("pointerdown", manager);
		element.addEventListener("pointercancel", manager);
		element.addEventListener("lostpointercapture", manager);
		element.addEventListener("mousedown", manager);
		element.addEventListener("click", manager);
		element.addEventListener("contextmenu", manager);
		element.addEventListener("pointermove", manager, { passive: true });
		element.addEventListener("wheel", manager, { passive: false });

		const document = element.ownerDocument;
		document.addEventListener("pointerup", manager);
		document.addEventListener("mouseup", manager);
		document.addEventListener("pointerlockchange", manager);

	}

	/**
	 * Removes pointer listeners and restores the target's touch-action.
	 */

	override detach(): void {

		const { element, manager } = this;

		if(element === null || manager === null) {

			return;

		}

		element.style.touchAction = this.touchAction;
		element.removeEventListener("pointerdown", manager);
		element.removeEventListener("pointercancel", manager);
		element.removeEventListener("lostpointercapture", manager);
		element.removeEventListener("mousedown", manager);
		element.removeEventListener("click", manager);
		element.removeEventListener("contextmenu", manager);
		element.removeEventListener("pointermove", manager);
		element.removeEventListener("wheel", manager);

		const document = element.ownerDocument;
		document.removeEventListener("pointerup", manager);
		document.removeEventListener("mouseup", manager);
		document.removeEventListener("pointerlockchange", manager);

		this.element = null;
		this.manager = null;

	}

}
