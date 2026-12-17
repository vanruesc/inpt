import type { RegisteredBinding } from "./RegisteredBinding.js";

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
