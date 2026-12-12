import { EventTarget } from "synthetic-event";
import { KeyCode } from "../../core/enums/KeyCode.js";
import { PointerButton } from "../../core/enums/PointerButton.js";
import { WheelRotation } from "../../core/enums/WheelRotation.js";
import { PhysicalInput } from "../../core/PhysicalInput.js";
import { ReadonlyInputState } from "../../core/ReadonlyInputState.js";
import { GamepadInput } from "../../core/GamepadInput.js";
import { SettingsEventMap } from "../SettingsEventMap.js";
import { Binding } from "./Binding.js";
import { BindingPrimary } from "./BindingPrimary.js";
import { BindingsJSON } from "./BindingsJSON.js";
import { ClickBinding } from "./ClickBinding.js";
import { ClickMatch } from "./ClickMatch.js";
import { ClickTriggerEvent } from "./ClickTriggerEvent.js";
import { createRegisteredBinding } from "./createRegisteredBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import { SequenceBinding } from "./SequenceBinding.js";
import { TapBinding } from "./TapBinding.js";

/**
 * The registry of held inputs and one-shot triggers.
 *
 * Competing matches are ranked by higher priority, more required inputs, then earlier registration.
 * Held bindings compete per primary input or gesture, so independent inputs can activate actions together.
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
	 * The sequence bindings in registration order.
	 */

	private sequences: SequenceBinding[];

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
	 * @param binding - The binding declaration.
	 * @return This instance.
	 */

	bind(binding: Binding): this {

		const registered = createRegisteredBinding(binding);
		const index = this.current.findIndex(entry => entry.key === registered.key);

		if(index < 0) {

			this.current.push(registered);

		} else if(this.current[index].definition.priority !== registered.definition.priority) {

			this.current[index] = registered;

		} else {

			return this;

		}

		this.onChange();
		return this;

	}

	/**
	 * Removes bindings with the same action and matching parameters. The priority is ignored.
	 *
	 * @param binding - The binding to remove.
	 * @return Whether any bindings were removed.
	 */

	unbind(binding: Binding): boolean {

		const { key } = createRegisteredBinding(binding);
		const remaining = this.current.filter(entry => entry.key !== key);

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

		this.current = Array.from(bindings, createRegisteredBinding);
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

		this.defaults = Array.from(bindings, createRegisteredBinding);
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
	 * The current sequence bindings, used to update recognition before matching a fresh press.
	 *
	 * @internal
	 */

	get sequenceBindings(): readonly SequenceBinding[] {

		return this.sequences;

	}

	/**
	 * Updates the sequence index and notifies listeners after an edit.
	 */

	private onChange(): void {

		this.sequences = [];

		for(const binding of this.current) {

			const definition = binding.definition;

			if(definition.kind === "sequence") {

				this.sequences.push(definition);

			}

		}

		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Finds the best held match for each primary input or gesture.
	 *
	 * @param state - The current input state.
	 * @param matches - A reusable map to populate with bindings.
	 * @internal
	 */

	matchHeld(state: ReadonlyInputState, matches: Map<BindingPrimary, RegisteredBinding>): void {

		matches.clear();
		const pointerCount = state.activePointerCount;

		for(const binding of this.current) {

			const { definition, primary } = binding;

			if(primary === null || pointerCount < binding.pointerCount || pointerCount > binding.maxPointers) {

				continue;

			}

			const ordered = definition.kind === "orderedHold";

			if(state.matches(binding.held, ordered) && this.precedes(binding, matches.get(primary))) {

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

	matchPress(input: PhysicalInput, state: ReadonlyInputState): string | undefined {

		return this.match(binding => {

			const definition = binding.definition;

			if(definition.kind === "sequence") {

				return state.matchesSequence(definition);

			}

			return (
				definition.kind === "press" &&
				state.matchesPress(definition.input, input) &&
				state.matches(binding.held)
			);

		})?.definition.action;

	}

	/**
	 * Matches a key or source control that has just been released against release bindings.
	 *
	 * @param input - The released key or source control.
	 * @param state - The input state after the release.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchRelease(input: KeyCode | GamepadInput, state: ReadonlyInputState): string | undefined {

		return this.match(binding => {

			const definition = binding.definition;

			return (
				definition.kind === "release" &&
				state.matchesRelease(definition.input, input) &&
				state.matches(binding.held)
			);

		})?.definition.action;

	}

	/**
	 * Matches a wheel trigger for one scroll direction.
	 *
	 * @param rotation - The direction of the wheel rotation.
	 * @param state - The current input state.
	 * @return The matching action, if any.
	 * @internal
	 */

	matchWheel(rotation: WheelRotation, state: ReadonlyInputState): string | undefined {

		return this.match(binding => {

			const definition = binding.definition;

			return (
				definition.kind === "wheel" &&
				definition.rotation === rotation &&
				state.matches(binding.held)
			);

		})?.definition.action;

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

	matchClick(event: ClickTriggerEvent, count: number, state: ReadonlyInputState, pointers = 1): ClickMatch | undefined {

		/**
		 * Checks whether a binding belongs to the same click or tap series.
		 *
		 * @param definition - The binding to compare.
		 * @return Whether the gesture kind and contact count match.
		 */

		const sameGesture = (definition: Binding): definition is ClickBinding | TapBinding =>
			definition.kind === event && (definition.kind === "tap" ? definition.pointers ?? 1 : 1) === pointers;

		const binding = this.match(candidate =>
			sameGesture(candidate.definition) &&
			candidate.definition.count === count &&
			state.matches(candidate.held)
		);

		if(binding === undefined) {

			return undefined;

		}

		// A later gesture checks its own held requirements when it completes.
		const definition = binding.definition;

		const defer = (
			"exclusive" in definition &&
			definition.exclusive === true &&
			this.current.some(candidate =>
				sameGesture(candidate.definition) &&
				(candidate.definition.count ?? 1) > count
			)
		);

		return { action: definition.action, defer };

	}

	/**
	 * Checks whether a secondary button binding takes over the context menu.
	 *
	 * @param state - The current input state.
	 * @return Whether the menu should be suppressed.
	 * @internal
	 */

	matchesContextMenu(state: ReadonlyInputState): boolean {

		return this.current.some(binding => {

			const definition = binding.definition;

			if(definition.kind === "press") {

				return definition.input === PointerButton.SECONDARY && state.matches(binding.held);

			}

			// An ordered hold includes the secondary press as its final step.
			return (
				binding.primary === PointerButton.SECONDARY &&
				(definition.kind === "orderedHold" ?
					state.matches(binding.held, true) :
					state.matches(binding.held.slice(1)))
			);

		});

	}

	/**
	 * Compares a candidate with an earlier match.
	 *
	 * @param binding - The candidate binding.
	 * @param match - The earlier match, if any.
	 * @return Whether the candidate takes precedence.
	 */

	private precedes(binding: RegisteredBinding, match: RegisteredBinding | undefined): boolean {

		const priority = binding.definition.priority;

		return (
			match === undefined ||
			priority > match.definition.priority ||
			(priority === match.definition.priority && binding.specificity > match.specificity)
		);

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

			if(matches(binding) && this.precedes(binding, match)) {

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
	 * @throws {TypeError} If a binding kind or wheel rotation is invalid.
	 */

	fromJSON(json: string | BindingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as BindingsJSON : json;
		const current = data.current.map(createRegisteredBinding);
		const defaults = data.defaults.map(createRegisteredBinding);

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
