import { Input } from "../../core/Input.js";
import { Binding } from "../Binding.js";
import { BindingInput } from "./BindingInput.js";
import { BindingPrimary } from "./BindingPrimary.js";
import { normalizeInput } from "./normalizeInput.js";

/**
 * A registered binding and its matching information.
 *
 * @internal
 */

export class RegisteredBinding {

	/**
	 * The normalized descriptor.
	 */

	readonly input: BindingInput;

	/**
	 * The action name.
	 */

	readonly action: string;

	/**
	 * Higher priorities match first.
	 */

	readonly priority: number;

	/**
	 * The normalized descriptor's identity.
	 */

	readonly key: string;

	/**
	 * Held inputs to check when matching.
	 */

	readonly held: readonly Input[];

	/**
	 * The primary input of a held binding.
	 */

	readonly primary?: BindingPrimary;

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
	 * Constructs a binding from a descriptor.
	 *
	 * @param binding - The binding to register.
	 */

	constructor({ input, action, priority = 0 }: Binding) {

		this.input = normalizeInput(input);
		this.action = action;
		this.priority = priority;
		this.key = JSON.stringify(this.input);
		this.held = [];
		this.primary = undefined;
		this.pointerCount = 0;
		this.maxPointers = Infinity;
		this.specificity = 0;

		switch(this.input.type) {

			case "input":
				this.primary = this.input.input;
				this.held = [this.primary];
				break;

			case "chord":
				this.primary = this.input.primary;
				this.held = [this.primary, ...this.input.requires.filter(value => value !== this.primary)];
				this.specificity = this.held.length - 1;
				break;

			case "hold":
				this.primary = this.input.inputs.at(-1);
				this.held = this.input.inputs;
				this.specificity = this.held.length - 1;
				break;

			case "pinch":
			case "rotate":
				this.primary = this.input.type;
				this.pointerCount = this.input.pointers!;
				this.maxPointers = this.input.maxPointers ?? Infinity;
				this.held = this.input.requires!;
				this.specificity = this.held.length;
				break;

			case "trigger":
				if(this.input.event === "sequence") {

					this.specificity = this.input.inputs.length - 1;

				} else {

					this.held = this.input.requires!;
					this.specificity = this.held.length;

				}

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

		return match === undefined || this.priority > match.priority ||
			(this.priority === match.priority && this.specificity > match.specificity);

	}

	/**
	 * Returns a copy of the binding data.
	 *
	 * @return The serializable binding.
	 */

	toJSON(): Binding {

		return { input: normalizeInput(this.input), action: this.action, priority: this.priority };

	}

}
