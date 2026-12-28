import type { Event } from "synthetic-event";
import type { ActionEvent } from "../events/ActionEvent.js";
import type { AnalogActionEvent } from "../events/AnalogActionEvent.js";
import type { MovementEvent } from "../events/MovementEvent.js";
import type { RotateActionEvent } from "../events/RotateActionEvent.js";
import type { ScaleActionEvent } from "../events/ScaleActionEvent.js";
import type { WheelActionEvent } from "../events/WheelActionEvent.js";

/**
 * Events emitted by the input manager.
 *
 * When the active actions change, `deactivate` events precede `activate` events.
 *
 * @remarks Dispatching a pointer move synchronously from a listener can overwrite the values of a `move`, `scale`,
 * or `rotate` event that is still being dispatched.
 * @group Core
 */

export interface InputManagerEventMap {

	/**
	 * Fires when the first binding for an action becomes active.
	 *
	 * @remarks Applies to `hold`, `orderedHold`, `pinch`, and `rotate` bindings.
	 */

	activate: ActionEvent<"activate">;

	/**
	 * Fires when the last active binding for an action ends.
	 *
	 * @remarks A context change, source cancellation, or reset can also end an action.
	 */

	deactivate: ActionEvent<"deactivate">;

	/**
	 * Fires once when a `press`, `release`, `sequence`, `click`, or `tap` binding triggers an action.
	 */

	trigger: ActionEvent<"trigger">;

	/**
	 * Reports pointer movement independently of action bindings.
	 *
	 * @remarks The event object may be reused. Copy any values you need to keep.
	 */

	move: MovementEvent;

	/**
	 * Fires after `move` when a `pinch` binding matches and a scale factor is available.
	 *
	 * @remarks The event object is reused. Copy any values you need to keep.
	 */

	scale: ScaleActionEvent;

	/**
	 * Fires after `move` when a `rotate` binding matches and a rotation delta is available.
	 *
	 * @remarks The event object is reused. Copy any values you need to keep.
	 */

	rotate: RotateActionEvent;

	/**
	 * Fires with signed scroll deltas when a `wheel` binding matches.
	 */

	wheel: WheelActionEvent;

	/**
	 * Fires when the absolute value of a bound gamepad control changes.
	 *
	 * @remarks The manager sends a neutral value when a control stops driving an action, including when its binding
	 * stops matching or its source is cleared.
	 */

	analog: AnalogActionEvent;

	/**
	 * Fires after the manager clears held inputs, sequences, and pending gestures and emits any final `analog` and
	 * `deactivate` events.
	 *
	 * @remarks Loss of focus, pointer interruption, editing bindings, and disabling the manager can cause a reset.
	 */

	reset: Event<"reset">;

}
