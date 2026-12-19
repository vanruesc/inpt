import { KeyCode } from "../inputs/enums/KeyCode.js";
import { getModifierKey, Modifier } from "../inputs/enums/Modifier.js";
import { GamepadInput } from "../inputs/GamepadInput.js";
import { Input } from "../inputs/Input.js";
import { PhysicalInput } from "../inputs/PhysicalInput.js";
import { defaultSequenceGap, SequenceBinding } from "../settings/bindings/SequenceBinding.js";
import { ReadonlyInputState } from "./ReadonlyInputState.js";
import { SequenceProgress } from "./SequenceProgress.js";

/**
 * Tracks held inputs and the progress of released-step sequences.
 *
 * @internal
 */

export class InputState implements ReadonlyInputState {

	/**
	 * The press index of each held input.
	 */

	private readonly indices: Map<Input, number>;

	/**
	 * The pointers or external sources holding each shared control.
	 */

	private readonly sources: Map<PhysicalInput, Set<number | symbol>>;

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
	 * The gesture-eligible contact count at the latest held binding reconciliation.
	 */

	activePointerCount: number;

	/**
	 * Constructs an empty input state.
	 */

	constructor() {

		this.indices = new Map();
		this.sources = new Map();
		this.sequences = new Map();
		this.completedSequences = new Set();
		this.pressIndex = 0;
		this.activePointerCount = 0;

	}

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

	matchesPress(primary: Input, input: PhysicalInput): boolean {

		return primary === input || (
			getModifierKey(input)?.modifier === primary &&
			this.indices.get(primary) === this.pressIndex
		);

	}

	matchesRelease(primary: KeyCode | Modifier | GamepadInput, input: KeyCode | GamepadInput): boolean {

		return primary === input || (
			getModifierKey(input)?.modifier === primary &&
			!this.indices.has(primary)
		);

	}

	matchesSequence(sequence: SequenceBinding): boolean {

		return this.completedSequences.has(sequence);

	}

	/**
	 * Records a press and returns whether the input was newly held.
	 *
	 * @param input - The physical input.
	 * @param source - The pointer ID or external source token. Keyboard input omits the source.
	 * @return Whether the input transitioned to held.
	 */

	press(input: PhysicalInput, source: number | symbol | null = null): boolean {

		if(source !== null) {

			let sources = this.sources.get(input);

			if(sources === undefined) {

				sources = new Set();
				this.sources.set(input, sources);

			}

			sources.add(source);

		}

		if(this.indices.has(input)) {

			return false;

		}

		const index = ++this.pressIndex;
		this.indices.set(input, index);

		if(source === null) {

			const modifier = getModifierKey(input)?.modifier;

			if(modifier !== undefined && !this.indices.has(modifier)) {

				// Give the modifier one index for the entire time either side is held.
				this.indices.set(modifier, index);

			}

		}

		return true;

	}

	/**
	 * Records a release and returns whether the input is no longer held.
	 *
	 * @param input - The physical input.
	 * @param source - The pointer ID or external source token. Keyboard input omits the source.
	 * @return Whether the input transitioned to released.
	 */

	release(input: PhysicalInput, source: number | symbol | null = null): boolean {

		if(source !== null) {

			const sources = this.sources.get(input);

			if(sources === undefined || !sources.delete(source) || sources.size > 0) {

				return false;

			}

			this.sources.delete(input);

		}

		const released = this.indices.delete(input);

		if(source === null) {

			const modifierKey = getModifierKey(input);

			if(modifierKey !== undefined && !this.indices.has(modifierKey.otherKey)) {

				this.indices.delete(modifierKey.modifier);

			}

		}

		return released;

	}

	/**
	 * Releases a disconnected source's controls and discards sequences using its namespace.
	 *
	 * @param source - The source's runtime identity.
	 * @param prefix - Its namespace with the separating colon.
	 * @param buttons - The source's namespaced buttons.
	 * @return Whether any logical controls were released.
	 */

	resetSource(source: symbol, prefix: string, buttons: readonly GamepadInput[]): boolean {

		let released = false;

		for(const input of buttons) {

			released = this.release(input, source) || released;

		}

		for(const sequence of this.sequences.keys()) {

			if(sequence.inputs.some(input => typeof input === "string" && input.startsWith(prefix))) {

				this.sequences.delete(sequence);

			}

		}

		return released;

	}

	/**
	 * Advances all registered sequences before matching actions for a fresh press.
	 *
	 * @param sequences - The current sequence bindings.
	 * @param input - The physical input that was pressed.
	 * @param time - The time of the press, in milliseconds.
	 */

	advanceSequences(sequences: readonly SequenceBinding[], input: PhysicalInput, time: number): void {

		this.completedSequences.clear();

		for(const sequence of sequences) {

			if(this.advanceSequence(sequence, input, time)) {

				this.completedSequences.add(sequence);

			}

		}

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

	private advanceSequence(sequence: SequenceBinding, input: PhysicalInput, time: number): boolean {

		const { inputs, maxGap = defaultSequenceGap } = sequence;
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
	 * Drops unfinished and completed sequences while preserving the held inputs and their press order.
	 */

	clearSequences(): void {

		this.sequences.clear();
		this.completedSequences.clear();

	}

	/**
	 * Clears all held inputs and sequence progress.
	 */

	clear(): void {

		this.indices.clear();
		this.sources.clear();
		this.clearSequences();
		this.pressIndex = 0;
		this.activePointerCount = 0;

	}

}
