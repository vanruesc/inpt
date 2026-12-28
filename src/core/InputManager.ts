import { Event, EventTarget } from "synthetic-event";
import type { AnalogActionEvent } from "../events/AnalogActionEvent.js";
import type { AnalogInputEvent } from "../events/AnalogInputEvent.js";
import type { ContextMenuInputEvent } from "../events/ContextMenuInputEvent.js";
import type { DigitalInputEvent } from "../events/DigitalInputEvent.js";
import type { PointerGestureInputEvent } from "../events/PointerGestureInputEvent.js";
import type { PointerMovementInputEvent } from "../events/PointerMovementInputEvent.js";
import type { PointerStateEvent } from "../events/PointerStateEvent.js";
import type { RotateActionEvent } from "../events/RotateActionEvent.js";
import type { ScaleActionEvent } from "../events/ScaleActionEvent.js";
import type { WheelInputEvent } from "../events/WheelInputEvent.js";
import type { GamepadAnalogInput } from "../inputs/GamepadAnalogInput.js";
import { PhysicalInput } from "../inputs/PhysicalInput.js";
import { BindingMatcher } from "../settings/bindings/BindingMatcher.js";
import { BindingPrimary } from "../settings/bindings/BindingPrimary.js";
import { ClickMatch } from "../settings/bindings/ClickMatch.js";
import { ClickTriggerEvent } from "../settings/bindings/ClickTriggerEvent.js";
import type { RegisteredBinding } from "../settings/bindings/registration/RegisteredBinding.js";
import { InputSettings } from "../settings/InputSettings.js";
import { GamepadSource } from "../sources/GamepadSource.js";
import { InputSource } from "../sources/InputSource.js";
import type { InputSourceEventMap } from "../sources/InputSourceEventMap.js";
import type { InputSourceManager } from "../sources/InputSourceManager.js";
import { KeyboardSource } from "../sources/KeyboardSource.js";
import { PointerSource } from "../sources/pointer/PointerSource.js";
import { Disposable } from "./Disposable.js";
import { GestureActions } from "./GestureActions.js";
import { InputManagerEventMap } from "./InputManagerEventMap.js";
import { InputState } from "./InputState.js";

/**
 * Events read from each attached source.
 */

const sourceEvents: readonly (keyof InputSourceEventMap)[] = [
	"press",
	"release",
	"cancel",
	"reset",
	"analog",
	"wheel",
	"contextmenu",
	"pointerstate",
	"pointermove",
	"pointergesture"
];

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
 * Matches input from attached sources against bindings and emits action and movement events.
 *
 * @see {@link InputManagerEventMap}
 * @group Core
 */

export class InputManager extends EventTarget<InputManagerEventMap> implements Disposable, InputSourceManager {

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
	 * The source IDs for the current attachment, or `null` while detached.
	 */

	private sourceIds: Map<InputSource, number> | null;

	/**
	 * The next source attachment ID, retained across input resets.
	 */

	private nextSourceId: number;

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
	 * The last non-neutral analog output for each attachment and control.
	 */

	private readonly analogOutputs: Map<number, Map<GamepadAnalogInput, AnalogActionEvent>>;

	/**
	 * The click and tap binding resolver.
	 */

	private readonly gestureActions: GestureActions;

	/**
	 * The reusable pinch output event.
	 */

	private readonly scaleEvent: ScaleActionEvent;

	/**
	 * The reusable rotation output event.
	 */

	private readonly rotateEvent: RotateActionEvent;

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
		this.sourceIds = null;
		this.nextSourceId = 1;

		this.settings = settings;
		this.inputState = new InputState();
		this.activeActions = new Set();
		this.heldMatches = new Map();
		this.matchedActions = new Set();
		this.activeContexts = [];
		this.matcher = new BindingMatcher([settings.bindings.registeredBindings]);
		this.analogOutputs = new Map();
		this.gestureActions = new GestureActions(this);
		this.scaleEvent = { type: "scale", action: "", scale: 1 };
		this.rotateEvent = { type: "rotate", action: "", rotation: 0 };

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

		if(this.enabled) {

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

			this.matcher = new BindingMatcher(this.resolveBindingLayers());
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
		this.onContextsChange();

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
		this.onContextsChange();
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
	 * Applies a context stack change and rematches held controls.
	 */

	private onContextsChange(): void {

		if(!this.enabled) {

			return;

		}

		this.matcher = new BindingMatcher(this.resolveBindingLayers());

		this.inputState.clearSequences();
		this.gestureActions.clear();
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
	 * Matches a completed click or tap in the eligible binding layers.
	 *
	 * @param event - The kind of gesture.
	 * @param count - The number of consecutive gestures.
	 * @param pointers - The number of simultaneous contacts.
	 * @return The matching trigger, if any.
	 * @internal
	 */

	matchClick(event: ClickTriggerEvent, count: number, pointers: number): ClickMatch | undefined {

		return this.enabled ? this.matcher.matchClick(event, count, this.inputState, pointers) : undefined;

	}

	/**
	 * Stops the shared interval when the last gamepad source detaches.
	 */

	private stopGamepadPollingIfIdle(): void {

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

		if(rate === 0 || this.sourceIds === null || !this.gamepadSources.some(source => source.attached)) {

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

		if(!this.enabled || this.sourceIds !== null) {

			return;

		}

		const visibilityDocument = this.visibilityDocument;
		const hidden = visibilityDocument?.hidden === true;
		const sourceIds = new Map<InputSource, number>();
		this.sourceIds = sourceIds;
		visibilityDocument?.addEventListener("visibilitychange", this);

		if(this.keyboardSource !== null || this.pointerSource !== null) {

			this.domElement?.ownerDocument.defaultView?.addEventListener("blur", this);

		}

		for(const source of this.sources) {

			source.setPageHidden?.(hidden);
			sourceIds.set(source, this.nextSourceId++);

			for(const type of sourceEvents) {

				source.addEventListener(type, this);

			}

			const skipDomTarget = (
				source instanceof KeyboardSource && source !== this.keyboardSource ||
				source instanceof PointerSource && source !== this.pointerSource
			);

			source.attach(this, skipDomTarget ? null : this.domElement);

		}

		if(this.gamepadSources.length > 0) {

			this.settings.gamepad.addEventListener("change", this);
			this.restartGamepadPolling();

		}

	}

	/**
	 * Removes source, focus and visibility listeners for the current target.
	 */

	private detachSources(): void {

		const sourceIds = this.sourceIds;

		if(sourceIds === null) {

			return;

		}

		this.sourceIds = null;

		for(const source of this.sources) {

			for(const type of sourceEvents) {

				source.removeEventListener(type, this);

			}

		}

		this.stopGamepadPolling();
		this.settings.gamepad.removeEventListener("change", this);
		this.visibilityDocument?.removeEventListener("visibilitychange", this);

		if(this.keyboardSource !== null || this.pointerSource !== null) {

			this.domElement?.ownerDocument.defaultView?.removeEventListener("blur", this);

		}

		// Restore source-owned DOM state in reverse attachment order.
		for(let i = this.sources.length - 1; i >= 0; --i) {

			const source = this.sources[i];
			source.detach();

			const id = sourceIds.get(source);

			if(id !== undefined) {

				this.clearAnalogOutputs(id);

			}

		}

	}

	/**
	 * Clears shared and source-owned input, ends active actions, then emits one reset.
	 */

	private resetInputState(): void {

		const analog = Array.from(this.analogOutputs.values());
		this.analogOutputs.clear();
		this.gestureActions.clear();

		const actions = Array.from(this.activeActions);

		this.inputState.clear();
		this.activeActions.clear();
		this.heldMatches.clear();
		this.matchedActions.clear();

		for(const source of this.sources) {

			source.resetInputState?.();

		}

		for(const outputs of analog) {

			for(const output of outputs.values()) {

				this.endAnalogOutput(output);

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
	 * Applies one held action change. End old actions before starting new ones.
	 *
	 * @return Whether an action change event was emitted.
	 */

	private updateActiveAction(): boolean {

		for(const action of this.activeActions) {

			if(!this.matchedActions.has(action)) {

				this.activeActions.delete(action);
				this.dispatchEvent({ type: "deactivate", action });
				return true;

			}

		}

		for(const action of this.matchedActions) {

			if(!this.activeActions.has(action)) {

				this.activeActions.add(action);
				this.dispatchEvent({ type: "activate", action });
				return true;

			}

		}

		return false;

	}

	/**
	 * Rematches held actions after each notification so listeners may switch contexts.
	 *
	 * @param input - The pressed input, if any.
	 * @return Whether an action changed or the pressed input matched a binding.
	 */

	private reconcileActions(input?: PhysicalInput): boolean {

		let changed = false;

		while(this.enabled) {

			this.matcher.matchHeld(this.inputState, this.heldMatches);
			this.matchedActions.clear();

			for(const binding of this.heldMatches.values()) {

				this.matchedActions.add(binding.definition.action);

			}

			if(!this.updateActiveAction()) {

				return changed || (input !== undefined && this.heldMatches.has(input));

			}

			changed = true;

		}

		return changed;

	}

	/**
	 * Matches a logical press after held actions have been updated.
	 *
	 * @param input - The pressed control.
	 * @param source - The source attachment ID.
	 * @param timeStamp - The press time in milliseconds, or omitted to use the current DOM event clock.
	 * @param countChanged - Whether gesture eligibility also requires rematching.
	 * @return Whether a binding matched or a held action changed.
	 */

	private pressInput(input: PhysicalInput, source: number, timeStamp?: number, countChanged = false): boolean {

		if(!this.inputState.press(input, source)) {

			return countChanged && this.reconcileActions();

		}

		const time = timeStamp ?? (this.domElement?.ownerDocument.defaultView?.performance ?? globalThis.performance).now();
		const matched = this.reconcileActions(input);

		if(!this.inputState.heldBy(input, source)) {

			return matched;

		}

		this.inputState.advanceSequences(this.matcher.sequenceBindings, input, time, source);
		const trigger = this.matcher.matchPress(input, this.inputState);

		if(trigger !== undefined) {

			this.trigger(trigger);

		}

		return matched || trigger !== undefined;

	}

	/**
	 * Releases a control and matches release bindings after held actions have been updated.
	 *
	 * @param input - The released control.
	 * @param source - The source attachment ID.
	 * @param countChanged - Whether gesture eligibility also requires rematching.
	 * @return Whether a release binding triggered.
	 */

	private releaseInput(input: PhysicalInput, source: number, countChanged = false): boolean {

		const released = this.inputState.release(input, source);

		if(released || countChanged) {

			this.reconcileActions();

		}

		if(!released || !this.enabled || typeof input === "number") {

			return false;

		}

		const action = this.matcher.matchRelease(input, this.inputState);

		if(action === undefined) {

			return false;

		}

		this.trigger(action);
		return true;

	}

	/**
	 * Handles a press or release together with any accompanying pointer state.
	 *
	 * @param event - The source's button transition.
	 * @param id - The source attachment ID.
	 */

	private onDigitalInput(event: DigitalInputEvent, id: number): void {

		if(event.pointerState === undefined) {

			event.handled = event.type === "press" ? this.pressInput(event.input, id, event.timeStamp) :
				this.releaseInput(event.input, id);

		} else {

			this.onPointerState(event.pointerState, id, event);

		}

	}

	/**
	 * Matches a scroll sample. A shared action receives both axes together.
	 *
	 * @param event - The source wheel sample.
	 */

	private onWheel(event: WheelInputEvent): void {

		const { deltaX, deltaY, deltaMode } = event;
		const vertical = deltaY === 0 ? undefined : this.matcher.matchWheel(deltaY < 0 ? "up" : "down", this.inputState);
		const horizontal = deltaX < 0 ? "left" : "right";

		if(vertical !== undefined) {

			const combined = deltaX !== 0 && this.matcher.matchWheel(horizontal, this.inputState) === vertical;
			event.handled = true;
			this.dispatchEvent({ type: "wheel", action: vertical, deltaX: combined ? deltaX : 0, deltaY, deltaMode });

			if(combined || !this.enabled) {

				return;

			}

		}

		const action = deltaX === 0 ? undefined : this.matcher.matchWheel(horizontal, this.inputState);

		if(action !== undefined) {

			event.handled = true;
			this.dispatchEvent({ type: "wheel", action, deltaX, deltaY: 0, deltaMode });

		}

	}

	/**
	 * Checks whether the current bindings suppress the native context menu.
	 *
	 * @param event - The source's context menu request.
	 */

	private onContextMenu(event: ContextMenuInputEvent): void {

		event.handled = this.matcher.matchesContextMenu(this.inputState);

	}

	/**
	 * Applies contact eligibility and the button edge from the same observation before matching any completed tap.
	 *
	 * @param event - The source's contact update.
	 * @param id - The source attachment ID.
	 * @param button - The associated button transition, if any.
	 */

	private onPointerState(event: PointerStateEvent, id: number, button?: DigitalInputEvent): void {

		const { count, tap, cancelTaps } = event;
		const countChanged = count !== this.inputState.activePointerCount;
		this.inputState.activePointerCount = count;

		if(cancelTaps !== null) {

			this.gestureActions.cancelTaps(cancelTaps);

		}

		if(button?.type === "press") {

			button.handled = this.pressInput(button.input, id, button.timeStamp, countChanged);

		} else if(button?.type === "release") {

			button.handled = this.releaseInput(button.input, id, countChanged);

		} else if(countChanged) {

			this.reconcileActions();

		}

		if(tap !== null && this.enabled) {

			this.gestureActions.complete(tap);

		}

	}

	/**
	 * Publishes movement and resolves the remaining gesture measurements against the current held bindings.
	 *
	 * @param event - The source's movement observation.
	 */

	private onPointerMove(event: PointerMovementInputEvent): void {

		const { movement, scale, rotation } = event;
		this.dispatchEvent(movement);

		const pinch = this.heldMatches.get("pinch")?.definition.action;

		if(scale !== null && pinch !== undefined) {

			this.scaleEvent.action = pinch;
			this.scaleEvent.scale = scale;
			this.dispatchEvent(this.scaleEvent);

		}

		const rotate = this.heldMatches.get("rotate")?.definition.action;

		if(rotation !== null && rotate !== undefined) {

			this.rotateEvent.action = rotate;
			this.rotateEvent.rotation = rotation;
			this.dispatchEvent(this.rotateEvent);

		}

	}

	/**
	 * Matches a completed click or tap and reports whether it was consumed.
	 *
	 * @param event - The completed gesture from the source.
	 */

	private onPointerGesture(event: PointerGestureInputEvent): void {

		event.handled = this.gestureActions.complete(event);

	}

	/**
	 * Matches an analog sample and ends any previous action before publishing its replacement.
	 *
	 * @param event - The normalized sample.
	 * @param id - The source attachment ID.
	 */

	private onAnalog(event: AnalogInputEvent, id: number): void {

		const { input, value } = event;
		const neutral = typeof value === "number" ? value === 0 : value.x === 0 && value.y === 0;
		let action = neutral ? null : this.matcher.matchAnalog(input, this.inputState);
		let outputs = this.analogOutputs.get(id);
		const previous = outputs?.get(input);

		if(previous !== undefined) {

			if(previous.action === action && this.sameAnalogValue(previous.value, value)) {

				return;

			}

			if(previous.action !== action) {

				outputs?.delete(input);
				this.endAnalogOutput(previous);

				// Reset, detach, or cancellation can retire this source's outputs during notification.
				if(this.analogOutputs.get(id) !== outputs) {

					return;

				}

				action = neutral ? null : this.matcher.matchAnalog(input, this.inputState);

			}

		}

		if(action !== null) {

			if(outputs === undefined) {

				outputs = new Map();
				this.analogOutputs.set(id, outputs);

			}

			const output: AnalogActionEvent = {
				type: "analog",
				input,
				action,
				value: typeof value === "number" ? value : { ...value }
			};

			outputs.set(input, output);
			this.dispatchEvent({ ...output, value: typeof value === "number" ? value : { ...value } });

		}

	}

	/**
	 * Compares two analog values by scalar or stick components.
	 *
	 * @param first - The previously reported value.
	 * @param second - The new value.
	 * @return Whether both values are equal.
	 */

	private sameAnalogValue(first: AnalogActionEvent["value"], second: AnalogActionEvent["value"]): boolean {

		return typeof first === "number" || typeof second === "number" ?
			first === second :
			first.x === second.x && first.y === second.y;

	}

	/**
	 * Emits the neutral value for a previous analog contribution.
	 *
	 * @param output - The output being ended.
	 */

	private endAnalogOutput(output: AnalogActionEvent): void {

		const value = typeof output.value === "number" ? 0 : { x: 0, y: 0 };
		this.dispatchEvent({ ...output, value });

	}

	/**
	 * Clears one attachment's analog contributions.
	 *
	 * @param id - The source attachment ID.
	 */

	private clearAnalogOutputs(id: number): void {

		const outputs = this.analogOutputs.get(id);

		if(outputs !== undefined) {

			this.analogOutputs.delete(id);

			for(const output of outputs.values()) {

				this.endAnalogOutput(output);

			}

		}

	}

	/**
	 * Clears one source's contributions and rematches held actions if needed.
	 *
	 * @param source - The source requesting cancellation.
	 * @param id - The source attachment ID.
	 */

	private onSourceCancel(source: InputSource, id: number): void {

		const prefix = source instanceof GamepadSource ? `${source.namespace}:` : null;
		const countChanged = source === this.pointerSource && this.inputState.activePointerCount !== 0;

		if(source instanceof GamepadSource) {

			this.stopGamepadPollingIfIdle();

		}

		if(source === this.pointerSource) {

			this.inputState.activePointerCount = 0;
			this.gestureActions.clear();

		}

		this.clearAnalogOutputs(id);

		if(this.inputState.cancelSource(id, prefix) || countChanged) {

			this.reconcileActions();

		}

	}

	/**
	 * Routes input and reset requests from attached sources.
	 *
	 * @param event - The event dispatched by an input source.
	 */

	private onSourceInput(event: InputSourceEventMap[keyof InputSourceEventMap]): void {

		const source = event.target as InputSource;
		const id = this.sourceIds?.get(source);

		if(id === undefined) {

			return;

		}

		switch(event.type) {

			case "press":
			case "release":
				this.onDigitalInput(event, id);
				break;

			case "reset":
				this.resetInputState();
				break;

			case "cancel":
				this.onSourceCancel(source, id);
				break;

			case "analog":
				this.onAnalog(event, id);
				break;

			case "wheel":
				this.onWheel(event);
				break;

			case "contextmenu":
				this.onContextMenu(event);
				break;

			case "pointerstate":
				this.onPointerState(event, id);
				break;

			case "pointermove":
				this.onPointerMove(event);
				break;

			case "pointergesture":
				this.onPointerGesture(event);
				break;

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

			this.matcher = new BindingMatcher(this.resolveBindingLayers());
			this.resetInputState();

		}

	}

	/**
	 * Routes digital input, lifecycle, and settings events.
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

			default:
				this.onSourceInput(event as InputSourceEventMap[keyof InputSourceEventMap]);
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
