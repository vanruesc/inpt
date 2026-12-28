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
	 * The source attachments holding each control.
	 */

	private readonly owners: Map<PhysicalInput, Set<number>>;

	/**
	 * The progress of each sequence in the registry.
	 */

	private readonly sequences: Map<SequenceBinding, SequenceProgress>;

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
		this.owners = new Map();
		this.sequences = new Map();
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

		return this.sequences.get(sequence)?.step === sequence.inputs.length - 1;

	}

	/**
	 * Checks whether a source still holds an input after action listeners have run.
	 *
	 * @param input - The physical input.
	 * @param source - The source attachment ID.
	 * @return Whether that source still owns the hold.
	 */

	heldBy(input: PhysicalInput, source: number): boolean {

		return this.owners.get(input)?.has(source) === true;

	}

	/**
	 * Records a press and returns whether the input was newly held.
	 *
	 * @param input - The physical input.
	 * @param source - The source attachment ID.
	 * @return Whether the input transitioned to held.
	 */

	press(input: PhysicalInput, source: number): boolean {

		const owners = this.owners.get(input);

		if(owners !== undefined) {

			owners.add(source);
			return false;

		}

		this.owners.set(input, new Set([source]));
		const index = ++this.pressIndex;
		this.indices.set(input, index);

		const modifier = getModifierKey(input)?.modifier;

		if(modifier !== undefined && !this.indices.has(modifier)) {

			// Give the modifier one index for the entire time either side is held.
			this.indices.set(modifier, index);

		}

		return true;

	}

	/**
	 * Records a release and returns whether the input is no longer held.
	 *
	 * @param input - The physical input.
	 * @param source - The source attachment ID.
	 * @return Whether the input transitioned to released.
	 */

	release(input: PhysicalInput, source: number): boolean {

		const owners = this.owners.get(input);

		if(owners === undefined || !owners.delete(source) || owners.size > 0) {

			return false;

		}

		this.owners.delete(input);
		this.indices.delete(input);

		const modifierKey = getModifierKey(input);

		if(modifierKey !== undefined && !this.indices.has(modifierKey.otherKey)) {

			this.indices.delete(modifierKey.modifier);

		}

		return true;

	}

	/**
	 * Removes a source's holds and discards interrupted sequences.
	 *
	 * @param source - The source attachment ID.
	 * @param controllerPrefix - The controller namespace and separator, or `null` to cancel only by attachment.
	 * @return Whether any holds or sequence progress were removed.
	 */

	cancelSource(source: number, controllerPrefix: string | null): boolean {

		let changed = false;

		for(const [input, owners] of this.owners) {

			if(owners.has(source)) {

				this.release(input, source);
				changed = true;

			}

		}

		for(const [sequence, progress] of this.sequences) {

			// Controller replacement also interrupts sequences awaiting a step from that controller.
			if(progress.sources.has(source) || (controllerPrefix !== null &&
				sequence.inputs.some(input => typeof input === "string" && input.startsWith(controllerPrefix)))) {

				this.sequences.delete(sequence);
				changed = true;

			}

		}

		return changed;

	}

	/**
	 * Advances all registered sequences before matching actions for a fresh press.
	 *
	 * @param sequences - The current sequence bindings.
	 * @param input - The physical input that was pressed.
	 * @param time - The time of the press, in milliseconds.
	 * @param source - The source attachment ID.
	 */

	advanceSequences(sequences: readonly SequenceBinding[], input: PhysicalInput, time: number, source: number): void {

		for(const sequence of sequences) {

			this.advanceSequence(sequence, input, time, source);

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
	 * @param source - The source attachment ID.
	 */

	private advanceSequence(sequence: SequenceBinding, input: PhysicalInput, time: number, source: number): void {

		const { inputs, maxGap = defaultSequenceGap } = sequence;
		const progress = this.sequences.get(sequence);

		if(progress !== undefined &&
			progress.step < inputs.length - 1 &&
			time - progress.timeStamp <= maxGap &&
			this.indices.get(inputs[progress.step]) !== progress.pressIndex &&
			this.matchesPress(inputs[progress.step + 1], input)) {

			++progress.step;

			progress.pressIndex = this.pressIndex;
			progress.timeStamp = time;
			progress.sources.add(source);

		} else if(this.matchesPress(inputs[0], input)) {

			this.sequences.set(sequence, {
				step: 0,
				pressIndex: this.pressIndex,
				timeStamp: time,
				sources: new Set([source])
			});

		} else {

			this.sequences.delete(sequence);

		}

	}

	/**
	 * Drops unfinished and completed sequences while preserving the held inputs and their press order.
	 */

	clearSequences(): void {

		this.sequences.clear();

	}

	/**
	 * Clears all held inputs and sequence progress.
	 */

	clear(): void {

		this.indices.clear();
		this.owners.clear();
		this.clearSequences();
		this.pressIndex = 0;
		this.activePointerCount = 0;

	}

}
