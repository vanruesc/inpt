import { Input } from "../../core/Input.js";
import { Binding } from "../Binding.js";
import { BindingPrimary } from "./BindingPrimary.js";
import { bindingKey, normalizeBinding } from "./normalizeBinding.js";

/**
 * A registered binding and its matching information.
 *
 * @internal
 */

export class RegisteredBinding {

	/**
	 * The normalized binding declaration.
	 */

	readonly definition: Binding;

	/**
	 * The normalized binding's identity.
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
	 * The number of additional inputs needed to match.
	 */

	readonly specificity: number;

	/**
	 * Registers a binding declaration and prepares its matching information.
	 *
	 * @param binding - The binding to register.
	 */

	constructor(binding: Binding) {

		const definition = normalizeBinding(binding);
		this.definition = definition;
		this.key = bindingKey(definition);
		this.held = "requires" in definition ? definition.requires ?? [] : [];
		this.primary = null;
		this.pointerCount = 0;
		this.maxPointers = Infinity;
		this.specificity = this.held.length;

		switch(definition.kind) {

			case "hold":
				this.primary = definition.input ?? null;
				this.held = [definition.input, ...this.held.filter(value => value !== definition.input)];
				this.specificity = this.held.length - 1;
				break;

			case "orderedHold":
				this.primary = definition.inputs.at(-1) ?? null;
				this.held = definition.inputs;
				this.specificity = this.held.length - 1;
				break;

			case "pinch":
			case "rotate":
				this.primary = definition.kind;
				this.pointerCount = definition.minPointers!;
				this.maxPointers = definition.maxPointers ?? Infinity;
				break;

			case "sequence":
				this.specificity = definition.inputs.length - 1;
				break;

		}

	}

	/**
	 * Compares this binding with an earlier match.
	 *
	 * @param match - The earlier match, if any.
	 * @return Whether this binding takes precedence.
	 */

	precedes(match: RegisteredBinding | undefined): boolean {

		const priority = this.definition.priority ?? 0;
		const otherPriority = match?.definition.priority ?? 0;
		return match === undefined || priority > otherPriority ||
			(priority === otherPriority && this.specificity > match.specificity);

	}

	/**
	 * Returns a copy of the binding data.
	 *
	 * @return The serializable binding.
	 */

	toJSON(): Binding {

		return normalizeBinding(this.definition);

	}

}
