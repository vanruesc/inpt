import { InputDevice } from "../enums/InputDevice.js";
import { MovementEvent } from "../events/MovementEvent.js";
import { PointerPosition } from "./PointerPosition.js";

/**
 * The minimum usable distance in CSS pixels for measuring scale or angle.
 */

const minDistance = 1e-6;

/**
 * Changes in pinch and rotation geometry for one pointer sample.
 */

interface GestureDelta {

	/**
	 * The scale factor, when the pointer distances are usable.
	 */

	scale: number | undefined;

	/**
	 * The rotation delta in radians, when the pointer angles are usable.
	 */

	rotation: number | undefined;

}

/**
 * Tracks pressed pointers and measures single-pointer and multi-pointer movement.
 *
 * @internal
 */

export class PointerMovement {

	/**
	 * The pressed pointers by ID.
	 */

	private readonly positions: Map<number, PointerPosition>;

	/**
	 * Reused to report gesture changes separately from pointer movement.
	 */

	private readonly gestureDelta: GestureDelta;

	/**
	 * Whether pointer lock excludes non-mouse pointers from gesture geometry.
	 */

	private locked: boolean;

	/**
	 * The number of pointers contributing to the current geometry.
	 */

	private count: number;

	/**
	 * The horizontal center of the gesture.
	 */

	private centerX: number;

	/**
	 * The vertical center of the gesture.
	 */

	private centerY: number;

	/**
	 * The average distance between each pair of pointers.
	 */

	private distance: number;

	/**
	 * The angle from the centroid to the lowest-ID pointer, when defined.
	 */

	private angle: number | undefined;

	/**
	 * The last horizontal mouse position, including movement without a pressed button.
	 */

	private mouseX: number;

	/**
	 * The last vertical mouse position, including movement without a pressed button.
	 */

	private mouseY: number;

	/**
	 * Constructs an empty pointer movement tracker.
	 */

	constructor() {

		this.positions = new Map();
		this.gestureDelta = { scale: undefined, rotation: undefined };
		this.locked = false;
		this.count = 0;
		this.centerX = 0;
		this.centerY = 0;
		this.distance = 0;
		this.angle = undefined;
		this.mouseX = 0;
		this.mouseY = 0;

	}

	/**
	 * The number of non-mouse pointers eligible for gestures.
	 */

	get gesturePointerCount(): number {

		return this.count;

	}

	/**
	 * Returns the IDs of pressed pointers, including the mouse.
	 *
	 * @return An iterator over the pressed pointer IDs.
	 */

	ids(): IterableIterator<number> {

		return this.positions.keys();

	}

	/**
	 * Checks whether a pointer is tracked.
	 *
	 * @param id - The pointer ID.
	 * @return Whether the pointer is pressed.
	 */

	has(id: number): boolean {

		return this.positions.has(id);

	}

	/**
	 * Records a press and sets a new gesture reference when a non-mouse pointer joins.
	 *
	 * @param event - The pointer press.
	 * @return The recorded press.
	 */

	press(event: PointerEvent): PointerPosition {

		const position = new PointerPosition(event);
		this.positions.set(event.pointerId, position);

		if(position.device === InputDevice.MOUSE) {

			this.mouseX = position.x;
			this.mouseY = position.y;

		} else {

			this.measure();

		}

		return position;

	}

	/**
	 * Removes a pointer and updates the centroid if needed.
	 *
	 * @param id - The released pointer ID.
	 * @return Its original press, if tracked.
	 */

	release(id: number): PointerPosition | undefined {

		const position = this.positions.get(id);
		this.positions.delete(id);

		if(position !== undefined && position.device !== InputDevice.MOUSE) {

			this.measure();

		}

		return position;

	}

	/**
	 * Updates eligibility and sets a fresh reference on a pointer lock transition.
	 *
	 * @param locked - Whether the pointer is locked.
	 * @return Whether the number of eligible pointers changed.
	 */

	setLocked(locked: boolean): boolean {

		if(locked === this.locked) {

			return false;

		}

		const count = this.count;
		this.locked = locked;
		this.measure();
		return count !== this.count;

	}

	/**
	 * Updates the reusable movement event from a native pointer sample.
	 *
	 * @param event - The native movement sample.
	 * @param movement - The event to update, before sensitivity is applied.
	 * @return Reused gesture deltas for a multi-pointer sample, when available.
	 */

	move(event: PointerEvent, movement: MovementEvent): Readonly<GestureDelta> | undefined {

		const position = this.positions.get(event.pointerId);
		movement.pointerCount = this.positions.size;
		movement.gesturePointerCount = this.count;
		movement.x = event.screenX;
		movement.y = event.screenY;
		movement.centroidX = undefined;
		movement.centroidY = undefined;

		if(event.pointerType === "mouse") {

			this.moveMouse(event, movement, position);
			return undefined;

		}

		if(position === undefined) {

			movement.deltaX = 0;
			movement.deltaY = 0;
			return undefined;

		}

		// Native movement deltas can be zero for touch or pen even when its position changed.
		movement.deltaX = event.clientX - position.x;
		movement.deltaY = event.clientY - position.y;
		position.x = event.clientX;
		position.y = event.clientY;

		if(this.count === 0) {

			return undefined;

		}

		let gesture: Readonly<GestureDelta> | undefined;

		if(this.count === 1) {

			this.centerX = position.x;
			this.centerY = position.y;

		} else {

			gesture = this.moveGesture(movement);

		}

		movement.centroidX = this.centerX;
		movement.centroidY = this.centerY;
		return gesture;

	}

	/**
	 * Updates mouse deltas using screen coordinates as the fallback reference.
	 *
	 * @param event - The native mouse movement sample.
	 * @param movement - The movement event to populate.
	 * @param position - The last position of the pressed mouse pointer, if tracked.
	 */

	private moveMouse(event: PointerEvent, movement: MovementEvent, position: PointerPosition | undefined): void {

		movement.deltaX = event.movementX ?? event.screenX - (position?.x ?? this.mouseX);
		movement.deltaY = event.movementY ?? event.screenY - (position?.y ?? this.mouseY);
		this.mouseX = event.screenX;
		this.mouseY = event.screenY;

		if(position !== undefined) {

			position.x = event.screenX;
			position.y = event.screenY;

		}

	}

	/**
	 * Measures the change from the previous geometry of the same pointer set.
	 *
	 * @param movement - The event to populate with centroid movement.
	 * @return The scale and rotation deltas for this sample.
	 */

	private moveGesture(movement: MovementEvent): Readonly<GestureDelta> {

		const previousX = this.centerX;
		const previousY = this.centerY;
		const previousDistance = this.distance;
		const previousAngle = this.angle;
		this.measure();

		movement.deltaX = this.centerX - previousX;
		movement.deltaY = this.centerY - previousY;

		const gesture = this.gestureDelta;
		gesture.scale = previousDistance > minDistance && this.distance > minDistance ?
			this.distance / previousDistance : undefined;
		gesture.rotation = undefined;

		if(previousAngle !== undefined && this.angle !== undefined) {

			const delta = this.angle - previousAngle;

			// Keep the signed delta continuous across the -π / +π boundary.
			gesture.rotation = Math.atan2(Math.sin(delta), Math.cos(delta));

		}

		return gesture;

	}

	/**
	 * Refreshes the centroid, mean pairwise distance and reference angle.
	 */

	private measure(): void {

		let count = 0;
		let x = 0;
		let y = 0;
		let pairDistanceSum = 0;
		let anchorId = Infinity;
		let anchor: PointerPosition | undefined;

		if(!this.locked) {

			for(const [id, position] of this.positions) {

				if(position.device === InputDevice.MOUSE) {

					continue;

				}

				++count;
				x += position.x;
				y += position.y;

				// The lowest ID gives rotation a stable reference as the same contacts move.
				if(id < anchorId) {

					anchorId = id;
					anchor = position;

				}

				// Count each pair once, regardless of insertion order.
				for(const [otherId, other] of this.positions) {

					if(otherId < id && other.device !== InputDevice.MOUSE) {

						pairDistanceSum += Math.hypot(position.x - other.x, position.y - other.y);

					}

				}

			}

		}

		this.count = count;
		this.centerX = count > 0 ? x / count : 0;
		this.centerY = count > 0 ? y / count : 0;
		// There are count * (count - 1) / 2 unordered pairs.
		this.distance = count >= 2 ? (2 * pairDistanceSum) / (count * (count - 1)) : 0;
		this.angle = undefined;

		if(count >= 3 && anchor !== undefined) {

			const dx = anchor.x - this.centerX;
			const dy = anchor.y - this.centerY;

			if(Math.hypot(dx, dy) > minDistance) {

				this.angle = Math.atan2(dy, dx);

			}

		}

	}

	/**
	 * Clears pressed pointers and their movement references.
	 */

	clear(): void {

		this.positions.clear();
		this.mouseX = 0;
		this.mouseY = 0;
		this.measure();

	}

}
