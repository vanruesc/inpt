import { Event, EventTarget } from "synthetic-event";
import { MovementEvent } from "../events/MovementEvent.js";
import { RotateEvent } from "../events/RotateEvent.js";
import { ScaleEvent } from "../events/ScaleEvent.js";
import { BindingPrimary } from "../settings/bindings/BindingPrimary.js";
import { RegisteredBinding } from "../settings/bindings/RegisteredBinding.js";
import { InputSettings } from "../settings/InputSettings.js";
import { Disposable } from "./Disposable.js";
import { KeyCode } from "./enums/KeyCode.js";
import { PointerButton } from "./enums/PointerButton.js";
import { InputManagerEventMap } from "./InputManagerEventMap.js";
import { InputSource } from "./InputSource.js";
import { InputState } from "./InputState.js";
import { PhysicalInput } from "./PhysicalInput.js";
import { PointerGestures } from "./PointerGestures.js";
import { PointerLock } from "./PointerLock.js";
import { SourceInput } from "./SourceInput.js";

/**
 * The source ID for mouse button events, which have no pointer ID.
 */

const mouseSource = -1;

/**
 * InputManager options.
 *
 * @group Core
 */

export interface InputManagerOptions {

	/**
	 * The input settings.
	 */

	settings?: InputSettings;

	/**
	 * The DOM element that acts as the primary event target.
	 */

	domElement?: HTMLElement | null;

}

/**
 * Matches keyboard, pointer, and input source controls against bindings and emits action and movement events.
 *
 * @see {@link InputManagerEventMap}
 * @group Core
 */

export class InputManager extends EventTarget<InputManagerEventMap> implements Disposable, EventListenerObject {

	/**
	 * @see {@link domElement}
	 */

	private _domElement: HTMLElement | null;

	/**
	 * @see {@link enabled}
	 */

	private _enabled: boolean;

	/**
	 * The held inputs and sequence progress.
	 *
	 * @internal
	 */

	readonly inputState: InputState;

	/**
	 * The click and tap recognizer.
	 */

	private readonly gestures: PointerGestures;

	/**
	 * The pointer lock handler.
	 */

	private readonly pointerLock: PointerLock;

	/**
	 * The actions that have been activated.
	 */

	private readonly activeActions: Set<string>;

	/**
	 * Reused during held binding matching.
	 */

	private readonly heldMatches: Map<BindingPrimary, RegisteredBinding>;

	/**
	 * Reused when reconciling the matching actions.
	 */

	private readonly matchedActions: Set<string>;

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
	 * Changes when a listener resets inputs during action dispatch.
	 */

	private revision: number;

	/**
	 * Changes when a reset or a newer reconciliation invalidates the current matches.
	 */

	private reconciliation: number;

	/**
	 * The settings.
	 */

	readonly settings: InputSettings;

	/**
	 * Constructs a new input manager.
	 *
	 * @param options - The options.
	 */

	constructor({ settings = new InputSettings(), domElement = null }: InputManagerOptions = {}) {

		super();

		this._domElement = null;
		this._enabled = false;

		this.settings = settings;
		this.inputState = new InputState();
		this.activeActions = new Set();
		this.heldMatches = new Map();
		this.matchedActions = new Set();
		this.revision = 0;
		this.reconciliation = 0;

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

		this.gestures = new PointerGestures(this);
		this.pointerLock = new PointerLock(this);

		this.domElement = domElement;
		this.enabled = true;

	}

	/**
	 * A DOM element that acts as the primary event target.
	 */

	get domElement(): HTMLElement | null {

		return this._domElement;

	}

	set domElement(value: HTMLElement | null) {

		if(value === this._domElement) {

			return;

		}

		this.removeEventListeners();

		if(this.enabled && this._domElement !== null) {

			this.resetInputState();

		}

		this._domElement = value;

		if(this.enabled) {

			this.addEventListeners();

		}

	}

	/**
	 * Determines whether DOM and input source transitions can trigger actions.
	 */

	get enabled(): boolean {

		return this._enabled;

	}

	set enabled(value: boolean) {

		if(value === this.enabled) {

			return;

		}

		this._enabled = value;

		if(value) {

			this.settings.bindings.addEventListener("change", this);
			this.addEventListeners();

		} else {

			this.settings.bindings.removeEventListener("change", this);
			this.removeEventListeners();
			this.resetInputState();

		}

	}

	/**
	 * Indicates whether the pointer is currently locked to this element.
	 * Pinch and rotation bindings are suspended while the pointer is locked.
	 */

	get pointerLocked(): boolean {

		return this.pointerLock.locked;

	}

	/**
	 * Creates a handle for a digital input device. Sources with the same namespace can report the same controls.
	 * Bindings refer to a control by combining the namespace and name with a colon.
	 * A source can continue reporting its physical state while the manager is disabled.
	 *
	 * @param namespace - A nonempty name without colons.
	 * @return The handle used to report the device's input and disconnection.
	 * @throws {TypeError} If the namespace is empty or contains a colon.
	 */

	addInputSource(namespace: string): InputSource {

		return InputSource.create(this, namespace);

	}

	/**
	 * Handles a source control's physical press while the manager is enabled.
	 *
	 * @param input - The namespaced control.
	 * @param timeStamp - The press time in milliseconds.
	 * @param source - The source's runtime identity.
	 * @internal
	 */

	pressSourceInput(input: SourceInput, timeStamp: number, source: symbol): void {

		if(this.enabled) {

			this.pressInput(input, timeStamp, source);

		}

	}

	/**
	 * Handles a source control's physical release while the manager is enabled.
	 *
	 * @param input - The namespaced control.
	 * @param source - The source's runtime identity.
	 * @internal
	 */

	releaseSourceInput(input: SourceInput, source: symbol): void {

		if(this.enabled) {

			this.releaseInput(input, source);

		}

	}

	/**
	 * Clears an input source and reconciles any remaining held actions.
	 *
	 * @param source - The source's runtime identity.
	 * @param prefix - Its namespace with the separating colon.
	 * @param held - The controls that were held when the source was cleared.
	 * @internal
	 */

	resetSourceInputs(source: symbol, prefix: string, held: ReadonlySet<SourceInput>): void {

		if(this.inputState.resetSource(source, prefix, held)) {

			++this.revision;
			this.reconcileActions();

		}

	}

	/**
	 * Registers the DOM event listeners for the current element.
	 */

	private addEventListeners(): void {

		const element = this.domElement;

		if(element === null) {

			return;

		}

		const document = element.ownerDocument;
		this.inputState.pointerMovement.setLocked(this.pointerLocked);
		element.style.touchAction = "none";

		element.addEventListener("pointerdown", this);
		element.addEventListener("pointercancel", this);
		element.addEventListener("lostpointercapture", this);
		element.addEventListener("mousedown", this);
		element.addEventListener("click", this);
		element.addEventListener("contextmenu", this);
		element.addEventListener("pointermove", this, { passive: true });
		element.addEventListener("wheel", this, { passive: false });

		document.addEventListener("keydown", this);
		document.addEventListener("keyup", this);
		document.addEventListener("pointerup", this);
		document.addEventListener("mouseup", this);
		document.addEventListener("visibilitychange", this);
		document.addEventListener("pointerlockchange", this);
		document.defaultView?.addEventListener("blur", this);

	}

	/**
	 * Unregisters the DOM event listeners from the current element.
	 */

	private removeEventListeners(): void {

		const element = this.domElement;

		if(element === null) {

			return;

		}

		const document = element.ownerDocument;
		element.style.touchAction = "";

		element.removeEventListener("pointerdown", this);
		element.removeEventListener("pointercancel", this);
		element.removeEventListener("lostpointercapture", this);
		element.removeEventListener("mousedown", this);
		element.removeEventListener("click", this);
		element.removeEventListener("contextmenu", this);
		element.removeEventListener("pointermove", this);
		element.removeEventListener("wheel", this);

		document.removeEventListener("keydown", this);
		document.removeEventListener("keyup", this);
		document.removeEventListener("pointerup", this);
		document.removeEventListener("mouseup", this);
		document.removeEventListener("visibilitychange", this);
		document.removeEventListener("pointerlockchange", this);
		document.defaultView?.removeEventListener("blur", this);

	}

	/**
	 * Clears input and capture state, ends active actions, then emits one reset.
	 */

	private resetInputState(): void {

		++this.revision;
		++this.reconciliation;

		const pointerIds = Array.from(this.inputState.pointerMovement.ids());
		const actions = Array.from(this.activeActions);

		this.inputState.clear();
		this.gestures.clear();
		this.activeActions.clear();
		this.heldMatches.clear();
		this.matchedActions.clear();
		this.pointerLock.clear();

		for(const id of pointerIds) {

			if(this.domElement?.hasPointerCapture(id) === true) {

				this.domElement.releasePointerCapture(id);

			}

		}

		for(const action of actions) {

			this.dispatchEvent({ type: "deactivate", action });

		}

		this.dispatchEvent({ type: "reset" });

	}

	/**
	 * Emits a one-shot action.
	 *
	 * @param action - The triggered action.
	 * @internal
	 */

	trigger(action: string): void {

		this.dispatchEvent({ type: "trigger", action });

	}

	/**
	 * Applies the matching held actions, ending old actions before starting new ones.
	 *
	 * @param input - The pressed input, if any.
	 * @return Whether an action changed or the pressed input matched a binding.
	 */

	private reconcileActions(input?: PhysicalInput): boolean {

		const reconciliation = ++this.reconciliation;
		const matches = this.heldMatches;
		const actions = this.matchedActions;

		this.settings.bindings.matchHeld(this.inputState, matches);
		actions.clear();

		for(const binding of matches.values()) {

			actions.add(binding.definition.action);

		}

		let matched = input !== undefined && matches.has(input);

		// End old actions first. Update the active set before dispatch so listeners see the transition.
		for(const action of this.activeActions) {

			if(actions.has(action)) {

				continue;

			}

			this.activeActions.delete(action);
			this.dispatchEvent({ type: "deactivate", action });
			matched = true;

			// A listener can reset state or refill the reused match collections synchronously.
			if(reconciliation !== this.reconciliation) {

				return true;

			}

		}

		for(const action of actions) {

			if(this.activeActions.has(action)) {

				continue;

			}

			this.activeActions.add(action);
			this.dispatchEvent({ type: "activate", action });
			matched = true;

			if(reconciliation !== this.reconciliation) {

				return true;

			}

		}

		return matched;

	}

	/**
	 * Reconciles held actions and evaluates one-shot triggers for a fresh press.
	 *
	 * @param input - The pressed control.
	 * @param timeStamp - The press time in milliseconds.
	 * @param source - The pointer ID or device token, if applicable.
	 * @param preventDefault - Suppresses the native action when a DOM press matches.
	 */

	private pressInput(input: PhysicalInput, timeStamp: number, source?: number | symbol,
		preventDefault?: () => void): void {

		const pressed = this.inputState.press(input, source);

		// A second contact can change gesture matches while the logical button stays held.
		if(!pressed && (typeof source !== "number" || source === mouseSource)) {

			return;

		}

		const revision = this.revision;
		const bindings = this.settings.bindings;
		let trigger: string | undefined;

		if(pressed) {

			this.inputState.advanceSequences(bindings.sequenceBindings, input, timeStamp);
			trigger = bindings.matchPress(input, this.inputState);

		}

		if(this.reconcileActions(input) || trigger !== undefined) {

			if(preventDefault !== undefined) {

				preventDefault();

			}

		}

		if(trigger !== undefined && revision === this.revision) {

			this.trigger(trigger);

		}

	}

	/**
	 * Releases a pointer button and reconciles the remaining held actions.
	 *
	 * @param button - The released pointer button.
	 * @param pointerId - The source pointer for touch or pen releases.
	 * @internal
	 */

	releasePointerButton(button: PointerButton, pointerId?: number): void {

		if(this.inputState.release(button, pointerId ?? mouseSource) || pointerId !== undefined) {

			this.reconcileActions();

		}

	}

	/**
	 * Updates gesture eligibility on lock changes and resets after unexpected lock loss.
	 */

	private onPointerLockChange(): void {

		const locked = this.pointerLocked;
		const changed = this.inputState.pointerMovement.setLocked(locked);

		if(this.pointerLock.lost) {

			this.resetInputState();
			return;

		}

		if(locked) {

			this.gestures.cancelTaps();

		}

		if(changed) {

			this.reconcileActions();

		}

	}

	/**
	 * Handles native mouse presses, including additional buttons on an active pointer.
	 *
	 * @param event - The native mouse press.
	 */

	private onMouseDown(event: MouseEvent): void {

		const button = event.button as PointerButton;

		if(button === PointerButton.MAIN) {

			this.gestures.mouseDown();

		}

		this.pointerLock.press(button, this.settings.pointer.getLockBehavior(button));
		this.pressInput(button, event.timeStamp, mouseSource, () => event.preventDefault());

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
	 */

	private onPointerDown(event: PointerEvent): void {

		const { button, isMouse } = this.inputState.pointerMovement.press(event);

		if(event.isTrusted && !this.pointerLocked && (!isMouse ||
			this.settings.pointer.getLockBehavior(button) === "none" ||
			!this.pointerLock.supported)) {

			this.domElement?.setPointerCapture?.(event.pointerId);

		}

		// Prevent compatibility mouse events for touch and pen. Their click events are filtered separately.
		if(!isMouse) {

			event.preventDefault();

			const pointerCount = this.inputState.activePointerCount;

			if(pointerCount > 0) {

				this.gestures.pointerDown(event, pointerCount);

			}

			this.pressInput(button, event.timeStamp, event.pointerId);

		}

	}

	/**
	 * Ends movement tracking and completes a possible tap.
	 *
	 * @param event - The native pointer release.
	 */

	private onPointerUp(event: PointerEvent): void {

		const press = this.inputState.pointerMovement.release(event.pointerId);

		if(press !== undefined && !press.isMouse) {

			const revision = this.revision;
			this.releasePointerButton(press.button, event.pointerId);

			if(revision === this.revision) {

				this.gestures.pointerUp(event);

			}

		}

	}

	/**
	 * Emits movement and matching gesture updates for captured or locked pointers and updates tap candidates.
	 *
	 * @param event - The native pointer movement.
	 */

	private onPointerMove(event: PointerEvent): void {

		const pointers = this.inputState.pointerMovement;
		const locked = this.pointerLocked;

		if(!locked && !pointers.has(event.pointerId)) {

			return;

		}

		this.gestures.pointerMove(event);

		const movement = this.movementEvent;
		const gesture = pointers.move(event, movement);

		// Keep the movement reference current even while lock-hold suppresses events.
		if(locked && !this.pointerLock.movementAllowed) {

			return;

		}

		const scale = gesture?.scale ?? null;
		const rotation = gesture?.rotation ?? null;
		const reconciliation = this.reconciliation;
		movement.deltaX *= this.settings.pointer.sensitivityX;
		movement.deltaY *= this.settings.pointer.sensitivityY;
		this.dispatchEvent(movement);

		// A listener can reset input or change the matching bindings before the gesture events fire.
		if(gesture === undefined || reconciliation !== this.reconciliation) {

			return;

		}

		const pinchAction = this.heldMatches.get("pinch")?.definition.action;

		if(scale !== null && pinchAction !== undefined) {

			const scaleEvent = this.scaleEvent;
			scaleEvent.action = pinchAction;
			scaleEvent.scale = scale;
			this.dispatchEvent(scaleEvent);

		}

		const rotateAction = this.heldMatches.get("rotate")?.definition.action;

		if(rotation !== null && rotateAction !== undefined && reconciliation === this.reconciliation) {

			const rotateEvent = this.rotateEvent;
			rotateEvent.action = rotateAction;
			rotateEvent.rotation = rotation;
			this.dispatchEvent(rotateEvent);

		}

	}

	/**
	 * Resets input when a tracked pointer is interrupted.
	 *
	 * @param event - A pointer cancellation or capture loss.
	 */

	private onPointerInterrupted(event: PointerEvent): void {

		// Pointer lock can release capture while the input is still active.
		if(event.type === "lostpointercapture" && this.pointerLocked) {

			return;

		}

		// A browser can cancel each contact in turn after the first one has already reset input.
		if(this.inputState.pointerMovement.has(event.pointerId)) {

			this.resetInputState();

		}

	}

	/**
	 * Suppresses the native context menu if a binding uses the secondary button.
	 *
	 * @param event - The context menu event.
	 */

	private onContextMenu(event: MouseEvent): void {

		if(this.settings.bindings.matchesContextMenu(this.inputState)) {

			event.preventDefault();

		}

	}

	/**
	 * Fires the distinct actions matched by both axes of a wheel event.
	 *
	 * @param event - The native wheel event.
	 */

	private onWheel(event: WheelEvent): void {

		const { deltaX, deltaY } = event;
		const bindings = this.settings.bindings;
		const vertical = deltaY === 0 ? undefined : bindings.matchWheel(deltaY < 0 ? "up" : "down", this.inputState);
		const horizontal = deltaX === 0 ? undefined : bindings.matchWheel(deltaX < 0 ? "left" : "right", this.inputState);

		if(vertical === undefined && horizontal === undefined) {

			return;

		}

		event.preventDefault();
		const revision = this.revision;

		if(vertical !== undefined) {

			this.trigger(vertical);

		}

		// A trigger listener can reset the manager or replace its bindings during dispatch.
		if(horizontal !== undefined && horizontal !== vertical && revision === this.revision) {

			this.trigger(horizontal);

		}

	}

	/**
	 * Records a fresh key press and ignores native auto-repeat events.
	 *
	 * @param event - The native keyboard event.
	 */

	private onKeyDown(event: KeyboardEvent): void {

		if(!event.repeat) {

			this.pressInput(event.code as KeyCode, event.timeStamp, undefined, () => event.preventDefault());

		}

	}

	/**
	 * Releases a held key and suppresses its native handling if a release binding fires.
	 *
	 * @param event - The native keyboard event.
	 */

	private onKeyUp(event: KeyboardEvent): void {

		this.releaseInput(event.code as KeyCode, undefined, () => event.preventDefault());

	}

	/**
	 * Releases a key or source control and evaluates one-shot release bindings.
	 *
	 * @param input - The released control.
	 * @param source - The source token, if applicable.
	 * @param preventDefault - Suppresses the native action when a DOM release triggers a binding.
	 */

	private releaseInput(input: KeyCode | SourceInput, source?: symbol, preventDefault?: () => void): void {

		if(!this.inputState.release(input, source)) {

			return;

		}

		const revision = this.revision;
		const action = this.settings.bindings.matchRelease(input, this.inputState);
		this.reconcileActions();

		if(action !== undefined && revision === this.revision) {

			preventDefault?.();
			this.trigger(action);

		}

	}

	/**
	 * Clears held input when the document becomes hidden.
	 */

	private onVisibilityChange(): void {

		if(this.domElement?.ownerDocument.hidden === true) {

			this.resetInputState();

		}

	}

	/**
	 * Routes DOM and binding change events.
	 *
	 * @param event - The event.
	 */

	handleEvent(event: Event): void {

		if(!this.enabled) {

			return;

		}

		switch(event.type) {

			case "pointermove":
				this.onPointerMove(event as PointerEvent);
				break;

			case "mousedown":
				this.onMouseDown(event as MouseEvent);
				break;

			case "mouseup":
				this.onMouseUp(event as MouseEvent);
				break;

			case "pointerdown":
				this.onPointerDown(event as PointerEvent);
				break;

			case "pointerup":
				this.onPointerUp(event as PointerEvent);
				break;

			case "pointercancel":
			case "lostpointercapture":
				this.onPointerInterrupted(event as PointerEvent);
				break;

			case "pointerlockchange":
				this.onPointerLockChange();
				break;

			case "contextmenu":
				this.onContextMenu(event as MouseEvent);
				break;

			case "click":
				this.gestures.click(event as MouseEvent);
				break;

			case "wheel":
				this.onWheel(event as WheelEvent);
				break;

			case "keydown":
				this.onKeyDown(event as KeyboardEvent);
				break;

			case "keyup":
				this.onKeyUp(event as KeyboardEvent);
				break;

			case "visibilitychange":
				this.onVisibilityChange();
				break;

			case "change":
			case "blur":
				this.resetInputState();
				break;

		}

	}

	/**
	 * Stops listening for input and settings changes.
	 */

	dispose(): void {

		this.enabled = false;

	}

}
