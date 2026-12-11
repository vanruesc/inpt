/**
 * Pointer lock behavior for a mouse button.
 *
 * - `"none"` uses ordinary dragging with pointer capture. This is the default.
 * - `"lock"` emits movement throughout the lock and keeps the button logically held until the lock ends.
 * - `"lock-hold"` emits movement only while the button is physically held and releases the logical button on mouseup.
 *
 * Both lock modes keep the pointer locked after mouseup, including when a pending request completes after release.
 * If multiple buttons use the same lock, movement is emitted whenever any of those buttons allows it.
 * Both lock modes require the promise-based `requestPointerLock()` API.
 *
 * @group Settings
 */

export type PointerLockBehavior = "none" | "lock" | "lock-hold";
