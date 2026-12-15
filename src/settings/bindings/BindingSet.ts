import { EventTarget } from "synthetic-event";
import { SettingsEventMap } from "../SettingsEventMap.js";
import { Binding } from "./Binding.js";
import { BindingSetJSON } from "./BindingsJSON.js";
import { createRegisteredBinding } from "./createRegisteredBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Read-only lists a binding set can copy without normalizing the definitions again.
 *
 * @internal
 */

export interface RegisteredBindingLists {

	/**
	 * The normalized current bindings in registration order.
	 */
	readonly registeredBindings: readonly RegisteredBinding[];

	/**
	 * The normalized default bindings in registration order.
	 */
	readonly registeredDefaults: readonly RegisteredBinding[];

}

/**
 * Receives binding edits before the set notifies its own listeners.
 */

interface BindingSetOwner {

	/**
	 * Publishes the edit to the registry.
	 */

	onBindingSetChange(): void;

}

/**
 * The editable current and default bindings for a single layer.
 *
 * Competing matches are ranked by higher priority, more required inputs, then earlier registration.
 * Held bindings compete per primary input or gesture, so independent inputs can activate actions together.
 *
 * @group Settings
 */

export class BindingSet extends EventTarget<SettingsEventMap> {

	/**
	 * The current bindings in registration order. Edits replace this array so matchers can compare snapshots.
	 */

	private current: readonly RegisteredBinding[];

	/**
	 * The default bindings in registration order.
	 */

	private defaults: readonly RegisteredBinding[];

	/**
	 * The registry that owns this named set, if any.
	 */

	private owner: BindingSetOwner | null;

	/**
	 * Constructs a binding set.
	 *
	 * @param data - The initial bindings and defaults. Both lists are empty by default.
	 */

	constructor({ current, defaults }: BindingSetJSON = { current: [], defaults: [] }) {

		super();

		this.current = current.map(createRegisteredBinding);
		this.defaults = defaults.map(createRegisteredBinding);
		this.owner = null;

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

			this.current = [...this.current, registered];

		} else if(this.current[index].definition.priority !== registered.definition.priority) {

			this.current = this.current.with(index, registered);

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
	 * Copies both lists without notifying listeners. Subsequent edits replace the shared lists.
	 *
	 * @param bindings - The lists to copy.
	 * @internal
	 */

	protected copySet(bindings: RegisteredBindingLists): void {

		this.defaults = bindings.registeredDefaults;
		this.current = bindings.registeredBindings;

	}

	/**
	 * Clones the current bindings and defaults.
	 *
	 * @param bindings - The lists to clone.
	 * @return The cloned binding set.
	 * @internal
	 */

	static copyOf(bindings: RegisteredBindingLists): BindingSet {

		const clone = new BindingSet();
		clone.copySet(bindings);
		return clone;

	}

	/**
	 * Associates a named set with its registry.
	 *
	 * @param owner - The owning registry, or null when the set is detached.
	 * @internal
	 */

	setOwner(owner: BindingSetOwner | null): void {

		this.owner = owner;

	}

	/**
	 * Publishes an edit to the registry before notifying the set's listeners.
	 */

	protected onChange(): void {

		this.owner?.onBindingSetChange();
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * The normalized current bindings in registration order.
	 *
	 * @internal
	 */

	get registeredBindings(): readonly RegisteredBinding[] {

		return this.current;

	}

	/**
	 * The normalized default bindings in registration order.
	 *
	 * @internal
	 */

	get registeredDefaults(): readonly RegisteredBinding[] {

		return this.defaults;

	}

	/**
	 * Returns the bindings and defaults in registration order.
	 *
	 * @return The serialized bindings.
	 */

	toJSON(): BindingSetJSON {

		return {
			current: this.current.map(binding => binding.toJSON()),
			defaults: this.defaults.map(binding => binding.toJSON())
		};

	}

}
