/**
 * Controls whether a binding context allows matching in lower layers.
 *
 * @group Settings
 */

export enum InputContextMode {

	/**
	 * Falls through to lower layers when the context has no match.
	 */

	OVERLAY = "overlay",

	/**
	 * Stops matching below the context, even when it contains no bindings.
	 */

	MODAL = "modal"

}

/**
 * Options for a named binding context.
 *
 * @group Settings
 */

export interface InputContextOptions {

	/**
	 * How the context affects lower layers. See {@link InputContextMode}.
	 *
	 * @defaultValue `"overlay"`
	 */

	readonly mode?: `${InputContextMode}`;

}
