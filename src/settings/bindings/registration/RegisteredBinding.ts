import type { Input } from "../../../inputs/Input.js";
import type { Binding } from "../Binding.js";
import type { BindingPrimary } from "../BindingPrimary.js";

/**
 * Matching fields supplied by binding kinds with special requirements.
 */

interface BindingMatchOptions {

	/**
	 * Overrides which inputs must be held for the binding to match.
	 *
	 * Defaults to the binding's `requires` list, or an empty list if `requires` is absent. A `hold` binding uses this to
	 * include its primary `input` as well.
	 */

	readonly held?: readonly Input[];

	/**
	 * The input or gesture on which this binding competes with other held bindings.
	 */

	readonly primary?: BindingPrimary | null;

	/**
	 * The minimum eligible pointer count.
	 */

	readonly pointerCount?: number;

	/**
	 * The maximum eligible pointer count.
	 */

	readonly maxPointers?: number;

	/**
	 * Overrides the input count used to rank matches of equal priority.
	 *
	 * Defaults to the length of the `held` list. Hold and ordered hold bindings exclude their primary input from the
	 * count. Sequences count the steps before the final press.
	 */

	readonly specificity?: number;

}

/**
 * The shared representation of a normalized binding stored by the registry.
 *
 * @internal
 */

export abstract class RegisteredBinding {

	/**
	 * The normalized binding declaration, including its priority.
	 */

	readonly definition: Binding & { readonly priority: number };

	/**
	 * The normalized binding's identity, excluding priority.
	 */

	readonly key: string;

	/**
	 * Held inputs to check when matching.
	 */

	readonly held: readonly Input[];

	/**
	 * The primary input of a held binding, or `null` when it has no primary input.
	 */

	readonly primary: BindingPrimary | null;

	/**
	 * The minimum eligible pointer count, zero for non-gesture bindings.
	 */

	readonly pointerCount: number;

	/**
	 * The maximum eligible pointer count, or infinity if unbounded.
	 */

	readonly maxPointers: number;

	/**
	 * The count of additional inputs required by the binding. Among matching bindings
	 * with the same priority, the higher count wins.
	 */

	readonly specificity: number;

	/**
	 * Records the normalized declaration and its matching information.
	 *
	 * @param definition - An owned declaration with the kind's defaults applied and fields in canonical order.
	 * @param options - Matching information specific to the binding kind.
	 */

	protected constructor(definition: Binding, options: BindingMatchOptions = {}) {

		this.definition = { ...definition, priority: definition.priority ?? 0 };
		this.key = JSON.stringify({ ...definition, priority: undefined });
		this.held = options.held ?? ("requires" in definition ? definition.requires ?? [] : []);
		this.primary = options.primary ?? null;
		this.pointerCount = options.pointerCount ?? 0;
		this.maxPointers = options.maxPointers ?? Infinity;
		this.specificity = options.specificity ?? this.held.length;

	}

	/**
	 * Copies held requirements into a consistent order.
	 *
	 * @param requires - The declared requirements.
	 * @return The unique requirements in a consistent order.
	 */

	protected static normalizeRequirements(requires: readonly Input[] | undefined): Input[] {

		return [...new Set(requires)].sort();

	}

	/**
	 * Returns a copy of the binding data.
	 *
	 * @return The serializable binding.
	 */

	toJSON(): Binding {

		const definition = this.definition;

		return "inputs" in definition ?
			{ ...definition, inputs: [...definition.inputs] } :
			{ ...definition, requires: definition.requires?.slice() };

	}

}
