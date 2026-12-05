import { KeyCode } from "../enums/KeyCode.js";
import { Modifier } from "../enums/Modifier.js";
import { PointerButton } from "../enums/PointerButton.js";

/**
 * A physical key, either side of a modifier, or a pointer button.
 *
 * @group Core
 */

export type Input = KeyCode | Modifier | PointerButton;
