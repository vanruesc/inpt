import { BindingMatcher } from "../settings/bindings/BindingMatcher.js";
import { RegisteredBinding } from "../settings/bindings/RegisteredBinding.js";

/**
 * The resolved binding layers and the base snapshot used to detect settings edits.
 *
 * @internal
 */

export class ActiveBindingLayers {

	/**
	 * The current base bindings, whether eligible or covered.
	 */
	readonly base: readonly RegisteredBinding[];

	/**
	 * Whether matching can reach the base bindings.
	 */
	readonly includesBase: boolean;

	/**
	 * The eligible binding lists in matching order.
	 */
	private readonly layers: readonly (readonly RegisteredBinding[])[];

	/**
	 * The matcher for the eligible binding lists.
	 */
	readonly matcher: BindingMatcher;

	/**
	 * Creates a snapshot and reuses the previous matcher when the eligible binding lists are identical.
	 *
	 * @param base - The current base bindings.
	 * @param includesBase - Whether the base bindings are eligible.
	 * @param layers - The eligible binding lists in matching order.
	 * @param previous - The previous snapshot, if any.
	 */

	constructor(base: readonly RegisteredBinding[], includesBase: boolean,
		layers: readonly (readonly RegisteredBinding[])[], previous: ActiveBindingLayers | null = null) {

		this.base = base;
		this.includesBase = includesBase;
		this.layers = layers;

		const sameLayers = (
			previous !== null &&
			layers.length === previous.layers.length &&
			layers.every((layer, i) => layer === previous.layers[i])
		);

		this.matcher = sameLayers ? previous.matcher : new BindingMatcher(layers);

	}

}
