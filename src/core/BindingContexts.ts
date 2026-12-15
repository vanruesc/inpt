import { BindingMatcher } from "../settings/bindings/BindingMatcher.js";
import { Bindings } from "../settings/bindings/Bindings.js";
import { RegisteredBinding } from "../settings/bindings/RegisteredBinding.js";
import { ActiveBindingLayers } from "./ActiveBindingLayers.js";

/**
 * Tracks which named binding contexts are active for one manager.
 *
 * @internal
 */

export class BindingContexts {

	/**
	 * The base and named bindings.
	 */
	private readonly bindings: Bindings;

	/**
	 * Activated context IDs, from oldest to newest.
	 */
	private readonly ids: string[];

	/**
	 * The settings revision used for the last resolution, or null after a stack edit.
	 */
	private revision: number | null;

	/**
	 * The most recently resolved binding layers.
	 */
	private resolved: ActiveBindingLayers;

	/**
	 * Constructs a stack with only the base layer active.
	 *
	 * @param bindings - The settings registry to resolve against.
	 */

	constructor(bindings: Bindings) {

		const base = bindings.registeredBindings;
		this.bindings = bindings;
		this.ids = [];
		this.revision = bindings.revision;
		this.resolved = new ActiveBindingLayers(base, true, [base]);

	}

	/**
	 * Resolves the active layers. Inactive edits retain the matcher and its identity.
	 */

	get snapshot(): ActiveBindingLayers {

		// Settings listeners can deliver input before the manager receives the change event.
		const revision = this.bindings.revision;

		if(this.revision === revision) {

			return this.resolved;

		}

		const base = this.bindings.registeredBindings;
		const layers: (readonly RegisteredBinding[])[] = [];

		let includesBase = true;

		for(let i = this.ids.length - 1; i >= 0; --i) {

			const context = this.bindings.getContextDefinition(this.ids[i]);

			if(context === null) {

				continue;

			}

			layers.push(context.bindings.registeredBindings);

			if(context.mode === "modal") {

				includesBase = false;
				break;

			}

		}

		if(includesBase) {

			layers.push(base);

		}

		this.resolved = new ActiveBindingLayers(base, includesBase, layers, this.resolved);
		this.revision = revision;

		return this.resolved;

	}

	/**
	 * The matcher for the current eligible layers.
	 */

	get matcher(): BindingMatcher {

		return this.snapshot.matcher;

	}

	/**
	 * Activates a named context above the current layers.
	 *
	 * @param id - An ID declared in the settings.
	 * @throws {RangeError} If the context has no definition.
	 */

	push(id: string): void {

		if(this.bindings.getContextDefinition(id) === null) {

			throw new RangeError(`Unknown input context: ${id}`);

		}

		this.ids.push(id);
		this.revision = null;

	}

	/**
	 * Removes the newest activation of an ID.
	 *
	 * @param id - The context identifier.
	 * @return Whether an activation was removed.
	 */

	pop(id: string): boolean {

		const index = this.ids.lastIndexOf(id);

		if(index < 0) {

			return false;

		}

		this.ids.splice(index, 1);
		this.revision = null;

		return true;

	}

}
