import { EventTarget } from "synthetic-event";
import { InputState } from "../core/InputState.js";
import { ClickTriggerEvent } from "../enums/ClickTriggerEvent.js";
import { KeyCode } from "../enums/KeyCode.js";
import { PointerButton } from "../enums/PointerButton.js";
import { WheelRotation } from "../enums/WheelRotation.js";
import { Binding } from "./Binding.js";
import { BindingInput } from "./bindings/BindingInput.js";
import { BindingPrimary } from "./bindings/BindingPrimary.js";
import { ClickInput } from "./bindings/ClickInput.js";
import { RegisteredBinding } from "./bindings/RegisteredBinding.js";
import { SequenceInput } from "./bindings/SequenceInput.js";
import { normalizeInput } from "./bindings/normalizeInput.js";
import { BindingsJSON } from "./BindingsJSON.js";
import { ClickMatch } from "./ClickMatch.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * The registry of held inputs and one-shot triggers.
 *
 * @group Settings
 */

export class Bindings extends EventTarget<SettingsEventMap> {

	/**
	 * The current bindings in registration order.
	 */

	private current: RegisteredBinding[];

	/**
	 * The default bindings in registration order.
	 */

	private defaults: RegisteredBinding[];

	/**
	 * The sequence descriptors in the current bindings.
	 */

	private sequences: SequenceInput[];

	/**
	 * Constructs an empty registry.
	 */

	constructor() {

		super();
		this.current = [];
		this.defaults = [];
		this.sequences = [];

	}

	/**
	 * Adds a binding or updates its priority in place.
	 *
	 * @param input - The input descriptor.
	 * @param action - The action to bind.
	 * @param priority - The priority of the binding.
	 * @return This instance.
	 */

	bind(input: BindingInput, action: string, priority = 0): this {

		const binding = new RegisteredBinding({ input, action, priority });
		const index = this.current.findIndex(entry => entry.key === binding.key && entry.action === action);

		if(index < 0) {

			this.current.push(binding);

		} else if(this.current[index].priority !== priority) {

			this.current[index] = binding;

		} else {

			return this;

		}

		this.onChange();
		return this;

	}

	/**
	 * Removes bindings that exactly match a descriptor.
	 *
	 * @param input - The input descriptor.
	 * @param action - The action to remove. Omit it to remove every match.
	 * @return Whether any bindings were removed.
	 */

	unbind(input: BindingInput, action?: string): boolean {

		const key = JSON.stringify(normalizeInput(input));

		const remaining = this.current.filter(entry =>
			entry.key !== key || (action !== undefined && entry.action !== action)
		);

		if(remaining.length === this.current.length) {

			return false;

		}

		this.current = remaining;
		this.onChange();
		return true;

	}

	/**
	 * Replaces the current bindings in a single edit.
	 *
	 * @param bindings - The bindings in registration order.
	 * @return This instance.
	 */

	set(bindings: Iterable<Binding>): this {

		this.current = Array.from(bindings, binding => new RegisteredBinding(binding));
		this.onChange();
		return this;

	}

	/**
	 * Removes all current bindings.
	 *
	 * @return This instance.
	 */

	clear(): this {

		return this.set([]);

	}

	/**
	 * Replaces the defaults without changing the current bindings.
	 *
	 * @param bindings - The defaults in registration order.
	 * @return This instance.
	 */

	setDefault(bindings: Iterable<Binding>): this {

		this.defaults = Array.from(bindings, binding => new RegisteredBinding(binding));
		return this;

	}

	/**
	 * Saves the current bindings as defaults.
	 *
	 * @return This instance.
	 */

	useCurrentBindingsAsDefault(): this {

		this.defaults = this.current.slice();
		return this;

	}

	/**
	 * Removes all default bindings.
	 *
	 * @return This instance.
	 */

	clearDefault(): this {

		return this.setDefault([]);

	}

	/**
	 * Replaces the current bindings with the defaults in a single edit.
	 *
	 * @return This instance.
	 */

	applyDefault(): this {

		this.current = this.defaults.slice();
		this.onChange();
		return this;

	}

	/**
	 * Copies current and default bindings in a single edit.
	 *
	 * @param bindings - The registry to copy.
	 * @return This instance.
	 */

	copy(bindings: Bindings): this {

		this.defaults = bindings.defaults.slice();
		this.current = bindings.current.slice();
		this.onChange();
		return this;

	}

	/**
	 * Clones the registry.
	 *
	 * @return The cloned registry.
	 */

	clone(): Bindings {

		return new Bindings().copy(this);

	}

	/**
	 * The current sequence descriptors, used to update recognition before matching a fresh press.
	 *
	 * @internal
	 */

	get sequenceInputs(): readonly SequenceInput[] {

		return this.sequences;

	}

	/**
	 * Updates the sequence index and notifies listeners after an edit.
	 */

	private onChange(): void {

		this.sequences = [];

		for(const binding of this.current) {

			const input = binding.input;

			if(input.type === "trigger" && input.event === "sequence") {

				this.sequences.push(input);

			}

		}

		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Finds the best held match for each primary input or gesture.
	 *
	 * @param state - The current input state.
	 * @param matches - A reusable map to populate with the winning bindings.
	 * @internal
	 */

	matchHeld(state: InputState, matches: Map<BindingPrimary, RegisteredBinding>): void {

		matches.clear();
		const pointerCount = state.activePointerCount();

		for(const binding of this.current) {

			const primary = binding.primary;

			if(primary === undefined || pointerCount < binding.pointerCount || pointerCount > binding.maxPointers) {

				continue;

			}

			if(state.matches(binding.held, binding.input.type === "hold") && binding.precedes(matches.get(primary))) {

				matches.set(primary, binding);

			}

		}

	}

	/**
	 * Matches a fresh press against press and sequence triggers.
	 *
	 * @param input - The pressed input.
	 * @param state - The current input state.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchPress(input: KeyCode | PointerButton, state: InputState): string | undefined {

		return this.match(binding => {

			const descriptor = binding.input;

			if(descriptor.type !== "trigger") {

				return false;

			}

			if(descriptor.event === "sequence") {

				return state.matchesSequence(descriptor);

			}

			return descriptor.event === "press" && state.matchesPress(descriptor.input, input) && state.matches(binding.held);

		})?.action;

	}

	/**
	 * Matches a wheel trigger.
	 *
	 * @param rotation - The direction of the wheel rotation.
	 * @param state - The current input state.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchWheel(rotation: WheelRotation, state: InputState): string | undefined {

		return this.match(binding => {

			const input = binding.input;
			return input.type === "trigger" && input.event === "wheel" && input.rotation === rotation &&
				state.matches(binding.held);

		})?.action;

	}

	/**
	 * Matches a click or tap trigger and checks whether it should wait for a higher count.
	 *
	 * @param event - The kind of gesture.
	 * @param count - The number of consecutive gestures.
	 * @param state - The current input state.
	 * @param pointers - The number of simultaneous contacts in a tap.
	 * @return The matching trigger, if any.
	 * @internal
	 */

	matchClick(event: ClickTriggerEvent, count: number, state: InputState, pointers = 1): ClickMatch | undefined {

		/**
		 * Checks whether a descriptor belongs to the same click or tap series.
		 *
		 * @param input - The descriptor to compare.
		 * @return Whether the gesture kind and contact count match.
		 */

		const sameGesture = (input: BindingInput): input is ClickInput =>
			input.type === "trigger" && input.event === event && (input.pointers ?? 1) === pointers;

		const binding = this.match(candidate =>
			sameGesture(candidate.input) && candidate.input.count === count && state.matches(candidate.held)
		);

		if(binding === undefined) {

			return undefined;

		}

		// A later gesture checks its own held requirements when it completes.
		const defer = "exclusive" in binding.input && binding.input.exclusive === true && this.current.some(candidate =>
			sameGesture(candidate.input) && (candidate.input.count ?? 1) > count
		);

		return { action: binding.action, defer };

	}

	/**
	 * Checks whether a secondary button binding takes over the context menu.
	 *
	 * @param state - The current input state.
	 * @return Whether the menu should be suppressed.
	 * @internal
	 */

	matchesContextMenu(state: InputState): boolean {

		return this.current.some(binding => {

			const input = binding.input;

			if(input.type === "trigger") {

				return input.event === "press" && input.input === PointerButton.SECONDARY && state.matches(binding.held);

			}

			// An ordered hold includes the secondary press as its final step.
			return binding.primary === PointerButton.SECONDARY &&
				(input.type === "hold" ? state.matches(binding.held, true) : state.matches(binding.held.slice(1)));

		});

	}

	/**
	 * Returns the highest-precedence match, retaining the earliest registration on ties.
	 *
	 * @param matches - Tests whether a binding matches the current input.
	 * @return The best match, if any.
	 */

	private match(matches: (binding: RegisteredBinding) => boolean): RegisteredBinding | undefined {

		let match: RegisteredBinding | undefined;

		for(const binding of this.current) {

			if(matches(binding) && binding.precedes(match)) {

				match = binding;

			}

		}

		return match;

	}

	/**
	 * Replaces current and default bindings from serialized data in a single edit.
	 *
	 * @param json - The serialized bindings.
	 * @return This instance.
	 */

	fromJSON(json: string | BindingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as BindingsJSON : json;
		const current = data.current.map(binding => new RegisteredBinding(binding));
		const defaults = data.defaults.map(binding => new RegisteredBinding(binding));

		this.current = current;
		this.defaults = defaults;
		this.onChange();
		return this;

	}

	/**
	 * Returns the bindings and defaults in registration order.
	 *
	 * @return The serialized bindings.
	 */

	toJSON(): BindingsJSON {

		return {
			current: this.current.map(binding => binding.toJSON()),
			defaults: this.defaults.map(binding => binding.toJSON())
		};

	}

}
