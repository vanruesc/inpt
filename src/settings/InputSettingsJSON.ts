import { BindingsJSON } from "./bindings/BindingsJSON.js";
import { GamepadSettingsJSON } from "./GamepadSettingsJSON.js";
import { PointerSettingsJSON } from "./PointerSettingsJSON.js";

/**
 * The current format version for serialized input settings.
 */

const inputSettingsVersion = 1;

/**
 * @internal
 */

export { inputSettingsVersion };

/**
 * The current serialized input settings format.
 *
 * @group Settings
 */

export interface InputSettingsJSON {

	/**
	 * The format version.
	 */

	readonly version: typeof inputSettingsVersion;

	/**
	 * The current and default bindings.
	 */

	readonly bindings: BindingsJSON;

	/**
	 * The pointer settings.
	 */

	readonly pointer: PointerSettingsJSON;

	/**
	 * The gamepad settings.
	 */

	readonly gamepad: GamepadSettingsJSON;

}
