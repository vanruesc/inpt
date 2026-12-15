import { Binding } from "./Binding.js";
import { InputContextMode } from "./InputContextOptions.js";

/**
 * The serialized bindings and defaults in registration order.
 *
 * @group Settings
 */

export interface BindingSetJSON {

	/**
	 * The current bindings.
	 */

	readonly current: readonly Binding[];

	/**
	 * The default bindings.
	 */

	readonly defaults: readonly Binding[];

}

/**
 * A named context and its serialized bindings.
 *
 * @group Settings
 */

export interface BindingContextJSON extends BindingSetJSON {

	/**
	 * The context identifier used by the manager.
	 */

	readonly id: string;

	/**
	 * How bindings in this context affect lower layers. See {@link InputContextMode}.
	 */

	readonly mode: `${InputContextMode}`;

}

/**
 * The serialized base bindings and named contexts.
 *
 * @group Settings
 */

export interface BindingsJSON extends BindingSetJSON {

	/**
	 * The named contexts in declaration order.
	 */

	readonly contexts: readonly BindingContextJSON[];

}
