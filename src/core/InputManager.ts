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
import { GamepadInput } from "./GamepadInput.js";
import { GamepadSource } from "./GamepadSource.js";
import { InputManagerEventMap } from "./InputManagerEventMap.js";
import { InputSource } from "./InputSource.js";
import { InputState } from "./InputState.js";
import { KeyboardSource } from "./KeyboardSource.js";
import { PhysicalInput } from "./PhysicalInput.js";
import { PointerGestures } from "./PointerGestures.js";
import { PointerLock } from "./PointerLock.js";
import { PointerSource } from "./PointerSource.js";

/**
 * The source ID for mouse button events, which have no pointer ID.
 */

const mouseSource = -1;

/**
 * Input manager options.
 *
 * @group Core
 */

export interface InputManagerOptions {

	/**
	 * The input settings.
	 */

	settings?: InputSettings;

	/**
	 * The primary DOM event target.
	 */

	domElement?: HTMLElement | null;

	/**
	 * The sources to attach. Pass an empty list to attach none.
	 *
	 * @defaultValue A new keyboard source and a new pointer source.
	 */

	sources?: readonly InputSource[];

}

/**
 * Matches keyboard, pointer and gamepad controls against bindings and emits action and movement events.
 *
 * @see {@link InputManagerEventMap}
 * @group Core
 */

export class InputManager extends EventTarget<InputManagerEventMap> implements Disposable {

	/**
	 * @see {@link domElement}
	 */

	private _domElement: HTMLElement | null;

	/**
	 * @see {@link enabled}
	 */

	private _enabled: boolean;

	/**
	 * The shared polling interval and the window responsible for clearing it.
	 */

	private gamepadTimer: { readonly view: Window; readonly id: number } | null;

	/**
	 * The sources configured on this manager.
	 */

	private readonly sources: readonly InputSource[];

	/**
	 * The configured gamepads, polled together in source order.
	 */

	private readonly gamepadSources: readonly GamepadSource[];

	/**
	 * Whether pointer-specific state and DOM side effects are enabled.
	 */

	private readonly hasPointerSource: boolean;

	/**
	 * Whether keyboard or pointer input needs focus-loss handling.
	 */

	private readonly hasDOMSource: boolean;

	/**
	 * Whether sources are attached to the current target.
	 */

	private sourcesAttached: boolean;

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
	 * @param options - The manager options.
	 */

	constructor({
		settings = new InputSettings(),
		domElement = null,
		sources = [new KeyboardSource(), new PointerSource()]
	}: InputManagerOptions = {}) {

		super();

		this._domElement = domElement;
		this._enabled = false;

		this.gamepadTimer = null;
		this.sources = Array.from(new Set(sources));
		this.gamepadSources = this.sources.filter(source => source instanceof GamepadSource);
		this.hasPointerSource = this.sources.some(source => source instanceof PointerSource);
		this.hasDOMSource = this.hasPointerSource || this.sources.some(source => source instanceof KeyboardSource);
		this.sourcesAttached = false;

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

		this.enabled = true;

	}

	/**
	 * A DOM element that acts as the primary event target.
	 */

	get domElement(): HTMLElement | null {

		return this._domElement;

	}

	set domElement(value: HTMLElement | null) {

		const previous = this._domElement;

		if(value === previous) {

			return;

		}

		this.detachSources();
		this._domElement = value;

		if(this.enabled && previous !== null) {

			this.resetInputState(previous);

		}

		this.attachSources();

	}

	/**
	 * Determines whether sources are attached and receive input.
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
			this.attachSources();

		} else {

			this.settings.bindings.removeEventListener("change", this);
			this.detachSources();
			this.resetInputState();

		}

	}

	/**
	 * Indicates whether the pointer is currently locked to this element.
	 * Pinch and rotation bindings are suspended while the pointer is locked.
	 */

	get pointerLocked(): boolean {

		return this.hasPointerSource && this.pointerLock.locked;

	}

	/**
	 * Handles a physical gamepad press.
	 *
	 * @param input - The namespaced button.
	 * @param timeStamp - The press time in milliseconds.
	 * @param source - The gamepad source's runtime identity.
	 * @internal
	 */

	pressGamepadInput(input: GamepadInput, timeStamp: number, source: symbol): void {

		if(this.enabled) {

			this.pressInput(input, timeStamp, source);

		}

	}

	/**
	 * Handles a physical gamepad release.
	 *
	 * @param input - The namespaced button.
	 * @param source - The gamepad source's runtime identity.
	 * @internal
	 */

	releaseGamepadInput(input: GamepadInput, source: symbol): void {

		if(this.enabled) {

			this.releaseInput(input, source);

		}

	}

	/**
	 * Clears a gamepad's held buttons and pending sequences without firing release bindings.
	 *
	 * @param source - The gamepad source's runtime identity.
	 * @param prefix - Its namespace with the separating colon.
	 * @param buttons - The source's namespaced buttons.
	 * @internal
	 */

	resetGamepadInputs(source: symbol, prefix: string, buttons: readonly GamepadInput[]): void {

		if(this.inputState.resetSource(source, prefix, buttons)) {

			++this.revision;
			this.reconcileActions();

		}

	}

	/**
	 * Stops the shared interval when the last gamepad source detaches.
	 *
	 * @internal
	 */

	stopGamepadPollingIfIdle(): void {

		if(this.gamepadTimer !== null && !this.gamepadSources.some(source => source.attached)) {

			this.stopGamepadPolling();

		}

	}

	/**
	 * Clears the gamepad interval in the window where it was created.
	 */

	private stopGamepadPolling(): void {

		const timer = this.gamepadTimer;

		if(timer !== null) {

			timer.view.clearInterval(timer.id);
			this.gamepadTimer = null;

		}

	}

	/**
	 * Applies the current polling rate for attached gamepads on a visible page.
	 */

	private restartGamepadPolling(): void {

		this.stopGamepadPolling();
		const rate = this.settings.gamepad.pollingRateHz;

		if(!this.sourcesAttached || rate === 0 || !this.gamepadSources.some(source => source.attached)) {

			return;

		}

		const document = this.visibilityDocument;
		const view = document?.defaultView ?? globalThis.window ?? null;

		if(view !== null && document?.hidden !== true) {

			const id = view.setInterval(
				() => GamepadSource.updateAll(this.gamepadSources, view.performance.now()),
				1000 / rate
			);

			this.gamepadTimer = { view, id };

		}

	}

	/**
	 * The document whose visibility controls the configured inputs.
	 */

	private get visibilityDocument(): Document | null {

		if(this.sources.length === 0) {

			return null;

		}

		const document = this.domElement?.ownerDocument ?? null;
		const view = document?.defaultView ?? null;
		return view !== null ? document : globalThis.document ?? document;

	}

	/**
	 * Attaches sources and registers shared focus and visibility listeners.
	 */

	private attachSources(): void {

		if(!this.enabled || this.sourcesAttached) {

			return;

		}

		const visibilityDocument = this.visibilityDocument;
		const hidden = visibilityDocument?.hidden === true;
		this.sourcesAttached = true;
		this.inputState.pointerMovement.setLocked(this.pointerLocked);
		visibilityDocument?.addEventListener("visibilitychange", this);

		if(this.hasDOMSource) {

			this.domElement?.ownerDocument.defaultView?.addEventListener("blur", this);

		}

		for(const source of this.sources) {

			source.setPageHidden(hidden);
			source.attach(this);

		}

		if(this.sourcesAttached && this.gamepadSources.length > 0) {

			this.settings.gamepad.addEventListener("change", this);
			this.restartGamepadPolling();

		}

	}

	/**
	 * Removes source, focus and visibility listeners for the current target.
	 */

	private detachSources(): void {

		if(!this.sourcesAttached) {

			return;

		}

		this.sourcesAttached = false;
		this.stopGamepadPolling();
		this.settings.gamepad.removeEventListener("change", this);
		this.visibilityDocument?.removeEventListener("visibilitychange", this);

		if(this.hasDOMSource) {

			this.domElement?.ownerDocument.defaultView?.removeEventListener("blur", this);

		}

		// Restore source-owned DOM state in reverse attachment order.
		for(let i = this.sources.length - 1; i >= 0; --i) {

			this.sources[i].detach();

		}

	}

	/**
	 * Clears input and capture state, ends active actions, then emits one reset.
	 *
	 * @param element - The target that held input before the reset.
	 */

	private resetInputState(element = this.domElement): void {

		++this.revision;
		++this.reconciliation;

		const pointerIds = Array.from(this.inputState.pointerMovement.ids());
		const actions = Array.from(this.activeActions);

		this.inputState.clear();
		this.gestures.clear();
		this.activeActions.clear();
		this.heldMatches.clear();
		this.matchedActions.clear();

		if(this.hasPointerSource) {

			this.pointerLock.clear(element);

			for(const id of pointerIds) {

				if(element?.hasPointerCapture(id) === true) {

					element.releasePointerCapture(id);

				}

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
	 * @param event - The native event to consume when a binding matches.
	 */

	private pressInput(input: PhysicalInput, timeStamp: number, source: number | symbol | null = null,
		event: globalThis.Event | null = null): void {

		const pressed = this.inputState.press(input, source);

		// A second contact can change gesture matches while the logical button stays held.
		if(!pressed && (typeof source !== "number" || source === mouseSource)) {

			return;

		}

		const revision = this.revision;
		const bindings = this.settings.bindings;
		let trigger: string | null = null;

		if(pressed) {

			this.inputState.advanceSequences(bindings.sequenceBindings, input, timeStamp);
			trigger = bindings.matchPress(input, this.inputState) ?? null;

		}

		if(this.reconcileActions(input) || trigger !== null) {

			event?.preventDefault();

		}

		if(trigger !== null && revision === this.revision) {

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
		this.pressInput(button, event.timeStamp, mouseSource, event);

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

			this.pressInput(event.code as KeyCode, event.timeStamp, null, event);

		}

	}

	/**
	 * Releases a held key and suppresses its native handling if a release binding fires.
	 *
	 * @param event - The native keyboard event.
	 */

	private onKeyUp(event: KeyboardEvent): void {

		this.releaseInput(event.code as KeyCode, null, event);

	}

	/**
	 * Releases a key or source control and evaluates one-shot release bindings.
	 *
	 * @param input - The released control.
	 * @param source - The source token, if applicable.
	 * @param event - The native event to consume when a binding matches.
	 */

	private releaseInput(input: KeyCode | GamepadInput, source: symbol | null = null,
		event: globalThis.Event | null = null): void {

		if(!this.inputState.release(input, source)) {

			return;

		}

		const revision = this.revision;
		const action = this.settings.bindings.matchRelease(input, this.inputState);
		this.reconcileActions();

		if(action !== undefined && revision === this.revision) {

			event?.preventDefault();
			this.trigger(action);

		}

	}

	/**
	 * Updates source visibility and clears held input when the document becomes hidden.
	 */

	private onVisibilityChange(): void {

		const hidden = this.visibilityDocument?.hidden === true;

		if(hidden) {

			this.stopGamepadPolling();

		}

		for(const source of this.sources) {

			source.setPageHidden(hidden);

		}

		if(hidden) {

			this.resetInputState();

		} else {

			this.restartGamepadPolling();

		}

	}

	/**
	 * Applies a polling rate change or clears input after bindings change.
	 *
	 * @param event - The change event from the settings object.
	 */

	private onSettingsChange(event: Event): void {

		if(event.target === this.settings.gamepad) {

			this.restartGamepadPolling();

		} else {

			this.resetInputState();

		}

	}

	/**
	 * Routes DOM and settings events.
	 *
	 * @param event - The event.
	 * @internal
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
				this.onSettingsChange(event);
				break;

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
