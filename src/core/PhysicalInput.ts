import { KeyCode } from "../enums/KeyCode.js";
import { PointerButton } from "../enums/PointerButton.js";
import { SourceInput } from "./SourceInput.js";

/**
 * A keyboard key, pointer button, or input source control that can change state directly.
 *
 * @internal
 */

export type PhysicalInput = KeyCode | PointerButton | SourceInput;
