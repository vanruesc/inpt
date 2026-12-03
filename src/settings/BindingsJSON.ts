import { Binding } from "./Binding.js";

/**
 * The serialized bindings and defaults in registration order.
 *
 * @group Settings
 */

export interface BindingsJSON {

	/**
	 * The current bindings.
	 */

	readonly current: readonly Binding[];

	/**
	 * The default bindings.
	 */

	readonly defaults: readonly Binding[];

}
