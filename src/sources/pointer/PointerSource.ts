import type { ContextMenuInputEvent } from "../../events/ContextMenuInputEvent.js";
import type { DigitalInputEvent } from "../../events/DigitalInputEvent.js";
import { MovementEvent } from "../../events/MovementEvent.js";
import type { PointerStateEvent } from "../../events/PointerStateEvent.js";
import type { WheelInputEvent } from "../../events/WheelInputEvent.js";
import { PointerButton } from "../../inputs/enums/PointerButton.js";
import type { PointerSettings } from "../../settings/PointerSettings.js";
import { InputSource } from "../InputSource.js";
import type { InputSourceManager } from "../InputSourceManager.js";
import { PointerGestures } from "./PointerGestures.js";
import { PointerLock } from "./PointerLock.js";
import { PointerMovement } from "./PointerMovement.js";

/**
 * The resources associated with one attached pointer target.
 */

interface PointerAttachment {

	/**
	 * The pointer settings for this attachment.
	 */

	readonly settings: PointerSettings;

	/**
	 * The element receiving pointer events.
	 */

	readonly element: HTMLElement;

	/**
	 * The target's original inline touch-action.
	 */

	readonly touchAction: string;

	/**
	 * Recognizes native clicks and taps.
	 */

	readonly gestures: PointerGestures;

}

/**
 * Listens for mouse, touch, pen and wheel input.
 *
 * @group Input Sources
 */

export class PointerSource extends InputSource {

	/**
	 * The attached target and its resources.
	 */

	private attachment: PointerAttachment | null;

	/**
	 * The active pointers and their movement references.
	 */

	private readonly movement: PointerMovement;

	/**
	 * The contacts holding each button. The mouse uses `null` because it reports buttons separately from contacts.
	 */

	private readonly buttonContacts: Map<PointerButton, Set<number | null>>;

	/**
	 * The pointer lock handler.
	 */

	private readonly pointerLock: PointerLock;

	/**
	 * The reusable pointer movement event.
	 */

	private readonly movementEvent: MovementEvent;

	/**
	 * Constructs a new pointer source.
	 */

	constructor() {

		super();

		this.attachment = null;
		this.movement = new PointerMovement();
		this.buttonContacts = new Map();
		this.pointerLock = new PointerLock(this);

		this.movementEvent = {
			type: "move",
			pointerCount: 0,
			gesturePointerCount: 0,
			deltaX: 0,
			deltaY: 0,
			x: 0,
			y: 0
		};

	}

	/**
	 * Subscribes to pointer events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 * @param element - The DOM element assigned to this source.
	 */

	override attach(manager: InputSourceManager, element = manager.domElement): void {

		if(element === null) {

			return;

		}

		const { pointer } = manager.settings;
		this.attachment = {
			settings: pointer,
			element,
			touchAction: element.style.touchAction,
			gestures: new PointerGestures(pointer)
		};

		element.style.touchAction = "none";
		this.movement.setLocked(this.pointerLock.locked);

		element.addEventListener("pointerdown", this);
		element.addEventListener("pointercancel", this);
		element.addEventListener("lostpointercapture", this);
		element.addEventListener("mousedown", this);
		element.addEventListener("click", this);
		element.addEventListener("contextmenu", this);
		element.addEventListener("pointermove", this, { passive: true });
		element.addEventListener("wheel", this, { passive: false });

		const document = element.ownerDocument;
		document.addEventListener("pointerup", this);
		document.addEventListener("mouseup", this);
		document.addEventListener("pointerlockchange", this);

	}

	/**
	 * Removes pointer listeners and clears pointer state on the original target.
	 */

	override detach(): void {

		const { attachment } = this;

		if(attachment === null) {

			return;

		}

		const { element, touchAction } = attachment;
		element.style.touchAction = touchAction;
		element.removeEventListener("pointerdown", this);
		element.removeEventListener("pointercancel", this);
		element.removeEventListener("lostpointercapture", this);
		element.removeEventListener("mousedown", this);
		element.removeEventListener("click", this);
		element.removeEventListener("contextmenu", this);
		element.removeEventListener("pointermove", this);
		element.removeEventListener("wheel", this);

		const document = element.ownerDocument;
		document.removeEventListener("pointerup", this);
		document.removeEventListener("mouseup", this);
		document.removeEventListener("pointerlockchange", this);

		this.attachment = null;
		this.clearPointerState(attachment);
		this.dispatchEvent({ type: "cancel" });

	}

	/**
	 * The attached target, used to identify current and late pointer lock requests.
	 *
	 * @internal
	 */

	get domElement(): HTMLElement | null {

		return this.attachment?.element ?? null;

	}

	/**
	 * Reports a logical mouse release, including after a failed pointer lock request.
	 *
	 * @param button - The mouse button no longer held.
	 * @internal
	 */

	releasePointerButton(button: PointerButton): void {

		if(this.trackRelease(button, null)) {

			this.dispatchEvent({ type: "release", input: button });

		}

	}

	/**
	 * Adds a contact to the group holding a button.
	 *
	 * @param button - The button being pressed.
	 * @param contact - The touch or pen contact ID, or `null` for the mouse.
	 * @return Whether this is the source's first contact for the button.
	 */

	private trackPress(button: PointerButton, contact: number | null): boolean {

		const contacts = this.buttonContacts.get(button);

		if(contacts !== undefined) {

			contacts.add(contact);
			return false;

		}

		this.buttonContacts.set(button, new Set([contact]));
		return true;

	}

	/**
	 * Removes a contact from the group holding a button.
	 *
	 * @param button - The button being released.
	 * @param contact - The touch or pen contact ID, or `null` for the mouse.
	 * @return Whether this was the last contact holding the button.
	 */

	private trackRelease(button: PointerButton, contact: number | null): boolean {

		const contacts = this.buttonContacts.get(button);

		if(contacts === undefined || !contacts.delete(contact) || contacts.size > 0) {

			return false;

		}

		this.buttonContacts.delete(button);
		return true;

	}

	/**
	 * Cancels unfinished clicks and taps while keeping contacts, capture, and pointer lock active.
	 *
	 * @internal
	 */

	clearGestures(): void {

		this.attachment?.gestures.clear();

	}

	/**
	 * Clears contacts, capture, pointer lock and pending gestures during a manager reset.
	 *
	 * @internal
	 */

	override resetInputState(): void {

		const attachment = this.attachment;

		if(attachment !== null) {

			this.clearPointerState(attachment);

		}

	}

	/**
	 * Clears local state before releasing the browser's capture and lock.
	 *
	 * @param attachment - The target that acquired capture or pointer lock.
	 */

	private clearPointerState({ element, gestures }: PointerAttachment): void {

		const pointerIds = Array.from(this.movement.ids());

		// Native capture and lock changes can arrive while resetting the source.
		this.buttonContacts.clear();
		this.movement.clear();
		gestures.clear();
		this.pointerLock.clear(element);

		for(const id of pointerIds) {

			if(element.hasPointerCapture?.(id) === true) {

				element.releasePointerCapture(id);

			}

		}

	}

	/**
	 * Updates gesture eligibility on lock changes and resets after unexpected lock loss.
	 *
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerLockChange({ gestures }: PointerAttachment): void {

		const locked = this.pointerLock.locked;
		this.movement.setLocked(locked);

		if(this.pointerLock.lost) {

			this.dispatchEvent({ type: "reset" });
			return;

		}

		if(locked) {

			gestures.cancelTaps();

		}

		this.dispatchEvent({
			type: "pointerstate",
			count: this.movement.gesturePointerCount,
			tap: null,
			cancelTaps: locked ? 0 : null
		});

	}

	/**
	 * Handles native mouse presses, including additional buttons on an active pointer.
	 *
	 * @param event - The native mouse press.
	 * @param attachment - The current pointer attachment.
	 */

	private onMouseDown(event: MouseEvent, attachment: PointerAttachment): void {

		const { settings, gestures } = attachment;
		const button = event.button as PointerButton;

		if(button === PointerButton.MAIN) {

			gestures.mouseDown();

		}

		this.pointerLock.press(button, settings.getLockBehavior(button));

		// A pointer lock request can synchronously change the active target.
		if(this.attachment === attachment && this.trackPress(button, null)) {

			const press: DigitalInputEvent<"press"> = { type: "press", input: button, timeStamp: event.timeStamp };
			this.dispatchEvent(press);

			if(press.handled === true) {

				event.preventDefault();

			}

		}

	}

	/**
	 * Handles native mouse releases, retaining a latched lock until pointer lock ends.
	 *
	 * @param event - The native mouse release.
	 */

	private onMouseUp(event: MouseEvent): void {

		const button = event.button as PointerButton;

		if(this.pointerLock.release(button)) {

			this.releasePointerButton(button);

		}

	}

	/**
	 * Starts movement tracking and captures pointers used without pointer lock.
	 *
	 * @param event - The native pointer press.
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerDown(event: PointerEvent, attachment: PointerAttachment): void {

		if(this.movement.has(event.pointerId)) {

			return;

		}

		const { settings, element, gestures } = attachment;
		const { button, isMouse } = this.movement.press(event);

		if(event.isTrusted && !this.pointerLock.locked && (!isMouse ||
			settings.getLockBehavior(button) === "none" ||
			!this.pointerLock.supported)) {

			element.setPointerCapture?.(event.pointerId);

		}

		// Prevent compatibility mouse events for touch and pen. Their click events are filtered separately.
		if(!isMouse && this.attachment === attachment) {

			event.preventDefault();

			const count = this.movement.gesturePointerCount;
			const cancelTaps = count > 0 ? gestures.pointerDown(event, count) : null;
			const pointerState: PointerStateEvent = { type: "pointerstate", count, tap: null, cancelTaps };

			if(this.trackPress(button, event.pointerId)) {

				this.dispatchEvent({ type: "press", input: button, timeStamp: event.timeStamp, pointerState });

			} else {

				this.dispatchEvent(pointerState);

			}

		}

	}

	/**
	 * Ends movement tracking and completes a possible tap.
	 *
	 * @param event - The native pointer release.
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerUp(event: PointerEvent, { gestures }: PointerAttachment): void {

		const press = this.movement.release(event.pointerId);

		if(press !== undefined && !press.isMouse) {

			const pointerState: PointerStateEvent = {
				type: "pointerstate",
				count: this.movement.gesturePointerCount,
				tap: gestures.pointerUp(event),
				cancelTaps: null
			};

			if(this.trackRelease(press.button, event.pointerId)) {

				this.dispatchEvent({ type: "release", input: press.button, pointerState });

			} else {

				this.dispatchEvent(pointerState);

			}

		}

	}

	/**
	 * Emits movement and matching gesture updates for captured or locked pointers and updates tap candidates.
	 *
	 * @param event - The native pointer movement.
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerMove(event: PointerEvent, { settings, gestures }: PointerAttachment): void {

		const pointers = this.movement;
		const locked = this.pointerLock.locked;

		if(!locked && !pointers.has(event.pointerId)) {

			return;

		}

		gestures.pointerMove(event);

		const movement = this.movementEvent;
		const gesture = pointers.move(event, movement);

		// Keep the movement reference current even while lock-hold suppresses events.
		if(locked && !this.pointerLock.movementAllowed) {

			return;

		}

		movement.deltaX *= settings.sensitivityX;
		movement.deltaY *= settings.sensitivityY;
		this.dispatchEvent({
			type: "pointermove",
			movement,
			scale: gesture?.scale ?? null,
			rotation: gesture?.rotation ?? null
		});

	}

	/**
	 * Resets input when a tracked pointer is interrupted.
	 *
	 * @param event - A pointer cancellation or capture loss.
	 */

	private onPointerInterrupted(event: PointerEvent): void {

		// Pointer lock can release capture while the input is still active.
		if(event.type === "lostpointercapture" && this.pointerLock.locked) {

			return;

		}

		// A browser can cancel each contact in turn after the first one has already reset input.
		if(this.movement.has(event.pointerId)) {

			this.dispatchEvent({ type: "reset" });

		}

	}

	/**
	 * Reports a native context menu request to the manager.
	 *
	 * @param event - The context menu event.
	 */

	private onContextMenu(event: MouseEvent): void {

		const input: ContextMenuInputEvent = { type: "contextmenu" };
		this.dispatchEvent(input);

		if(input.handled === true) {

			event.preventDefault();

		}

	}

	/**
	 * Reports raw wheel deltas and applies the manager's cancellation decision.
	 *
	 * @param event - The native wheel event.
	 */

	private onWheel(event: globalThis.WheelEvent): void {

		// Access the unit first so browsers with compatibility behavior report deltas in that unit.
		const { deltaMode, deltaX, deltaY } = event;
		const input: WheelInputEvent = { type: "wheel", deltaX, deltaY, deltaMode };
		this.dispatchEvent(input);

		if(input.handled === true) {

			event.preventDefault();

		}

	}

	/**
	 * Reports an eligible native click.
	 *
	 * @param event - The native click event.
	 * @param gestures - The current gesture recognizer.
	 */

	private onClick(event: MouseEvent, gestures: PointerGestures): void {

		const click = gestures.click(event);

		if(click !== null) {

			this.dispatchEvent(click);

			if(click.handled === true) {

				event.preventDefault();

			}

		}

	}

	/**
	 * Handles native events for the current pointer target.
	 *
	 * @param event - The native event.
	 * @internal
	 */

	handleEvent(event: globalThis.Event): void {

		const attachment = this.attachment;

		if(attachment === null) {

			return;

		}

		switch(event.type) {

			case "pointermove":
				this.onPointerMove(event as PointerEvent, attachment);
				break;

			case "mousedown":
				this.onMouseDown(event as MouseEvent, attachment);
				break;

			case "mouseup":
				this.onMouseUp(event as MouseEvent);
				break;

			case "pointerdown":
				this.onPointerDown(event as PointerEvent, attachment);
				break;

			case "pointerup":
				this.onPointerUp(event as PointerEvent, attachment);
				break;

			case "pointercancel":
			case "lostpointercapture":
				this.onPointerInterrupted(event as PointerEvent);
				break;

			case "pointerlockchange":
				this.onPointerLockChange(attachment);
				break;

			case "contextmenu":
				this.onContextMenu(event as MouseEvent);
				break;

			case "click":
				this.onClick(event as MouseEvent, attachment.gestures);
				break;

			case "wheel":
				this.onWheel(event as globalThis.WheelEvent);
				break;

		}

	}

}
