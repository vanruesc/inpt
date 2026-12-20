import { GamepadButton, GamepadSource } from "inpt";

/**
 * Maps button names to their indices in the browser's standard layout.
 */

const standardButtons = [
	GamepadButton.SOUTH,
	GamepadButton.EAST,
	GamepadButton.WEST,
	GamepadButton.NORTH,
	GamepadButton.LEFT_SHOULDER,
	GamepadButton.RIGHT_SHOULDER,
	GamepadButton.LEFT_TRIGGER,
	GamepadButton.RIGHT_TRIGGER,
	GamepadButton.SELECT,
	GamepadButton.START,
	GamepadButton.LEFT_STICK,
	GamepadButton.RIGHT_STICK,
	GamepadButton.D_PAD_UP,
	GamepadButton.D_PAD_DOWN,
	GamepadButton.D_PAD_LEFT,
	GamepadButton.D_PAD_RIGHT,
	GamepadButton.HOME
];

/**
 * The subset of the browser's Gamepad object used by GamepadSource.
 */

interface MockGamepad {

	readonly index: number;
	readonly id: string;
	readonly mapping: string;
	readonly connected: boolean;
	axes: number[];
	readonly buttons: readonly { pressed: boolean; value: number }[];

}

/**
 * Mock gamepad options.
 */

interface MockGamepadOptions {

	readonly id?: string;
	readonly mapping?: string;
	readonly pressed?: readonly GamepadButton[];

}

/**
 * Controls the gamepad slots returned by the browser. Tests specify pressed buttons by name.
 */

export class MockGamepads {

	private readonly slots: (MockGamepad | null)[];
	private readCount: number;

	/**
	 * Overrides `navigator.getGamepads()` for the lifetime of the test page.
	 */

	constructor() {

		this.slots = [];
		this.readCount = 0;

		Object.defineProperty(navigator, "getGamepads", { value: () => {

			++this.readCount;
			return this.slots;

		} });

	}

	/**
	 * The total number of calls to the mocked `navigator.getGamepads()`.
	 */

	get reads(): number {

		return this.readCount;

	}

	/**
	 * Adds a controller to the given slot for the next poll. Any skipped slots are empty.
	 * Defaults to the slot index as the ID, standard mapping and no pressed buttons.
	 */

	connect(index: number, { id = String(index), mapping = "standard", pressed = [] }: MockGamepadOptions = {}): void {

		while(this.slots.length < index) {

			this.slots.push(null);

		}

		const buttons = standardButtons.map(() => ({ pressed: false, value: 0 }));
		this.slots[index] = { index, id, mapping, connected: true, axes: [0, 0, 0, 0], buttons };
		this.setPressed(index, ...pressed);

	}

	/**
	 * Sets which buttons are pressed on a connected controller. All other buttons are released.
	 */

	setPressed(index: number, ...pressed: GamepadButton[]): void {

		const gamepad = this.get(index);

		for(const [buttonIndex, button] of standardButtons.entries()) {

			const down = pressed.includes(button);
			gamepad.buttons[buttonIndex].pressed = down;
			gamepad.buttons[buttonIndex].value = down ? 1 : 0;

		}

	}

	/**
	 * Sets the axes in standard mapping order.
	 */

	setAxes(index: number, ...axes: number[]): void {

		this.get(index).axes = axes;

	}

	/**
	 * Sets a button's analog travel independently of its pressed flag.
	 */

	setButtonValue(index: number, button: GamepadButton, value: number): void {

		this.get(index).buttons[standardButtons.indexOf(button)].value = value;

	}

	/**
	 * Reads a connected mock controller.
	 */

	private get(index: number): MockGamepad {

		const gamepad = this.slots[index];

		if(gamepad === null || gamepad === undefined) {

			throw new Error(`No mock gamepad connected at index ${index}`);

		}

		return gamepad;

	}

	/**
	 * Empties the slot silently so tests can detect removal on the next poll.
	 */

	remove(index: number): void {

		this.slots[index] = null;

	}

	/**
	 * Empties the slot and dispatches `gamepaddisconnected` synchronously with the removed controller.
	 */

	disconnect(index: number): void {

		const gamepad = this.slots[index];
		this.remove(index);
		window.dispatchEvent(Object.assign(new Event("gamepaddisconnected"), { gamepad }));

	}

}

/**
 * Updates one source, then returns and clears the buffered events.
 */

export function pollGamepad(source: GamepadSource, events: string[]): string[] {

	source.update();
	return events.splice(0);

}

/**
 * Updates the sources together from one browser sample, then returns and clears the buffered events.
 *
 * @param timeStamp - The sample time in milliseconds. Defaults to `performance.now()`.
 */

export function pollGamepads(sources: readonly GamepadSource[], events: string[], timeStamp?: number): string[] {

	GamepadSource.updateAll(sources, timeStamp);
	return events.splice(0);

}

/**
 * Records buffered events and the number of browser reads for each manual poll.
 * Each `tick()` uses its zero-based index as the sample time in milliseconds.
 */

export function recordGamepadPolls(sources: readonly GamepadSource[], gamepads: MockGamepads, events: string[]) {

	const eventsByTick: string[][] = [];
	const readsByTick: number[] = [];

	return {
		eventsByTick,
		readsByTick,
		tick() {

			const previousReads = gamepads.reads;
			eventsByTick.push(pollGamepads(sources, events, eventsByTick.length));
			readsByTick.push(gamepads.reads - previousReads);

		}
	};

}
