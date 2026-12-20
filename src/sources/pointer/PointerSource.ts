import type { InputManager } from "../../core/InputManager.js";
import { MovementEvent } from "../../events/MovementEvent.js";
import { RotateEvent } from "../../events/RotateEvent.js";
import { ScaleEvent } from "../../events/ScaleEvent.js";
import { PointerButton } from "../../inputs/enums/PointerButton.js";
import { InputSource } from "../InputSource.js";
import { PointerGestures } from "./PointerGestures.js";
import { PointerLock } from "./PointerLock.js";
import { PointerMovement } from "./PointerMovement.js";

/**
 * Identifies mouse button input, which has no contact ID.
 */

const mouseSource = Symbol("mouse");

/**
 * The resources associated with one attached pointer target.
 */

interface PointerAttachment {

	/**
	 * The manager receiving pointer input.
	 */

	readonly manager: InputManager;

	/**
	 * The element receiving pointer events.
	 */

	readonly element: HTMLElement;

	/**
	 * The target's original inline touch-action.
	 */

	readonly touchAction: string;

	/**
	 * Recognizes clicks and taps against the current manager's bindings.
	 */

	readonly gestures: PointerGestures;

}

/**
 * Listens for mouse, touch, pen and wheel input.
 *
 * @group Core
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
	 * The pointer lock handler.
	 */

	private readonly pointerLock: PointerLock;

	/**
	 * The reusable pointer movement event.
	 */

	private readonly movementEvent: MovementEvent;

	/**
	 * The reusable scale event.
	 */

	private readonly scaleEvent: ScaleEvent;

	/**
	 * The reusable rotation event.
	 */

	private readonly rotateEvent: RotateEvent;

	/**
	 * Constructs a new pointer source.
	 */

	constructor() {

		super();

		this.attachment = null;
		this.movement = new PointerMovement();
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

		this.scaleEvent = { type: "scale", action: "", scale: 1 };
		this.rotateEvent = { type: "rotate", action: "", rotation: 0 };

	}

	/**
	 * Subscribes to pointer events for the current target.
	 *
	 * @param manager - The manager receiving input.
	 */

	override attach(manager: InputManager): void {

		const element = manager.domElement;

		if(element === null || !manager.isPrimaryDOMSource(this)) {

			return;

		}

		this.attachment = {
			manager,
			element,
			touchAction: element.style.touchAction,
			gestures: new PointerGestures(manager)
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

		const attachment = this.attachment;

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
	 * The number of contacts eligible for gesture bindings.
	 *
	 * @internal
	 */

	get gesturePointerCount(): number {

		return this.movement.gesturePointerCount;

	}

	/**
	 * Reports a logical mouse release, including after a failed pointer lock request.
	 *
	 * @param button - The mouse button no longer held.
	 * @internal
	 */

	releasePointerButton(button: PointerButton): void {

		this.attachment?.manager.releaseInput(button, mouseSource);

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

	private onPointerLockChange({ manager, gestures }: PointerAttachment): void {

		const locked = this.pointerLock.locked;
		const changed = this.movement.setLocked(locked);

		if(this.pointerLock.lost) {

			manager.resetInputState();
			return;

		}

		if(locked) {

			gestures.cancelTaps();

		}

		if(changed) {

			manager.reconcileActions();

		}

	}

	/**
	 * Handles native mouse presses, including additional buttons on an active pointer.
	 *
	 * @param event - The native mouse press.
	 * @param attachment - The current pointer attachment.
	 */

	private onMouseDown(event: MouseEvent, { manager, gestures }: PointerAttachment): void {

		const button = event.button as PointerButton;

		if(button === PointerButton.MAIN) {

			gestures.mouseDown();

		}

		this.pointerLock.press(button, manager.settings.pointer.getLockBehavior(button));
		manager.pressInput(button, event.timeStamp, mouseSource, event);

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

	private onPointerDown(event: PointerEvent, { manager, element, gestures }: PointerAttachment): void {

		const { button, isMouse } = this.movement.press(event);

		if(event.isTrusted && !this.pointerLock.locked && (!isMouse ||
			manager.settings.pointer.getLockBehavior(button) === "none" ||
			!this.pointerLock.supported)) {

			element.setPointerCapture?.(event.pointerId);

		}

		// Prevent compatibility mouse events for touch and pen. Their click events are filtered separately.
		if(!isMouse) {

			event.preventDefault();

			const pointerCount = this.movement.gesturePointerCount;

			if(pointerCount > 0) {

				gestures.pointerDown(event, pointerCount);

			}

			manager.pressInput(button, event.timeStamp, event.pointerId);

		}

	}

	/**
	 * Ends movement tracking and completes a possible tap.
	 *
	 * @param event - The native pointer release.
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerUp(event: PointerEvent, { manager, gestures }: PointerAttachment): void {

		const press = this.movement.release(event.pointerId);

		if(press !== undefined && !press.isMouse) {

			const revision = manager.inputRevision;
			manager.releaseInput(press.button, event.pointerId);

			if(revision === manager.inputRevision) {

				gestures.pointerUp(event);

			}

		}

	}

	/**
	 * Emits movement and matching gesture updates for captured or locked pointers and updates tap candidates.
	 *
	 * @param event - The native pointer movement.
	 * @param attachment - The current pointer attachment.
	 */

	private onPointerMove(event: PointerEvent, { manager, gestures }: PointerAttachment): void {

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

		const scale = gesture?.scale ?? null;
		const rotation = gesture?.rotation ?? null;
		const reconciliation = manager.matchRevision;
		movement.deltaX *= manager.settings.pointer.sensitivityX;
		movement.deltaY *= manager.settings.pointer.sensitivityY;
		manager.dispatchEvent(movement);

		// A listener can reset input or change the matching bindings before the gesture events fire.
		if(gesture === undefined || reconciliation !== manager.matchRevision) {

			return;

		}

		const pinchAction = manager.getHeldAction("pinch");

		if(scale !== null && pinchAction !== undefined) {

			const scaleEvent = this.scaleEvent;
			scaleEvent.action = pinchAction;
			scaleEvent.scale = scale;
			manager.dispatchEvent(scaleEvent);

		}

		const rotateAction = manager.getHeldAction("rotate");

		if(rotation !== null && rotateAction !== undefined && reconciliation === manager.matchRevision) {

			const rotateEvent = this.rotateEvent;
			rotateEvent.action = rotateAction;
			rotateEvent.rotation = rotation;
			manager.dispatchEvent(rotateEvent);

		}

	}

	/**
	 * Resets input when a tracked pointer is interrupted.
	 *
	 * @param event - A pointer cancellation or capture loss.
	 * @param manager - The manager receiving input.
	 */

	private onPointerInterrupted(event: PointerEvent, manager: InputManager): void {

		// Pointer lock can release capture while the input is still active.
		if(event.type === "lostpointercapture" && this.pointerLock.locked) {

			return;

		}

		// A browser can cancel each contact in turn after the first one has already reset input.
		if(this.movement.has(event.pointerId)) {

			manager.resetInputState();

		}

	}

	/**
	 * Suppresses the native context menu if a binding uses the secondary button.
	 *
	 * @param event - The context menu event.
	 * @param manager - The manager receiving input.
	 */

	private onContextMenu(event: MouseEvent, manager: InputManager): void {

		if(manager.matchesContextMenu()) {

			event.preventDefault();

		}

	}

	/**
	 * Fires the distinct actions matched by both axes of a wheel event.
	 *
	 * @param event - The native wheel event.
	 * @param manager - The manager receiving input.
	 */

	private onWheel(event: globalThis.WheelEvent, manager: InputManager): void {

		// Access the unit first so browsers with compatibility behavior report deltas in that unit.
		const { deltaMode, deltaX, deltaY } = event;
		const vertical = deltaY === 0 ? undefined : manager.matchWheel(deltaY < 0 ? "up" : "down");
		const horizontal = deltaX === 0 ? undefined : manager.matchWheel(deltaX < 0 ? "left" : "right");

		if(vertical === undefined && horizontal === undefined) {

			return;

		}

		event.preventDefault();
		const revision = manager.inputRevision;

		if(vertical !== undefined) {

			manager.dispatchEvent({
				type: "wheel",
				action: vertical,
				deltaX: horizontal === vertical ? deltaX : 0,
				deltaY,
				deltaMode
			});

		}

		// A wheel listener can edit bindings or reset the manager during dispatch.
		if(horizontal !== undefined && horizontal !== vertical && revision === manager.inputRevision) {

			manager.dispatchEvent({ type: "wheel", action: horizontal, deltaX, deltaY: 0, deltaMode });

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

		if(attachment === null || !attachment.manager.enabled) {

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
				this.onPointerInterrupted(event as PointerEvent, attachment.manager);
				break;

			case "pointerlockchange":
				this.onPointerLockChange(attachment);
				break;

			case "contextmenu":
				this.onContextMenu(event as MouseEvent, attachment.manager);
				break;

			case "click":
				attachment.gestures.click(event as MouseEvent);
				break;

			case "wheel":
				this.onWheel(event as globalThis.WheelEvent, attachment.manager);
				break;

		}

	}

}
