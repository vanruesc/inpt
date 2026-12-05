import { InputDevice, PointerDevice } from "../enums/InputDevice.js";
import { KeyCode } from "../enums/KeyCode.js";
import { Modifier } from "../enums/Modifier.js";
import { PointerButton } from "../enums/PointerButton.js";
import { SequenceBinding } from "../settings/bindings/SequenceBinding.js";
import { Input } from "./Input.js";
import { ModifierInfo } from "./ModifierInfo.js";
import { PointerMovement } from "./PointerMovement.js";
import { SequenceProgress } from "./SequenceProgress.js";

/**
 * Tracks held inputs and the progress of released-step sequences.
 *
 * @group Core
 * @internal
 */

export class InputState {

	/**
	 * Modifier key meta information.
	 */

	private readonly modifierInfo: ModifierInfo;

	/**
	 * The press index of each held input.
	 */

	private readonly indices: Map<Input, number>;

	/**
	 * The pointers holding each button. Touch and pen can hold the same button concurrently.
	 */

	private readonly pointers: Map<PointerButton, Set<number>>;

	/**
	 * The progress of each sequence in the registry.
	 */

	private readonly sequences: Map<SequenceBinding, SequenceProgress>;

	/**
	 * The sequences completed by the most recent fresh press.
	 */

	private readonly completedSequences: Set<SequenceBinding>;

	/**
	 * The most recent press index.
	 */

	private pressIndex: number;

	/**
	 * The active pointers and their movement references.
	 */

	readonly pointerMovement: PointerMovement;

	/**
	 * Constructs an empty input state.
	 */

	constructor() {

		this.modifierInfo = new ModifierInfo();
		this.indices = new Map();
		this.pointers = new Map();
		this.sequences = new Map();
		this.completedSequences = new Set();
		this.pressIndex = 0;
		this.pointerMovement = new PointerMovement();

	}

	/**
	 * Returns the number of non-mouse pointers eligible for gestures.
	 *
	 * @return The eligible pointer count.
	 */

	activePointerCount(): number {

		return this.pointerMovement.gesturePointerCount;

	}

	/**
	 * Records a press and returns whether the input was newly held.
	 *
	 * @param device - The originating keyboard or pointer device.
	 * @param input - A physical key or pointer button.
	 * @param pointerId - The source of a pointer button, when applicable.
	 * @return Whether the input transitioned to held.
	 */

	press(device: InputDevice.KEY | PointerDevice, input: KeyCode | PointerButton, pointerId = -1): boolean {

		if(device !== InputDevice.KEY) {

			const button = input as PointerButton;
			let pointers = this.pointers.get(button);

			if(pointers === undefined) {

				pointers = new Set();
				this.pointers.set(button, pointers);

			}

			pointers.add(pointerId);

		}

		if(this.indices.has(input)) {

			return false;

		}

		const index = ++this.pressIndex;
		this.indices.set(input, index);

		const modifier = device === InputDevice.KEY ? this.modifierInfo.modifiers.get(input) : undefined;

		if(modifier !== undefined && !this.indices.has(modifier)) {

			// Give the modifier one index for the entire time either side is held.
			this.indices.set(modifier, index);

		}

		return true;

	}

	/**
	 * Records a release and returns whether the input is no longer held.
	 *
	 * @param device - The originating keyboard or pointer device.
	 * @param input - A physical key or pointer button.
	 * @param pointerId - The source of a pointer button, when applicable.
	 * @return Whether the input transitioned to released.
	 */

	release(device: InputDevice.KEY | PointerDevice, input: KeyCode | PointerButton, pointerId = -1): boolean {

		if(device !== InputDevice.KEY) {

			const button = input as PointerButton;
			const pointers = this.pointers.get(button);

			if(pointers === undefined || !pointers.delete(pointerId) || pointers.size > 0) {

				return false;

			}

			this.pointers.delete(button);

		}

		const released = this.indices.delete(input);
		const modifier = device === InputDevice.KEY ? this.modifierInfo.modifiers.get(input) : undefined;

		if(modifier !== undefined && this.modifierInfo.modifierKeys.get(modifier)!.every(key => !this.indices.has(key))) {

			this.indices.delete(modifier);

		}

		return released;

	}

	/**
	 * Checks whether input requirements are held, optionally in increasing press order.
	 *
	 * @param inputs - The required inputs.
	 * @param ordered - Whether to compare their press order.
	 * @return Whether every requirement is satisfied.
	 */

	matches(inputs: readonly Input[], ordered = false): boolean {

		let previous = 0;

		for(const input of inputs) {

			const index = this.indices.get(input);

			if(index === undefined || (ordered && index <= previous)) {

				return false;

			}

			previous = index;

		}

		return true;

	}

	/**
	 * Checks whether a fresh physical press matches a primary input.
	 *
	 * @param primary - The required primary input.
	 * @param input - The physical input that was pressed.
	 * @return Whether this press started a hold of the primary input.
	 */

	matchesPress(primary: Input, input: KeyCode | PointerButton): boolean {

		return primary === input || (
			this.modifierInfo.modifiers.get(input) === primary &&
			this.indices.get(primary) === this.pressIndex
		);

	}

	/**
	 * Checks whether a recorded key release ended a hold of the primary key or modifier.
	 *
	 * @param primary - The key or modifier in the binding.
	 * @param input - The physical key that was just released.
	 * @return Whether the primary input was released.
	 */

	matchesRelease(primary: KeyCode | Modifier, input: KeyCode): boolean {

		return primary === input || (
			this.modifierInfo.modifiers.get(input) === primary &&
			!this.indices.has(primary)
		);

	}

	/**
	 * Advances all registered sequences before matching actions for a fresh press.
	 *
	 * @param sequences - The current sequence bindings.
	 * @param input - The physical input that was pressed.
	 * @param time - The time of the press, in milliseconds.
	 */

	advanceSequences(sequences: readonly SequenceBinding[], input: KeyCode | PointerButton, time: number): void {

		this.completedSequences.clear();

		for(const sequence of sequences) {

			if(this.advanceSequence(sequence, input, time)) {

				this.completedSequences.add(sequence);

			}

		}

	}

	/**
	 * Checks whether a sequence completed on the most recent press.
	 *
	 * @param sequence - The sequence binding.
	 * @return Whether the sequence just completed.
	 */

	matchesSequence(sequence: SequenceBinding): boolean {

		return this.completedSequences.has(sequence);

	}

	/**
	 * Advances a released-step sequence on a fresh press.
	 *
	 * The previous step's press index changes if it was released and pressed again.
	 *
	 * @param sequence - The sequence binding.
	 * @param input - The physical input that was pressed.
	 * @param time - The time of the press, in milliseconds.
	 * @return Whether the sequence just completed.
	 */

	private advanceSequence(sequence: SequenceBinding, input: KeyCode | PointerButton, time: number): boolean {

		const { inputs, maxGap = 1000 } = sequence;
		const progress = this.sequences.get(sequence);
		let step = 0;

		if(progress !== undefined &&
			time - progress.time <= maxGap &&
			this.indices.get(inputs[progress.step]) !== progress.pressIndex &&
			this.matchesPress(inputs[progress.step + 1], input)) {

			step = progress.step + 1;

		} else if(!this.matchesPress(inputs[0], input)) {

			this.sequences.delete(sequence);
			return false;

		}

		if(step === inputs.length - 1) {

			this.sequences.delete(sequence);
			return true;

		}

		this.sequences.set(sequence, { step, pressIndex: this.pressIndex, time });
		return false;

	}

	/**
	 * Clears all held inputs and sequence progress.
	 */

	clear(): void {

		this.indices.clear();
		this.pointers.clear();
		this.sequences.clear();
		this.completedSequences.clear();
		this.pressIndex = 0;
		this.pointerMovement.clear();

	}

}
