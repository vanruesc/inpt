import { InputManager, PointerButton } from "inpt";
import type { InputManagerOptions } from "inpt";

/**
 * Simulates a visibility change in the browser fixture.
 */

export function setPageHidden(hidden: boolean): void {

	Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
	document.dispatchEvent(new Event("visibilitychange"));

}

/**
 * Dispatches an input event on the target where the source listens for it.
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

	const element = manager.domElement;

	if(element === null) {

		throw new Error("Input events require a test DOM target");

	}

	const document = element.ownerDocument;

	switch(type) {

		case "keydown":
		case "keyup":
		case "pointerup":
		case "mouseup":
		case "pointerlockchange":
			document.dispatchEvent(event);
			break;

		case "blur":
			document.defaultView?.dispatchEvent(event);
			break;

		default:
			element.dispatchEvent(event);
			break;

	}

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
 * Sends a group tap at the given contact positions.
 *
 * @param manager - The manager under test.
 * @param positions - Viewport coordinates, starting with the primary touch.
 * @param timeStamp - The time of the first press.
 */

export function touchTap(manager: InputManager, positions: readonly (readonly [number, number])[],
	timeStamp: number): void {

	const contacts = positions.map(([x, y], i) => ({ ...point(i + 1, x, y), isPrimary: i === 0 }));

	for(const [i, contact] of contacts.entries()) {

		send(manager, "pointerdown", { ...contact, timeStamp: timeStamp + i });

	}

	for(const [i, contact] of contacts.entries()) {

		send(manager, "pointerup", { ...contact, timeStamp: timeStamp + contacts.length + i });

	}

}

/**
 * Creates a manager with a DOM event target for unit tests.
 *
 * @param options - The manager options.
 * @return The input manager.
 */

export function createInputManager(options?: InputManagerOptions): InputManager {

	return new InputManager({ domElement: createInputTarget().element, ...options });

}

/**
 * Creates an input target and document with native event dispatch.
 *
 * @return The target and its document.
 */

export function createInputTarget() {

	const document = Object.assign(new EventTarget(), {
		defaultView: new EventTarget(),
		pointerLockElement: null as HTMLElement | null,
		exitPointerLock() {

			document.pointerLockElement = null;
			document.dispatchEvent(new Event("pointerlockchange"));

		}
	});

	const element = Object.assign(new EventTarget(), {
		ownerDocument: document,
		style: { touchAction: "" }
	});

	return { document, element: element as unknown as HTMLElement };

}

/**
 * Creates a pointer lock target with controllable request completion.
 *
 * @param requestPointerLock - The native request substitute.
 * @return The target and its document.
 */

export function createPointerLockTarget(requestPointerLock: () => Promise<void>) {

	const { document, element } = createInputTarget();
	Object.assign(element, { requestPointerLock });
	return { document, element };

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
