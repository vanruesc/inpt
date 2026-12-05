import { KeyCode } from "../enums/KeyCode.js";
import { Modifier } from "../enums/Modifier.js";
import { Input } from "./Input.js";

/**
 * A collection of modifier key meta information.
 *
 * @group Core
 * @internal
 */

export class ModifierInfo {

	/**
	 * The physical keys associated with each generic modifier.
	 */

	readonly modifierKeys: ReadonlyMap<Modifier, readonly [KeyCode, KeyCode]>;

	/**
	 * The generic modifier associated with each physical modifier key.
	 */

	readonly modifiers: ReadonlyMap<Input, Modifier>;

	/**
	 * Constructs new modifier key meta information.
	 */

	constructor() {

		const modifierKeys = new Map<Modifier, readonly [KeyCode, KeyCode]>([
			["Alt", ["AltLeft", "AltRight"]],
			["Ctrl", ["ControlLeft", "ControlRight"]],
			["Meta", ["MetaLeft", "MetaRight"]],
			["Shift", ["ShiftLeft", "ShiftRight"]]
		]);

		const modifiers = new Map<Input, Modifier>();

		for(const [modifier, keys] of modifierKeys) {

			for(const key of keys) {

				modifiers.set(key, modifier);

			}

		}

		this.modifierKeys = modifierKeys;
		this.modifiers = modifiers;

	}

}
