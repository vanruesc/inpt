import { Disposable } from "./Disposable.js";
import { GamepadButton } from "./enums/GamepadButton.js";
import { GamepadInput } from "./GamepadInput.js";
import type { InputManager } from "./InputManager.js";
import { InputSource } from "./InputSource.js";

/**
 * Standard button names indexed by their browser button index.
 */

const standardButtons = Object.values(GamepadButton);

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
 * The manager's binding and input state at the start of a gamepad poll.
 */

interface GamepadPoll {

	/**
	 * The identity of the eligible binding layers.
	 */

	readonly bindings: object;

	/**
	 * The input revision used to avoid carrying holds across an input reset.
	 */

	readonly inputRevision: number;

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
 * Reports {@link GamepadButton | standard gamepad buttons}. The manager polls its attached gamepads together.
 * Set `manager.settings.gamepad.pollingRateHz` to zero to poll with {@link update} or {@link updateAll}.
 * Polling skips hidden documents. Buttons held on return need a release and fresh press to trigger actions.
 * If a context changes during a poll, remaining new presses can match holds on the next poll.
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
	 * The manager receiving this source's input.
	 */

	private manager: InputManager | null;

	/**
	 * Button indices that were pressed in the last sample.
	 */

	private readonly pressed: Set<number>;

	/**
	 * Buttons first seen after a context change, eligible for held actions on the next sample.
	 */

	private readonly deferredPresses: Set<number>;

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
		this.manager = null;
		this.pressed = new Set();
		this.deferredPresses = new Set();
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
	 */

	override detach(): void {

		const manager = this.manager;

		// A caller can disable the manager before its visibility listener runs.
		this.ignoreHeldOnNextSample ||= this.view?.document.hidden === true;
		this.manager = null;
		this.deferredPresses.clear();
		this.observeDisconnect(null);

		manager?.stopGamepadPollingIfIdle();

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
	 * Requires a fresh press for buttons already down when polling resumes.
	 *
	 * @param hidden - Whether the page is hidden.
	 */

	override setPageHidden(hidden: boolean): void {

		this.ignoreHeldOnNextSample ||= hidden;

	}

	/**
	 * Drops deferred presses on a reset. Buttons already down still need a fresh press.
	 *
	 * @internal
	 */

	override resetInputState(): void {

		this.deferredPresses.clear();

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
	 * Begins using an explicit controller assignment and clears the previous controller's held buttons without
	 * firing release bindings. Assign a connected standard-mapped controller. The next update clears the assignment
	 * if the slot is unavailable. A disconnect leaves the source unassigned until the app calls this method again.
	 * Calls on a disposed source are ignored.
	 *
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
	 * Polls one sample from the attached source. Reports releases before presses, in standard button order.
	 *
	 * @remarks Returns immediately when the associated document is hidden.
	 * @param timeStamp - The sample time in milliseconds on the same clock as DOM events.
	 */

	update(timeStamp = performance.now()): void {

		const manager = this.manager;

		if(manager === null) {

			return;

		}

		const view = this.view;

		if(view?.document.hidden !== true) {

			const poll = { bindings: manager.bindingSnapshot, inputRevision: manager.inputRevision };
			this.sample(readGamepads(view?.navigator ?? globalThis.navigator), view, timeStamp, poll);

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
		// A button can change the bindings before this sample reaches the next controller.
		const polls = new Map<InputManager, GamepadPoll>();

		for(const source of sources) {

			const manager = source.manager;

			if(manager !== null) {

				first ??= source;
				polls.set(manager, { bindings: manager.bindingSnapshot, inputRevision: manager.inputRevision });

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

			const poll = source.manager === null ? undefined : polls.get(source.manager);

			if(poll !== undefined) {

				source.sample(gamepads, view, timeStamp, poll);

			}

		}

	}

	/**
	 * Reads this source's slot from the shared snapshot and applies button transitions.
	 *
	 * @param gamepads - The gamepad slots returned by the browser for this tick.
	 * @param view - The window that supplied the snapshot, if available.
	 * @param timeStamp - The time of the sample.
	 * @param poll - The manager's state at the start of the poll.
	 */

	private sample(gamepads: readonly (Gamepad | null)[], view: Window | null, timeStamp: number,
		poll: GamepadPoll): void {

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

			this.updateButtons(gamepad, timeStamp, poll, ignoreHeldButtons);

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
	 * @param poll - The manager's state at the start of the poll.
	 * @param ignoreHeldButtons - Whether buttons already down must be released and pressed again to trigger actions.
	 */

	private updateButtons(gamepad: Gamepad, timeStamp: number, poll: GamepadPoll, ignoreHeldButtons: boolean): void {

		const manager = this.manager;

		if(manager === null) {

			return;

		}

		if(ignoreHeldButtons) {

			this.pressed.clear();
			this.deferredPresses.clear();

		}

		for(const index of this.pressed) {

			if(gamepad.buttons[index]?.pressed === true) {

				continue;

			}

			this.pressed.delete(index);
			this.deferredPresses.delete(index);
			const input = this.buttons[index];

			if(poll.bindings === manager.bindingSnapshot) {

				manager.releaseInput(input, this.id);

			} else {

				// A release still ends the hold when its one-shot trigger is suppressed.
				manager.setGamepadHold(input, this.id, false);

			}

			// Action listeners can synchronously reassign or dispose the source.
			if(this.gamepad !== gamepad || this.manager !== manager) {

				return;

			}

		}

		// These buttons were observed before the fresh presses in this sample.
		for(const index of this.deferredPresses) {

			if(poll.bindings !== manager.bindingSnapshot) {

				break;

			}

			this.deferredPresses.delete(index);
			manager.setGamepadHold(this.buttons[index], this.id, true);

			if(this.gamepad !== gamepad || this.manager !== manager) {

				return;

			}

		}

		for(let index = 0; index < this.buttons.length; ++index) {

			if(gamepad.buttons[index]?.pressed !== true || this.pressed.has(index)) {

				continue;

			}

			this.pressed.add(index);

			if(ignoreHeldButtons) {

				continue;

			}

			if(poll.bindings !== manager.bindingSnapshot) {

				// Only carry new holds across a context switch that preserved input state.
				if(poll.inputRevision === manager.inputRevision) {

					this.deferredPresses.add(index);

				}

				continue;

			}

			manager.pressInput(this.buttons[index], timeStamp, this.id);

			if(this.gamepad !== gamepad || this.manager !== manager) {

				return;

			}

		}

	}

	/**
	 * Clears pressed buttons without firing release bindings.
	 *
	 * @param manager - The manager whose input state held the buttons.
	 */

	private clearInputs(manager = this.manager): void {

		this.pressed.clear();
		this.deferredPresses.clear();
		manager?.resetGamepadInputs(this.id, this.prefix, this.buttons);

	}

	/**
	 * Permanently stops polling and clears held gamepad buttons.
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
