import { ReadonlyInputState } from "../../core/ReadonlyInputState.js";
import { KeyCode } from "../../inputs/enums/KeyCode.js";
import { PointerButton } from "../../inputs/enums/PointerButton.js";
import { WheelRotation } from "../../inputs/enums/WheelRotation.js";
import type { GamepadAnalogInput } from "../../inputs/GamepadAnalogInput.js";
import { GamepadInput } from "../../inputs/GamepadInput.js";
import { PhysicalInput } from "../../inputs/PhysicalInput.js";
import { Binding } from "./Binding.js";
import { BindingPrimary } from "./BindingPrimary.js";
import { ClickBinding } from "./ClickBinding.js";
import { ClickMatch } from "./ClickMatch.js";
import { ClickTriggerEvent } from "./ClickTriggerEvent.js";
import type { RegisteredBinding } from "./registration/RegisteredBinding.js";
import { SequenceBinding } from "./SequenceBinding.js";
import { TapBinding } from "./TapBinding.js";

/**
 * Matches normalized bindings in layers ordered from highest to lowest precedence.
 *
 * @internal
 */

export class BindingMatcher {

	/**
	 * The eligible layers in matching order.
	 */

	private readonly layers: readonly (readonly RegisteredBinding[])[];

	/**
	 * Reused to rank held matches within a single layer.
	 */

	private readonly layerMatches: Map<BindingPrimary, RegisteredBinding>;

	/**
	 * The sequences to advance on each fresh press.
	 */

	readonly sequenceBindings: readonly SequenceBinding[];

	/**
	 * Retains eligible layers and indexes their sequences.
	 *
	 * @param layers - The eligible layers in matching order. Binding edits replace these lists.
	 */

	constructor(layers: readonly (readonly RegisteredBinding[])[]) {

		this.layers = layers;
		this.layerMatches = new Map();

		// A context can be pushed more than once. Its sequence still advances once per press.
		const sequences = new Set<SequenceBinding>();

		for(const layer of this.layers) {

			for(const { definition } of layer) {

				if(definition.kind === "sequence") {

					sequences.add(definition);

				}

			}

		}

		this.sequenceBindings = Array.from(sequences);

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

		const layerMatches = this.layerMatches;
		const pointerCount = state.activePointerCount;

		for(const layer of this.layers) {

			layerMatches.clear();

			for(const binding of layer) {

				const { definition, primary } = binding;

				if(primary === null || matches.has(primary) ||
					pointerCount < binding.pointerCount || pointerCount > binding.maxPointers) {

					continue;

				}

				const ordered = definition.kind === "orderedHold";

				if(state.matches(binding.held, ordered) && this.precedes(binding, layerMatches.get(primary))) {

					layerMatches.set(primary, binding);

				}

			}

			for(const [primary, binding] of layerMatches) {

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
	 * Matches a gamepad analog control against the current layers and held requirements.
	 *
	 * @param input - The namespaced control.
	 * @param state - The current input state.
	 * @return The matching action, or `null` if there is no match.
	 * @internal
	 */

	matchAnalog(input: GamepadAnalogInput, state: ReadonlyInputState): string | null {

		return this.match(({ definition, held }) =>
			definition.kind === "analog" && definition.input === input && state.matches(held)
		)?.definition.action ?? null;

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
			this.hasMatch(candidate =>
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

		return this.hasMatch(binding => {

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
	 * Tests whether any eligible binding satisfies the predicate.
	 *
	 * @param matches - Tests a candidate binding.
	 * @return Whether a candidate matched.
	 */

	private hasMatch(matches: (binding: RegisteredBinding) => boolean): boolean {

		return this.layers.some(layer => layer.some(matches));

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

		for(const layer of this.layers) {

			let match: RegisteredBinding | undefined;

			for(const binding of layer) {

				if(matches(binding) && this.precedes(binding, match)) {

					match = binding;

				}

			}

			if(match !== undefined) {

				return match;

			}

		}

		return undefined;

	}

}
