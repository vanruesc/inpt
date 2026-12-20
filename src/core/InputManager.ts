import { Event, EventTarget } from "synthetic-event";
import { WheelRotation } from "../inputs/enums/WheelRotation.js";
import type { GamepadAnalogInput } from "../inputs/GamepadAnalogInput.js";
import { GamepadInput } from "../inputs/GamepadInput.js";
import { PhysicalInput } from "../inputs/PhysicalInput.js";
import { BindingMatcher } from "../settings/bindings/BindingMatcher.js";
import { BindingPrimary } from "../settings/bindings/BindingPrimary.js";
import { ClickMatch } from "../settings/bindings/ClickMatch.js";
import { ClickTriggerEvent } from "../settings/bindings/ClickTriggerEvent.js";
import type { RegisteredBinding } from "../settings/bindings/registration/RegisteredBinding.js";
import { InputSettings } from "../settings/InputSettings.js";
import { GamepadSource } from "../sources/GamepadSource.js";
import { InputSource } from "../sources/InputSource.js";
import { KeyboardSource } from "../sources/KeyboardSource.js";
import { PointerSource } from "../sources/pointer/PointerSource.js";
import { Disposable } from "./Disposable.js";
import { InputManagerEventMap } from "./InputManagerEventMap.js";
import { InputState } from "./InputState.js";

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
	 * The primary DOM event target. Focus this element or a descendant to receive keyboard input.
	 */

	domElement?: HTMLElement | null;

	/**
	 * The sources to attach. Pass an empty list to attach none.
	 * The first keyboard source and the first pointer source handle their respective DOM events.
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
	 * The source selected to listen for keyboard input.
	 */

	private readonly keyboardSource: KeyboardSource | null;

	/**
	 * The source selected to listen for pointer input.
	 */

	private readonly pointerSource: PointerSource | null;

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
	 * Active context IDs in stack order, from oldest to newest.
	 */

	private readonly activeContexts: string[];

	/**
	 * The matcher for the current binding layers.
	 */

	private matcher: BindingMatcher;

	/**
	 * Invalidates pending actions when bindings are rebuilt or input is cleared.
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
		this._enabled = true;

		this.gamepadTimer = null;
		this.sources = Array.from(new Set(sources));
		this.gamepadSources = this.sources.filter(source => source instanceof GamepadSource);
		this.keyboardSource = this.sources.find(source => source instanceof KeyboardSource) ?? null;
		this.pointerSource = this.sources.find(source => source instanceof PointerSource) ?? null;
		this.sourcesAttached = false;

		this.settings = settings;
		this.inputState = new InputState();
		this.activeActions = new Set();
		this.heldMatches = new Map();
		this.matchedActions = new Set();
		this.activeContexts = [];
		this.matcher = new BindingMatcher([settings.bindings.registeredBindings]);
		this.revision = 0;
		this.reconciliation = 0;

		settings.bindings.addEventListener("change", this);
		this.attachSources();

	}

	/**
	 * A DOM element that acts as the primary event target. Keyboard input follows focus within this element.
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

			this.resetInputState();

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

			this.onBindingsChange();
			this.settings.bindings.addEventListener("change", this);
			this.attachSources();

		} else {

			this.settings.bindings.removeEventListener("change", this);
			this.detachSources();
			this.resetInputState();

		}

	}

	/**
	 * Activates a context declared in `settings.bindings` above the current layers. The newest match takes precedence.
	 * Within a layer, matches are ranked by priority, specificity, and registration order.
	 *
	 * A modal context stops fallback even when it is empty. Press and sequence triggers compete together, while held
	 * actions compete independently per primary input or gesture.
	 *
	 * Changing contexts while enabled rematches held controls and cancels unfinished sequences, clicks, and taps.
	 * A control that is already down can activate a newly matched hold.
	 *
	 * Activations belong to this manager. If settings are replaced, active IDs without definitions are skipped.
	 *
	 * @param id - The context identifier. The same ID can be pushed more than once.
	 * @throws {RangeError} If the ID has no definition.
	 */

	pushContext(id: string): void {

		if(this.settings.bindings.getContextDefinition(id) === null) {

			throw new RangeError(`Unknown input context: ${id}`);

		}

		this.activeContexts.push(id);
		this.onBindingsChange();

	}

	/**
	 * Removes the newest activation of a context, even when another context is above it.
	 *
	 * @param id - The context identifier.
	 * @return Whether an activation was removed.
	 */

	popContext(id: string): boolean {

		const index = this.activeContexts.lastIndexOf(id);

		if(index < 0) {

			return false;

		}

		this.activeContexts.splice(index, 1);
		this.onBindingsChange();
		return true;

	}

	/**
	 * Resolves the eligible binding lists from the newest context down to a modal context or the base bindings.
	 *
	 * @return The lists in matching order.
	 */

	private resolveBindingLayers(): readonly (readonly RegisteredBinding[])[] {

		const { bindings } = this.settings;
		const layers: (readonly RegisteredBinding[])[] = [];

		for(let i = this.activeContexts.length - 1; i >= 0; --i) {

			const context = bindings.getContextDefinition(this.activeContexts[i]);

			if(context === null) {

				continue;

			}

			layers.push(context.bindings.registeredBindings);

			if(context.mode === "modal") {

				return layers;

			}

		}

		layers.push(bindings.registeredBindings);
		return layers;

	}

	/**
	 * Rebuilds the matcher after a binding edit or stack change and rematches the held controls.
	 */

	private onBindingsChange(): void {

		if(!this.enabled) {

			return;

		}

		this.matcher = new BindingMatcher(this.resolveBindingLayers());

		++this.revision;

		this.inputState.clearSequences();
		this.pointerSource?.clearGestures();
		this.reconcileActions();

	}

	/**
	 * Indicates whether the pointer is currently locked to this element.
	 * Pinch and rotation bindings are suspended while the pointer is locked.
	 */

	get pointerLocked(): boolean {

		const element = this.domElement;
		return this.pointerSource !== null && element !== null && element.ownerDocument.pointerLockElement === element;

	}

	/**
	 * Selects a single listener for each DOM input kind, even when several instances are configured.
	 *
	 * @param source - The keyboard or pointer source attaching to the manager.
	 * @return Whether this instance handles that kind of DOM input.
	 * @internal
	 */

	isPrimaryDOMSource(source: KeyboardSource | PointerSource): boolean {

		return source === this.keyboardSource || source === this.pointerSource;

	}

	/**
	 * The version used to discard pending input work after a binding change or reset.
	 *
	 * @internal
	 */

	get inputRevision(): number {

		return this.revision;

	}

	/**
	 * The version of the held binding matches, used to discard stale gesture updates.
	 *
	 * @internal
	 */

	get matchRevision(): number {

		return this.reconciliation;

	}

	/**
	 * Reads the action of the winning held binding for a control or gesture.
	 *
	 * @param primary - The control or gesture to look up.
	 * @return The matching action, if any.
	 * @internal
	 */

	getHeldAction(primary: BindingPrimary): string | undefined {

		return this.heldMatches.get(primary)?.definition.action;

	}

	/**
	 * Matches a wheel direction in the eligible binding layers.
	 *
	 * @param rotation - The scroll direction.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchWheel(rotation: WheelRotation): string | undefined {

		return this.matcher.matchWheel(rotation, this.inputState);

	}

	/**
	 * Matches an analog gamepad control in the eligible binding layers.
	 *
	 * @param input - The namespaced control.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchAnalog(input: GamepadAnalogInput): string | null {

		return this.matcher.matchAnalog(input, this.inputState);

	}

	/**
	 * Matches a completed click or tap in the eligible binding layers.
	 *
	 * @param event - The kind of gesture.
	 * @param count - The number of consecutive gestures.
	 * @param pointers - The number of simultaneous contacts.
	 * @return The matching trigger, if any.
	 * @internal
	 */

	matchClick(event: ClickTriggerEvent, count: number, pointers: number): ClickMatch | undefined {

		return this.matcher.matchClick(event, count, this.inputState, pointers);

	}

	/**
	 * Checks for a secondary button binding that suppresses the native context menu.
	 *
	 * @return Whether an eligible binding suppresses the menu.
	 * @internal
	 */

	matchesContextMenu(): boolean {

		return this.matcher.matchesContextMenu(this.inputState);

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
		visibilityDocument?.addEventListener("visibilitychange", this);

		if(this.keyboardSource !== null || this.pointerSource !== null) {

			this.domElement?.ownerDocument.defaultView?.addEventListener("blur", this);

		}

		for(const source of this.sources) {

			source.setPageHidden?.(hidden);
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

		if(this.keyboardSource !== null || this.pointerSource !== null) {

			this.domElement?.ownerDocument.defaultView?.removeEventListener("blur", this);

		}

		// Restore source-owned DOM state in reverse attachment order.
		for(let i = this.sources.length - 1; i >= 0; --i) {

			this.sources[i].detach();

		}

	}

	/**
	 * Clears shared and source-owned input, ends active actions, then emits one reset.
	 *
	 * @internal
	 */

	resetInputState(): void {

		++this.revision;
		++this.reconciliation;

		const actions = Array.from(this.activeActions);

		this.inputState.clear();
		this.activeActions.clear();
		this.heldMatches.clear();
		this.matchedActions.clear();

		for(const source of this.sources) {

			source.resetInputState?.();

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
	 * @internal
	 */

	reconcileActions(input?: PhysicalInput): boolean {

		const reconciliation = ++this.reconciliation;
		const matches = this.heldMatches;
		const actions = this.matchedActions;

		this.inputState.activePointerCount = this.pointerSource?.gesturePointerCount ?? 0;
		this.matcher.matchHeld(this.inputState, matches);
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
	 * @param source - The touch or pen contact ID, or a token for another device.
	 * @param event - The native event to consume when a binding matches.
	 * @internal
	 */

	pressInput(input: PhysicalInput, timeStamp: number, source: number | symbol | null = null,
		event: globalThis.Event | null = null): void {

		if(!this.enabled) {

			return;

		}

		const pressed = this.inputState.press(input, source);

		// A second contact can change gesture matches while the logical button stays held.
		if(!pressed && typeof source !== "number") {

			return;

		}

		const revision = this.revision;
		let trigger: string | null = null;

		if(pressed) {

			this.inputState.advanceSequences(this.matcher.sequenceBindings, input, timeStamp);
			trigger = this.matcher.matchPress(input, this.inputState) ?? null;

		}

		if(this.reconcileActions(input) || trigger !== null) {

			event?.preventDefault();

		}

		if(trigger !== null && revision === this.revision) {

			this.trigger(trigger);

		}

	}

	/**
	 * Releases a control and evaluates one-shot release bindings for keys and gamepad buttons.
	 *
	 * @param input - The released control.
	 * @param source - The touch or pen contact ID, or a token for another device.
	 * @param event - The native event to consume when a binding matches.
	 * @internal
	 */

	releaseInput(input: PhysicalInput, source: number | symbol | null = null,
		event: globalThis.Event | null = null): void {

		if(!this.enabled) {

			return;

		}

		const released = this.inputState.release(input, source);

		// A contact can change gesture eligibility before the last pointer releases the button.
		if(!released && typeof source !== "number") {

			return;

		}

		const revision = this.revision;
		const action = typeof input === "number" ? undefined : this.matcher.matchRelease(input, this.inputState);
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

			source.setPageHidden?.(hidden);

		}

		if(hidden) {

			this.resetInputState();

		} else {

			this.restartGamepadPolling();

		}

	}

	/**
	 * Applies a polling rate or binding settings change.
	 *
	 * @param event - The change event from the settings object.
	 */

	private onSettingsChange(event: Event): void {

		if(event.target === this.settings.gamepad) {

			this.restartGamepadPolling();

		} else {

			this.onBindingsChange();

		}

	}

	/**
	 * Routes shared lifecycle and settings events.
	 *
	 * @param event - The event.
	 * @internal
	 */

	handleEvent(event: Event): void {

		if(!this.enabled) {

			return;

		}

		switch(event.type) {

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
