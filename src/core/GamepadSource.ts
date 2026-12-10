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
 * Reports digital buttons from one gamepad with the standard mapping. The caller sets the polling cadence
 * by calling {@link update} on each input tick. The first available standard gamepad is used until it disconnects.
 *
 * Bind buttons using names like `gamepad:South`. The available controls are `South`, `East`, `West`, `North`,
 * `LeftShoulder`, `RightShoulder`, `LeftTrigger`, `RightTrigger`, `Select`, `Start`, `LeftStick`,
 * `RightStick`, `DPadUp`, `DPadDown`, `DPadLeft`, `DPadRight`, and `Home`. Triggers use their digital
 * pressed state and stick names refer to the stick buttons.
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
	 * The most recently sampled gamepad.
	 */

	private gamepad: Gamepad | undefined;

	/**
	 * Whether polling has been permanently stopped.
	 */

	private disposed: boolean;

	/**
	 * Attaches a gamepad source to a manager.
	 *
	 * @param manager - The manager that receives gamepad button transitions.
	 */

	constructor(manager: InputManager) {

		this.manager = manager;
		this.source = manager.addInputSource("gamepad");
		this.pressed = new Set();
		this.gamepad = undefined;
		this.disposed = false;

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

		const view = this.manager.domElement?.ownerDocument.defaultView;
		const gamepads = readGamepads(view?.navigator ?? globalThis.navigator);
		const previous = this.gamepad;

		let gamepad = previous === undefined ? undefined : gamepads[previous.index];

		if(gamepad?.connected !== true || gamepad.mapping !== "standard" || gamepad.id !== previous?.id) {

			gamepad = gamepads.find(candidate => candidate?.connected === true && candidate.mapping === "standard");
			this.pressed.clear();

			if(previous !== undefined) {

				this.source.reset();

			}

		}

		this.gamepad = gamepad ?? undefined;

		if(this.gamepad !== undefined && !this.disposed) {

			this.updateButtons(this.gamepad, timeStamp);

		}

	}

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

			}

		}

		for(const [index, button] of standardButtons.entries()) {

			if(gamepad.buttons[index]?.pressed === true && !this.pressed.has(index)) {

				this.pressed.add(index);
				this.source.press(button, timeStamp);

			}

		}

	}

	/**
	 * Stops polling and clears held gamepad buttons without firing release bindings.
	 */

	dispose(): void {

		this.disposed = true;
		this.source.dispose();

	}

}
