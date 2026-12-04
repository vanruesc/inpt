import { PointerButton } from "inpt";
import type { InputManager } from "inpt";

/**
 * Routes an input event through the manager.
 *
 * @param manager - The manager under test.
 * @param type - The event type.
 * @param data - Additional event data.
 * @return The routed event.
 */

export function send(manager: InputManager, type: string, data: Record<string, unknown> = {}): Event {

	const event = new Event(type, { cancelable: true });

	for(const [key, value] of Object.entries(data)) {

		Object.defineProperty(event, key, { value });

	}

	manager.handleEvent(event);
	return event;

}

/**
 * Creates a pointer sample with matching viewport and screen coordinates.
 *
 * @param pointerId - The pointer ID.
 * @param clientX - The horizontal position.
 * @param clientY - The vertical position.
 * @param pointerType - The native pointer type.
 * @return The pointer properties for the event.
 * @return Event data for the sample.
 */

export function point(pointerId: number, clientX: number, clientY: number, pointerType = "touch") {

	return { pointerId, clientX, clientY, screenX: clientX, screenY: clientY, pointerType, button: PointerButton.MAIN };

}

/**
 * Records the manager's action and reset events.
 *
 * @param manager - The manager under test.
 * @return The event log.
 */

export function record(manager: InputManager): string[] {

	const events: string[] = [];

	for(const type of ["activate", "deactivate", "trigger"] as const) {

		manager.addEventListener(type, ({ action }) => events.push(`${type}:${action}`));

	}

	manager.addEventListener("reset", () => events.push("reset"));
	return events;

}
