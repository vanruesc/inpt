import { Disposable } from "./Disposable.js";
import { InputManager } from "./InputManager.js";
import { InputSource } from "./InputSource.js";

/**
 * Control names in the order defined by the Gamepad API's standard mapping.
 */

const standardButtons = [
	"South",
	"East",
	"West",
	"North",
	"LeftShoulder",
	"RightShoulder",
	"LeftTrigger",
	"RightTrigger",
	"Select",
	"Start",
	"LeftStick",
	"RightStick",
	"DPadUp",
	"DPadDown",
	"DPadLeft",
	"DPadRight",
	"Home"
];

/**
 * Reads the current gamepads, treating an unavailable API or blocked permissions policy as no input.
 *
 * @param navigator - The navigator for the manager's window.
 * @return The current gamepads.
 */

function readGamepads(navigator: Navigator | undefined): readonly (Gamepad | null)[] {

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
 * Reports digital buttons from one gamepad with the standard mapping. Call {@link update} for one source or
 * {@link GamepadSource.updateAll} to share a browser snapshot across sources on each input tick.
 *
 * Bind buttons using names like `gamepad:South`. The available controls are `South`, `East`, `West`, `North`,
 * `LeftShoulder`, `RightShoulder`, `LeftTrigger`, `RightTrigger`, `Select`, `Start`, `LeftStick`,
 * `RightStick`, `DPadUp`, `DPadDown`, `DPadLeft`, `DPadRight`, and `Home`. Triggers use their digital
 * pressed state and stick names refer to the stick buttons.
 *
 * For multiple players on one manager, give each source a unique namespace and bind to distinct action names.
 * Keep those names in saved bindings and assign browser indices at runtime with {@link assign}.
 *
 * @group Core
 */

export class GamepadSource implements Disposable {

	/**
	 * The manager whose window supplies the gamepad snapshots.
	 */

	private readonly manager: InputManager;

	/**
	 * The input source used to report gamepad buttons.
	 */

	private readonly source: InputSource;

	/**
	 * Button indices that were pressed in the last sample.
	 */

	private readonly pressed: Set<number>;

	/**
	 * The explicit browser index, `null` while unassigned, or `undefined` in automatic mode.
	 */

	private assignment: number | null | undefined;

	/**
	 * The most recently sampled gamepad.
	 */

	private gamepad: Gamepad | undefined;

	/**
	 * The window that can report disconnection of the explicitly assigned controller.
	 */

	private disconnectView: Window | undefined;

	/**
	 * Whether polling has been permanently stopped.
	 */

	private disposed: boolean;

	/**
	 * Attaches a gamepad source to a manager.
	 *
	 * @param manager - The manager that receives gamepad button transitions.
	 * @param options - The browser index and binding namespace.
	 * @throws {RangeError} If a supplied index is neither `null` nor a nonnegative safe integer.
	 * @throws {TypeError} If the namespace is empty or contains a colon.
	 */

	constructor(manager: InputManager, { index, namespace = "gamepad" }: GamepadSourceOptions = {}) {

		this.manager = manager;
		this.source = manager.addInputSource(namespace);
		this.pressed = new Set();
		this.assignment = undefined;
		this.gamepad = undefined;
		this.disconnectView = undefined;
		this.disposed = false;

		if(index !== undefined) {

			this.assign(index);

		}

	}

	/**
	 * The explicitly assigned index or the index most recently selected in automatic mode.
	 * `null` indicates that the source has no controller.
	 */

	get index(): number | null {

		return this.assignment === undefined ? this.gamepad?.index ?? null : this.assignment;

	}

	/**
	 * The window that supplies the manager's DOM input and gamepad events.
	 */

	private get view(): Window | undefined {

		return this.manager.domElement?.ownerDocument.defaultView ?? globalThis.window;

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
		this.gamepad = undefined;
		this.pressed.clear();
		this.observeDisconnect(index === null ? undefined : this.view);

		if(previous !== undefined) {

			this.source.reset();

		}

	}

	/**
	 * Samples the current gamepad and reports button transitions. Releases are processed before presses in the same
	 * sample. Presses observed together are processed in standard button index order.
	 *
	 * @param timeStamp - The sample time in milliseconds on the same clock as DOM events.
	 * @defaultValue `performance.now()`
	 */

	update(timeStamp = performance.now()): void {

		if(this.disposed) {

			return;

		}

		const view = this.view;
		this.sample(readGamepads(view?.navigator ?? globalThis.navigator), view, timeStamp);

	}

	/**
	 * Reads one browser snapshot and updates every supplied source in order, using the same sample time for each.
	 * Empty lists and lists containing only disposed sources skip polling.
	 *
	 * @param sources - The sources to update. Their managers must use the same window.
	 * @param timeStamp - The sample time in milliseconds on the same clock as DOM events.
	 * @defaultValue `performance.now()`
	 */

	static updateAll(sources: readonly GamepadSource[], timeStamp = performance.now()): void {

		const first = sources.find(source => !source.disposed);

		if(first === undefined) {

			return;

		}

		const view = first.view;
		const gamepads = readGamepads(view?.navigator ?? globalThis.navigator);

		for(const source of sources) {

			source.sample(gamepads, view, timeStamp);

		}

	}

	/**
	 * Reads this source's slot from the shared snapshot and applies button transitions.
	 *
	 * @param gamepads - The gamepad slots returned by the browser for this tick.
	 * @param view - The window that supplied the snapshot, if available.
	 * @param timeStamp - The time of the sample.
	 */

	private sample(gamepads: readonly (Gamepad | null)[], view: Window | undefined, timeStamp: number): void {

		if(this.disposed || this.assignment === null) {

			return;

		}

		const previous = this.gamepad;
		const candidate = gamepads[this.index ?? -1];
		const automatic = this.assignment === undefined;
		const matches = isStandardGamepad(candidate) && (previous === undefined || (
			previous.connected && previous.id === candidate.id && (automatic || view === this.disconnectView)
		));

		if(!matches && !automatic) {

			this.assign(null);
			return;

		}

		const gamepad = matches ? candidate : gamepads.find(isStandardGamepad);
		this.gamepad = gamepad;

		if(!automatic) {

			this.observeDisconnect(view);

		}

		if(!matches && previous !== undefined) {

			this.pressed.clear();
			this.source.reset();

		}

		if(gamepad !== undefined && this.gamepad === gamepad) {

			this.updateButtons(gamepad, timeStamp);

		}

	}

	/**
	 * Moves the disconnect listener to the window supplying the assignment.
	 *
	 * @param view - The window to listen on, or `undefined` to stop listening.
	 */

	private observeDisconnect(view: Window | undefined): void {

		if(view !== this.disconnectView) {

			this.disconnectView?.removeEventListener("gamepaddisconnected", this.handleDisconnect);
			this.disconnectView = view;
			view?.addEventListener("gamepaddisconnected", this.handleDisconnect);

		}

	}

	/**
	 * Drops an explicit assignment even if an identical controller reuses the slot between ticks.
	 *
	 * @param event - The browser's notification for the disconnected controller.
	 */

	private readonly handleDisconnect = (event: GamepadEvent): void => {

		if(this.assignment === event.gamepad.index) {

			this.assign(null);

		}

	};

	/**
	 * Compares a gamepad sample with the previously pressed buttons.
	 *
	 * @param gamepad - The gamepad snapshot.
	 * @param timeStamp - The time of the sample.
	 */

	private updateButtons(gamepad: Gamepad, timeStamp: number): void {

		for(const index of this.pressed) {

			if(gamepad.buttons[index]?.pressed !== true) {

				this.pressed.delete(index);
				this.source.release(standardButtons[index]);

				// Action listeners can synchronously reassign or dispose the source.
				if(this.gamepad !== gamepad) {

					return;

				}

			}

		}

		for(const [index, button] of standardButtons.entries()) {

			if(gamepad.buttons[index]?.pressed === true && !this.pressed.has(index)) {

				this.pressed.add(index);
				this.source.press(button, timeStamp);

				if(this.gamepad !== gamepad) {

					return;

				}

			}

		}

	}

	/**
	 * Stops polling and clears held gamepad buttons without firing release bindings.
	 */

	dispose(): void {

		this.disposed = true;
		this.assignment = null;
		this.gamepad = undefined;
		this.pressed.clear();
		this.observeDisconnect(undefined);
		this.source.dispose();

	}

}
