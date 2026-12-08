import { KeyCode } from "./KeyCode.js";
import { PointerButton } from "./PointerButton.js";

/**
 * Generic modifier keys. A modifier stays held while either physical key is down.
 * Use a physical key code such as `ControlLeft` to match one side.
 *
 * @group Core
 */

export type Modifier = "Alt" | "Ctrl" | "Meta" | "Shift";

/**
 * A generic modifier and its left and right physical keys.
 */

type ModifierPair = readonly [modifier: Modifier, left: KeyCode, right: KeyCode];

/**
 * The lookup entry for a physical modifier key.
 */

interface ModifierKey {

	/**
	 * The generic modifier represented by this key.
	 */

	readonly modifier: Modifier;

	/**
	 * The physical key on the opposite side.
	 */

	readonly otherKey: KeyCode;

}

const modifierPairs: readonly ModifierPair[] = [
	["Alt", "AltLeft", "AltRight"],
	["Ctrl", "ControlLeft", "ControlRight"],
	["Meta", "MetaLeft", "MetaRight"],
	["Shift", "ShiftLeft", "ShiftRight"]
];

/**
 * Indexes both sides of each pair so a release can check the opposite key directly.
 */

const modifiersByKey: ReadonlyMap<KeyCode | PointerButton, ModifierKey> = new Map(
	modifierPairs.flatMap(([modifier, left, right]) => [
		[left, { modifier, otherKey: right }],
		[right, { modifier, otherKey: left }]
	])
);

/**
 * Looks up the generic modifier and opposite key for a physical input.
 *
 * @param input - A physical key or pointer button.
 * @return The modifier key entry, or `undefined` for other inputs.
 * @internal
 */

export function getModifierKey(input: KeyCode | PointerButton): ModifierKey | undefined {

	return modifiersByKey.get(input);

}
