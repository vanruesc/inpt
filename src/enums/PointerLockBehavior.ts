/**
 * Pointer lock behavior for a mouse button.
 *
 * - `"none"` uses ordinary dragging with pointer capture. This is the default.
 * - `"lock"` keeps the button logically held until pointer lock ends.
 * - `"lock-hold"` keeps pointer lock while the button is physically held.
 *
 * Both lock modes require the promise-based `requestPointerLock()` API.
 *
 * @group Core
 */

export type PointerLockBehavior = "none" | "lock" | "lock-hold";
