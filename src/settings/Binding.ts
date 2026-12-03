import { BindingInput } from "./bindings/BindingInput.js";

/**
 * An action bound to an input descriptor.
 *
 * @group Settings
 */

export interface Binding {

	/**
	 * The input descriptor.
	 */

	readonly input: BindingInput;

	/**
	 * The action name.
	 */

	readonly action: string;

	/**
	 * Higher priorities match first.
	 *
	 * @defaultValue 0
	 */

	readonly priority?: number;

}
