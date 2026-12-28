import { KeyCode } from "./KeyCode.js";

/**
 * Generic modifier keys. A modifier stays held while either physical key is down.
 * Use a physical key code such as `ControlLeft` to match one side.
 *
 * @group Inputs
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

const modifiersByKey: ReadonlyMap<string | number, ModifierKey> = /* @__PURE__ */ new Map(
	/* @__PURE__ */ modifierPairs.flatMap(([modifier, left, right]) => [
		[left, { modifier, otherKey: right }],
		[right, { modifier, otherKey: left }]
	])
);

/**
 * Looks up the generic modifier and opposite key for a physical input.
 *
 * @param input - A physical input identifier.
 * @return The modifier key entry, or `undefined` for other inputs.
 * @internal
 */

export function getModifierKey(input: string | number): ModifierKey | undefined {

	return modifiersByKey.get(input);

}
