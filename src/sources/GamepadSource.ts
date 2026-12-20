import { Disposable } from "../core/Disposable.js";
import type { InputManager } from "../core/InputManager.js";
import type { AnalogEvent } from "../events/AnalogEvent.js";
import type { GamepadStickValue } from "../events/GamepadStickValue.js";
import { GamepadAnalogControl } from "../inputs/enums/GamepadAnalogControl.js";
import { GamepadButton } from "../inputs/enums/GamepadButton.js";
import type { GamepadAnalogInput } from "../inputs/GamepadAnalogInput.js";
import { GamepadInput } from "../inputs/GamepadInput.js";
import type { GamepadSettings } from "../settings/GamepadSettings.js";
import { InputSource } from "./InputSource.js";

/**
 * Standard button names indexed by their browser button index.
 */

const standardButtons = /* @__PURE__ */ Object.values(GamepadButton);

/**
 * The last non-neutral value sent for a control.
 */

interface AnalogOutput {

	/**
	 * The action that received the value.
	 */

	readonly action: string;

	/**
	 * The absolute value sent to that action.
	 */

	readonly value: AnalogEvent["value"];

}

/**
 * Rescales a magnitude above its dead zone to the full output range.
 *
 * @param value - The normalized magnitude.
 * @param deadZone - The inclusive neutral threshold, which is less than one.
 * @return The rescaled magnitude, or zero inside the dead zone.
 */

function applyDeadZone(value: number, deadZone: number): number {

	return value <= deadZone ? 0 : (value - deadZone) / (1 - deadZone);

}

/**
 * Reads both axes of a stick and applies a radial dead zone while preserving the stick's direction.
 *
 * @param axes - The browser's axes in standard mapping order.
 * @param index - The index of the stick's horizontal axis.
 * @param deadZone - The neutral radius, or zero to use the browser's axes directly.
 * @return The absolute position after dead-zone processing.
 */

function readStick(axes: readonly number[], index: number, deadZone: number): GamepadStickValue {

	const x = axes[index] ?? 0;
	const y = axes[index + 1] ?? 0;

	if(deadZone === 0) {

		return { x, y };

	}

	const magnitude = Math.hypot(x, y);

	if(magnitude <= deadZone) {

		return { x: 0, y: 0 };

	}

	const scale = applyDeadZone(Math.min(magnitude, 1), deadZone) / magnitude;
	return { x: x * scale, y: y * scale };

}

/**
 * Reads one continuous control from the standard mapping, treating missing entries as neutral.
 *
 * @param gamepad - The current sample.
 * @param control - The physical control to read.
 * @param settings - The configured dead zones.
 * @return The filtered position or travel.
 */

function readAnalog(gamepad: Gamepad, control: GamepadAnalogControl, settings: GamepadSettings): AnalogEvent["value"] {

	switch(control) {

		case GamepadAnalogControl.LEFT_STICK:
			return readStick(gamepad.axes ?? [], 0, settings.stickDeadZone);

		case GamepadAnalogControl.RIGHT_STICK:
			return readStick(gamepad.axes ?? [], 2, settings.stickDeadZone);

		case GamepadAnalogControl.LEFT_TRIGGER:
			return applyDeadZone(gamepad.buttons[6]?.value ?? 0, settings.triggerDeadZone);

		case GamepadAnalogControl.RIGHT_TRIGGER:
			return applyDeadZone(gamepad.buttons[7]?.value ?? 0, settings.triggerDeadZone);

		default:
			throw new TypeError("Invalid gamepad analog control");

	}

}

/**
 * Compares two samples of the same control by value.
 *
 * @param first - The previously reported value.
 * @param second - The new value.
 * @return Whether both have the same scalar or components.
 */

function sameAnalogValue(first: AnalogEvent["value"], second: AnalogEvent["value"]): boolean {

	return typeof first === "number" || typeof second === "number" ? first === second :
		first.x === second.x && first.y === second.y;

}

/**
 * Ends one control's contribution with the neutral value for its type.
 *
 * @param manager - The manager that received the previous value.
 * @param input - The namespaced control.
 * @param output - The previous action and value.
 */

function endAnalogOutput(manager: InputManager, input: GamepadAnalogInput, output: AnalogOutput): void {

	const value = typeof output.value === "number" ? 0 : { x: 0, y: 0 };
	manager.dispatchEvent({ type: "analog", action: output.action, input, value });

}

/**
 * Reads the current gamepads, treating an unavailable API or blocked permissions policy as no input.
 *
 * @param navigator - The navigator for the manager's window.
 * @return The current gamepads.
 */

function readGamepads(navigator?: Navigator): readonly (Gamepad | null)[] {

	try {

		return navigator?.getGamepads?.() ?? [];

	} catch(error) {

		if(error !== null && typeof error === "object" && "name" in error && error.name === "SecurityError") {

			return [];

		}

		throw error;

	}

}

/**
 * Checks whether a slot contains a connected gamepad with the standard mapping.
 *
 * @param gamepad - The gamepad in the slot, if any.
 * @return Whether the gamepad can report standard buttons.
 */

function isStandardGamepad(gamepad: Gamepad | null | undefined): gamepad is Gamepad {

	return gamepad?.connected === true && gamepad.mapping === "standard";

}

/**
 * Options for a gamepad input source.
 *
 * @group Core
 */

export interface GamepadSourceOptions {

	/**
	 * The browser gamepad index to use, or `null` to start unassigned. Omit it to follow the first available
	 * standard-mapped gamepad and fall back to another when it disconnects.
	 */

	index?: number | null;

	/**
	 * A nonempty name without colons, used in bindings such as `p1:South`.
	 *
	 * @defaultValue `"gamepad"`
	 */

	namespace?: string;

}

/**
 * Reports standard gamepad buttons and continuous stick and trigger input. The manager polls its gamepads together.
 *
 * Set `manager.settings.gamepad.pollingRateHz` to `0` to poll with {@link update} or {@link updateAll}.
 * Polling skips hidden documents. On return, held buttons need a fresh press and displaced analog controls must
 * return to neutral before contributing again. Each transition uses the bindings active when it is processed.
 *
 * @group Core
 */

export class GamepadSource extends InputSource implements Disposable {

	/**
	 * Distinguishes sources that share a binding namespace.
	 */

	private readonly id: symbol;

	/**
	 * The source namespace with its separator.
	 */

	private readonly prefix: `${string}:`;

	/**
	 * Namespaced controls in standard button index order.
	 */

	private readonly buttons: readonly GamepadInput[];

	/**
	 * Maps each standard analog control to its namespaced input, in stick then trigger order.
	 */

	private readonly analogInputs: ReadonlyMap<GamepadAnalogControl, GamepadAnalogInput>;

	/**
	 * Previous non-neutral contributions, or `null` while their neutral events are being dispatched.
	 */

	private analogOutputs: Map<GamepadAnalogInput, AnalogOutput> | null;

	/**
	 * Controls that must report neutral after the page was hidden.
	 */

	private readonly waitingForNeutral: Set<GamepadAnalogInput>;

	/**
	 * Changes when a new sample or a lifecycle reset supersedes an in-progress analog update.
	 */

	private analogRevision: number;

	/**
	 * The manager receiving this source's input.
	 */

	private manager: InputManager | null;

	/**
	 * Button indices that were pressed in the last sample.
	 */

	private readonly pressed: Set<number>;

	/**
	 * Whether buttons already down in the next sample need a fresh press.
	 */

	private ignoreHeldOnNextSample: boolean;

	/**
	 * The explicit browser index, `null` while unassigned, or `"auto"` in automatic mode.
	 */

	private assignment: number | "auto" | null;

	/**
	 * The most recently sampled gamepad.
	 */

	private gamepad: Gamepad | null;

	/**
	 * The window that supplied the most recently sampled gamepad.
	 */

	private sampleView: Window | null;

	/**
	 * The window that can report disconnection of the explicitly assigned controller.
	 */

	private disconnectView: Window | null;

	/**
	 * Whether polling has been permanently stopped.
	 */

	private disposed: boolean;

	/**
	 * Creates a gamepad source to include in a manager's source list.
	 *
	 * @param options - The browser index and binding namespace.
	 * @throws {RangeError} If a supplied index is neither `null` nor a nonnegative safe integer.
	 * @throws {TypeError} If the namespace is empty or contains a colon.
	 */

	constructor({ index, namespace = "gamepad" }: GamepadSourceOptions = {}) {

		super();

		if(namespace.length === 0 || namespace.includes(":")) {

			throw new TypeError("An input source namespace must be nonempty and contain no colons");

		}

		this.id = Symbol(namespace);
		this.prefix = `${namespace}:`;

		this.buttons = standardButtons.map<GamepadInput>(button => `${this.prefix}${button}`);
		this.analogInputs = new Map<GamepadAnalogControl, GamepadAnalogInput>(
			Object.values(GamepadAnalogControl).map(x => [x, `${this.prefix}${x}`])
		);

		this.analogOutputs = new Map();
		this.waitingForNeutral = new Set();
		this.analogRevision = 0;
		this.manager = null;
		this.pressed = new Set();
		this.ignoreHeldOnNextSample = false;
		this.assignment = "auto";
		this.gamepad = null;
		this.sampleView = null;
		this.disconnectView = null;
		this.disposed = false;

		if(index !== undefined) {

			this.assign(index);

		}

	}

	/**
	 * Attaches the source and listens for an assigned gamepad's disconnection.
	 *
	 * @param manager - The manager receiving input.
	 */

	override attach(manager: InputManager): void {

		if(!this.disposed) {

			this.manager = manager;

			if(typeof this.assignment === "number") {

				this.observeDisconnect(this.view);

			}

		}

	}

	/**
	 * Stops polling and removes the disconnect listener.
	 * Sends neutral values for this source's active analog controls.
	 */

	override detach(): void {

		const manager = this.manager;

		// A caller can disable the manager before its visibility listener runs.
		if(this.view?.document.hidden === true) {

			this.setPageHidden(true);

		}

		this.manager = null;
		this.observeDisconnect(null);

		manager?.stopGamepadPollingIfIdle();
		this.clearAnalogOutputs(manager);

	}

	/**
	 * Whether this source is attached to a manager.
	 *
	 * @internal
	 */

	get attached(): boolean {

		return this.manager !== null;

	}

	/**
	 * Requires controls to return to neutral before contributing after a hidden-page pause.
	 *
	 * @param hidden - Whether the page is hidden.
	 */

	override setPageHidden(hidden: boolean): void {

		this.ignoreHeldOnNextSample ||= hidden;

		if(hidden) {

			for(const input of this.analogInputs.values()) {

				this.waitingForNeutral.add(input);

			}

		}

	}

	/**
	 * Clears reported analog values as part of a manager reset.
	 *
	 * @internal
	 */

	override resetInputState(): void {

		this.clearAnalogOutputs(this.manager);

	}

	/**
	 * The explicitly assigned index or the index most recently selected in automatic mode.
	 * `null` indicates that the source has no controller.
	 */

	get index(): number | null {

		return this.assignment === "auto" ? this.gamepad?.index ?? null : this.assignment;

	}

	/**
	 * The window that supplies the manager's DOM input and gamepad events.
	 */

	private get view(): Window | null {

		return this.manager?.domElement?.ownerDocument.defaultView ?? globalThis.window ?? null;

	}

	/**
	 * Begins using an explicit controller assignment and clears the previous controller's analog values and held buttons
	 * without firing digital release bindings. Assign a connected standard-mapped controller.
	 *
	 * The next update clears the assignment if the slot is unavailable. A disconnect leaves the source unassigned until
	 * the app calls this method again.
	 *
	 * @remarks Calls on a disposed source are ignored.
	 * @param index - The browser gamepad index, or `null` to unassign the source.
	 * @throws {RangeError} If the index is neither `null` nor a nonnegative safe integer.
	 */

	assign(index: number | null): void {

		if(this.disposed) {

			return;

		}

		if(index !== null && (!Number.isSafeInteger(index) || index < 0)) {

			throw new RangeError("A gamepad index must be a nonnegative safe integer");

		}

		const previous = this.gamepad;
		this.assignment = index;
		this.gamepad = null;
		this.observeDisconnect(index === null || this.manager === null ? null : this.view);

		if(previous !== null) {

			this.clearInputs();

		}

	}

	/**
	 * Polls one sample from the attached source. Reports releases, then presses, then analog values.
	 *
	 * @remarks Returns immediately when the associated document is hidden.
	 * @param timeStamp - The sample time in milliseconds on the same clock as DOM events.
	 */

	update(timeStamp = performance.now()): void {

		if(this.manager === null) {

			return;

		}

		const view = this.view;

		if(view?.document.hidden !== true) {

			this.sample(readGamepads(view?.navigator ?? globalThis.navigator), view, timeStamp);

		}

	}

	/**
	 * Polls the browser once and updates the attached sources in order.
	 *
	 * @param sources - The sources to update. Their managers must use the same window.
	 * @param timeStamp - The sample time in milliseconds on the same clock as DOM events.
	 */

	static updateAll(sources: readonly GamepadSource[], timeStamp = performance.now()): void {

		let first: GamepadSource | null = null;

		for(const source of sources) {

			if(source.manager !== null) {

				first = source;
				break;

			}

		}

		if(first === null) {

			return;

		}

		const view = first.view;

		if(view?.document.hidden === true) {

			return;

		}

		const gamepads = readGamepads(view?.navigator ?? globalThis.navigator);

		for(const source of sources) {

			source.sample(gamepads, view, timeStamp);

		}

	}

	/**
	 * Reads this source's slot from the shared snapshot and applies its input changes.
	 *
	 * @param gamepads - The gamepad slots returned by the browser for this tick.
	 * @param view - The window that supplied the snapshot, if available.
	 * @param timeStamp - The time of the sample.
	 */

	private sample(gamepads: readonly (Gamepad | null)[], view: Window | null, timeStamp: number): void {

		if(this.manager === null) {

			return;

		}

		const ignoreHeldButtons = this.ignoreHeldOnNextSample;
		this.ignoreHeldOnNextSample = false;

		if(this.assignment === null) {

			return;

		}

		const previous = this.gamepad;
		const candidate = gamepads[this.index ?? -1];
		const automatic = this.assignment === "auto";
		const matches = isStandardGamepad(candidate) && (previous === null || (
			previous.connected && previous.id === candidate.id && (automatic || view === this.sampleView)
		));

		if(!matches && !automatic) {

			this.assign(null);
			return;

		}

		const gamepad = matches ? candidate : gamepads.find(isStandardGamepad) ?? null;
		this.gamepad = gamepad;
		this.sampleView = view;

		if(!automatic) {

			this.observeDisconnect(view);

		}

		if(!matches && previous !== null) {

			this.clearInputs();

		}

		if(gamepad !== null && this.gamepad === gamepad) {

			const revision = ++this.analogRevision;
			this.updateButtons(gamepad, timeStamp, ignoreHeldButtons);

			if(this.manager !== null && revision === this.analogRevision) {

				this.updateAnalog(this.manager, gamepad, revision);

			}

		}

	}

	/**
	 * Moves the disconnect listener to the window supplying the assignment.
	 *
	 * @param view - The window to listen on, or `null` to stop listening.
	 */

	private observeDisconnect(view: Window | null): void {

		if(view !== this.disconnectView) {

			this.disconnectView?.removeEventListener("gamepaddisconnected", this);
			this.disconnectView = view;
			view?.addEventListener("gamepaddisconnected", this);

		}

	}

	/**
	 * Drops an explicit assignment even if an identical controller reuses the slot between ticks.
	 *
	 * @param event - The browser's notification for the disconnected controller.
	 * @internal
	 */

	handleEvent(event: GamepadEvent): void {

		if(this.assignment === event.gamepad.index) {

			this.assign(null);

		}

	}

	/**
	 * Compares a gamepad sample with the previously pressed buttons.
	 *
	 * @param gamepad - The gamepad snapshot.
	 * @param timeStamp - The time of the sample.
	 * @param ignoreHeldButtons - Whether buttons already down must be released and pressed again to trigger actions.
	 */

	private updateButtons(gamepad: Gamepad, timeStamp: number, ignoreHeldButtons: boolean): void {

		const manager = this.manager;

		if(manager === null) {

			return;

		}

		if(ignoreHeldButtons) {

			this.pressed.clear();

		}

		for(const index of this.pressed) {

			if(gamepad.buttons[index]?.pressed !== true) {

				this.pressed.delete(index);
				manager.releaseInput(this.buttons[index], this.id);

				// Action listeners can synchronously reassign or dispose the source.
				if(this.gamepad !== gamepad || this.manager !== manager) {

					return;

				}

			}

		}

		for(let index = 0; index < this.buttons.length; ++index) {

			if(gamepad.buttons[index]?.pressed === true && !this.pressed.has(index)) {

				this.pressed.add(index);

				if(ignoreHeldButtons) {

					continue;

				}

				manager.pressInput(this.buttons[index], timeStamp, this.id);

				if(this.gamepad !== gamepad || this.manager !== manager) {

					return;

				}

			}

		}

	}

	/**
	 * Reports changed values after button transitions have applied any context and requirement changes.
	 *
	 * @param manager - The manager receiving the sample.
	 * @param gamepad - The current sample.
	 * @param revision - The revision identifying this sample.
	 */

	private updateAnalog(manager: InputManager, gamepad: Gamepad, revision: number): void {

		const outputs = this.analogOutputs;

		if(outputs === null) {

			return;

		}

		for(const [control, input] of this.analogInputs) {

			if(revision !== this.analogRevision) {

				return;

			}

			const value = readAnalog(gamepad, control, manager.settings.gamepad);
			const neutral = typeof value === "number" ? value === 0 : value.x === 0 && value.y === 0;

			if(this.waitingForNeutral.has(input)) {

				if(neutral) {

					this.waitingForNeutral.delete(input);

				}

				continue;

			}

			let action = neutral ? null : manager.matchAnalog(input);
			const previous = outputs.get(input);

			if(previous?.action === action && sameAnalogValue(previous.value, value)) {

				continue;

			}

			if(previous !== undefined && previous.action !== action) {

				outputs.delete(input);
				endAnalogOutput(manager, input, previous);

				if(revision !== this.analogRevision) {

					return;

				}

				// A neutral-event listener may change the winning binding before the new value is dispatched.
				action = neutral ? null : manager.matchAnalog(input);

			}

			if(action !== null) {

				outputs.set(input, { action, value });

				// Keep the cached value independent of the event payload.
				manager.dispatchEvent({
					type: "analog",
					action,
					input,
					value: (typeof value === "number") ? value : { ...value }
				});

			}

		}

	}

	/**
	 * Clears this source's analog contributions before another sample can publish new values.
	 *
	 * @param manager - The manager that received the previous values, if attached.
	 */

	private clearAnalogOutputs(manager: InputManager | null): void {

		++this.analogRevision;
		const outputs = this.analogOutputs;

		if(outputs === null || outputs.size === 0) {

			return;

		}

		this.analogOutputs = null;

		try {

			if(manager !== null) {

				for(const [input, output] of outputs) {

					endAnalogOutput(manager, input, output);

				}

			}

		} finally {

			outputs.clear();
			this.analogOutputs = outputs;

		}

	}

	/**
	 * Clears analog values and pressed buttons without firing digital release bindings.
	 *
	 * @param manager - The manager whose input state held the buttons.
	 */

	private clearInputs(manager = this.manager): void {

		this.pressed.clear();
		this.clearAnalogOutputs(manager);
		manager?.resetGamepadInputs(this.id, this.prefix, this.buttons);

	}

	/**
	 * Permanently stops polling and clears gamepad input.
	 */

	dispose(): void {

		const manager = this.manager;
		this.disposed = true;
		this.assignment = null;
		this.gamepad = null;
		this.detach();
		this.clearInputs(manager);

	}

}
