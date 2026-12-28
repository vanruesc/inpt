import type { HandledInputEvent } from "./HandledInputEvent.js";

/**
 * A native context menu request to check against the active bindings.
 * A handled request suppresses the native menu.
 *
 * @internal
 */

export type ContextMenuInputEvent = HandledInputEvent<"contextmenu">;
