import { Input } from "../../core/Input.js";
import { KeyCode } from "../../enums/KeyCode.js";
import { Modifier } from "../../enums/Modifier.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers when a held keyboard input is released.
 * The action fires after the manager updates held actions for that release.
 *
 * @group Settings
 */

export interface ReleaseBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "release";

	/**
	 * The key to release. Generic modifiers match when the last held side is released.
	 */

	readonly input: KeyCode | Modifier;

	/**
	 * Other inputs that must remain held after the key is released.
	 */

	readonly requires?: readonly Input[];

}
