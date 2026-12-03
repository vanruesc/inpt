import { KeyCode } from "./KeyCode.js";
import { Modifier } from "./Modifier.js";
import { PointerButton } from "./PointerButton.js";

/**
 * A physical key, either side of a modifier, or a pointer button.
 *
 * @group Core
 */

export type Input = KeyCode | Modifier | PointerButton;
