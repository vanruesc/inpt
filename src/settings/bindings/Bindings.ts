import { Binding } from "./Binding.js";
import { BindingSet, RegisteredBindingLists } from "./BindingSet.js";
import { BindingsJSON } from "./BindingsJSON.js";
import { InputContextMode, InputContextOptions } from "./InputContextOptions.js";

/**
 * A named layer's editable bindings and fallback policy.
 */

interface BindingContext {

	/**
	 * The context's current and default bindings.
	 */
	readonly bindings: BindingSet;

	/**
	 * How the context affects lower layers.
	 */
	readonly mode: `${InputContextMode}`;

}

/**
 * Validates a context definition before it is added to the registry.
 *
 * @param id - The context identifier.
 * @param mode - The declared fallback behavior.
 */

function validateContext(id: string, mode: `${InputContextMode}`): void {

	if(typeof id !== "string" || id.length === 0) {

		throw new TypeError("An input context ID must be a nonempty string");

	}

	if(mode !== "overlay" && mode !== "modal") {

		throw new TypeError("Invalid input context mode");

	}

}

/**
 * The editable base bindings and the registry of named binding contexts.
 * Inherited editing methods apply to the base bindings.
 *
 * @group Settings
 */

export class Bindings extends BindingSet {

	/**
	 * The saved context definitions in declaration order.
	 */

	private contexts: Map<string, BindingContext>;

	/**
	 * The version of the base and named bindings.
	 */

	private currentRevision: number;

	/**
	 * Constructs a registry with an empty base and no contexts.
	 */

	constructor() {

		super();

		this.contexts = new Map();
		this.currentRevision = 0;

	}

	/**
	 * The named context IDs in declaration order.
	 */

	get contextIds(): readonly string[] {

		return Array.from(this.contexts.keys());

	}

	/**
	 * Declares a context with the given starting bindings and defaults. An existing definition is returned as-is.
	 * Call this after loading settings to supply definitions that are absent from the saved data.
	 *
	 * @param id - A nonempty context identifier.
	 * @param defaults - The starting bindings in registration order.
	 * @param options - The layer's fallback behavior.
	 * @return The editable binding set for this context.
	 */

	defineContext(id: string, defaults: Iterable<Binding>, { mode = "overlay" }: InputContextOptions = {}): BindingSet {

		const existing = this.contexts.get(id);
		if(existing !== undefined) {

			return existing.bindings;

		}

		validateContext(id, mode);
		const bindings = new BindingSet().setDefault(defaults).applyDefault();
		this.contexts.set(id, { bindings, mode });
		bindings.setOwner(this);
		this.onChange();
		return bindings;

	}

	/**
	 * Looks up the editable bindings for a named context. Look the set up again after replacing the registry.
	 *
	 * @param id - The context identifier.
	 * @return The binding set, or null if the ID has no definition.
	 */

	getContext(id: string): BindingSet | null {

		return this.contexts.get(id)?.bindings ?? null;

	}

	/**
	 * Looks up a context's bindings and fallback policy for matching.
	 *
	 * @param id - The context identifier.
	 * @return The definition, or null if the ID is unknown.
	 * @internal
	 */

	getContextDefinition(id: string): BindingContext | null {

		return this.contexts.get(id) ?? null;

	}

	/**
	 * The version of the registry, updated before change listeners run.
	 *
	 * @internal
	 */

	get revision(): number {

		return this.currentRevision;

	}

	/**
	 * Invalidates matching snapshots and publishes a registry change.
	 */

	protected override onChange(): void {

		++this.currentRevision;
		super.onChange();

	}

	/**
	 * Forwards edits from a context's binding set.
	 *
	 * @internal
	 */

	onBindingSetChange(): void {

		this.onChange();

	}

	/**
	 * Replaces the base and context definitions before publishing one edit.
	 *
	 * @param base - The new base bindings.
	 * @param contexts - The new context definitions.
	 * @return This registry.
	 */

	private replace(base: RegisteredBindingLists, contexts: Map<string, BindingContext>): this {

		for(const { bindings } of this.contexts.values()) {

			bindings.setOwner(null);

		}

		for(const { bindings } of contexts.values()) {

			bindings.setOwner(this);

		}

		this.copySet(base);
		this.contexts = contexts;
		this.onChange();
		return this;

	}

	/**
	 * Copies the base and named binding sets in one edit.
	 *
	 * @param bindings - The registry to copy.
	 * @return This registry.
	 */

	copy(bindings: Bindings): this {

		const contexts = new Map<string, BindingContext>();
		for(const [id, context] of bindings.contexts) {

			contexts.set(id, { bindings: BindingSet.copyOf(context.bindings), mode: context.mode });

		}

		return this.replace(bindings, contexts);

	}

	/**
	 * Clones the base and named binding sets.
	 *
	 * @return The cloned registry.
	 */

	clone(): Bindings {

		return new Bindings().copy(this);

	}

	/**
	 * Replaces the base and named binding sets from serialized data in one edit.
	 *
	 * @param json - The serialized registry.
	 * @return This registry.
	 * @throws {TypeError} If the context list, a context definition, or a binding is malformed.
	 * @throws {RangeError} If the serialized data contains a duplicate context ID.
	 */

	fromJSON(json: string | BindingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as BindingsJSON : json;
		const contextList = data?.contexts;
		if(!Array.isArray(contextList)) {

			throw new TypeError("Expected a list of binding contexts");

		}

		const base = new BindingSet(data);
		const contexts = new Map<string, BindingContext>();
		for(const context of data.contexts) {

			const { id, mode } = context;
			validateContext(id, mode);
			if(contexts.has(id)) {

				throw new RangeError("Duplicate input context ID");

			}

			contexts.set(id, { bindings: new BindingSet(context), mode });

		}

		return this.replace(base, contexts);

	}

	/**
	 * Returns the base and named binding sets in declaration order.
	 *
	 * @return The serialized registry.
	 */

	override toJSON(): BindingsJSON {

		const contexts = Array.from(this.contexts, ([id, { bindings, mode }]) => ({ id, mode, ...bindings.toJSON() }));
		return { ...super.toJSON(), contexts };

	}

}
