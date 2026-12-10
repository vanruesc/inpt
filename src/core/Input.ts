import { KeyCode } from "../enums/KeyCode.js";
import { Modifier } from "../enums/Modifier.js";
import { PointerButton } from "../enums/PointerButton.js";
import { SourceInput } from "./SourceInput.js";

/**
 * A key, generic modifier, pointer button, or input source control used in a binding.
 *
 * @group Core
 */

export type Input = KeyCode | Modifier | PointerButton | SourceInput;
