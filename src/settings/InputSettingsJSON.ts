import { BindingsJSON } from "./BindingsJSON.js";
import { PointerSettingsJSON } from "./PointerSettingsJSON.js";

/**
 * Version 1 of the serialized input settings.
 *
 * @group Settings
 */

export interface InputSettingsJSON {

	/**
	 * The format version.
	 */

	readonly version: 1;

	/**
	 * The current and default bindings.
	 */

	readonly bindings: BindingsJSON;

	/**
	 * The pointer settings.
	 */

	readonly pointer: PointerSettingsJSON;

}
