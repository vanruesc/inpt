import { PointerButton } from "../../inputs/enums/PointerButton.js";
import { PointerLockBehavior } from "../../settings/PointerLockBehavior.js";

/**
 * Provides the current input target and releases mouse buttons after failed lock requests.
 */

interface PointerLockContext {

	/**
	 * The current input target, which can change during a request.
	 */

	readonly domElement: HTMLElement | null;

	/**
	 * Releases a mouse button that remained logically held while the request was pending.
	 *
	 * @param button - The button to release.
	 */

	releasePointerButton(button: PointerButton): void;

}

/**
 * Manages pointer lock requests and the mouse buttons that use them.
 *
 * @internal
 */

export class PointerLock {

	/**
	 * The input target and button release context.
	 */

	private readonly context: PointerLockContext;

	/**
	 * Physically held mouse buttons, including secondary presses without a pointer event.
	 */

	private readonly mouseButtons: Set<PointerButton>;

	/**
	 * Buttons that requested or joined the lock, with the behavior they had when pressed.
	 * Their modes remain active after release until the lock ends or the request fails.
	 */

	private readonly lockButtons: Map<PointerButton, PointerLockBehavior>;

	/**
	 * Cached movement eligibility for the current lock, updated when button or lock state changes.
	 */

	private _movementAllowed: boolean;

	/**
	 * The pending browser request. An abandoned request can still grant a lock and must be released.
	 */

	private pendingRequest: { abandoned: boolean } | null;

	/**
	 * Whether this instance is using the current pointer lock.
	 */

	private ownsLock: boolean;

	/**
	 * Constructs a pointer lock handler.
	 *
	 * @param context - The input target and button release context.
	 */

	constructor(context: PointerLockContext) {

		this.context = context;
		this.mouseButtons = new Set();
		this.lockButtons = new Map();
		this._movementAllowed = true;
		this.pendingRequest = null;
		this.ownsLock = false;

	}

	/**
	 * Indicates whether the current target supports requesting pointer lock.
	 */

	get supported(): boolean {

		return this.context.domElement?.requestPointerLock !== undefined;

	}

	/**
	 * Indicates whether the pointer is currently locked to the input target.
	 */

	get locked(): boolean {

		const element = this.context.domElement;
		return element !== null && element.ownerDocument.pointerLockElement === element;

	}

	/**
	 * Indicates whether the current lock allows movement events.
	 * A lock acquired outside this handler allows movement without a button press.
	 */

	get movementAllowed(): boolean {

		return this._movementAllowed;

	}

	/**
	 * Indicates whether an owned lock ended unexpectedly.
	 */

	get lost(): boolean {

		return this.ownsLock && !this.locked;

	}

	/**
	 * Records a physical mouse press and requests pointer lock when configured.
	 *
	 * @param button - The pressed button.
	 * @param behavior - The pointer lock behavior for this press.
	 */

	press(button: PointerButton, behavior: PointerLockBehavior): void {

		this.mouseButtons.add(button);

		const element = this.context.domElement;

		// Use ordinary button behavior until a request invalidated by a reset has settled.
		const interrupted = this.pendingRequest?.abandoned === true;

		if(interrupted || behavior === "none" || element?.requestPointerLock === undefined) {

			this._movementAllowed ||= this.lockButtons.has(button);
			return;

		}

		this.lockButtons.set(button, behavior);
		this._movementAllowed = true;
		void this.request(element);

	}

	/**
	 * Records a physical mouse release while keeping the pointer lock active.
	 *
	 * @param button - The released button.
	 * @return Whether to release the logical button.
	 */

	release(button: PointerButton): boolean {

		if(!this.mouseButtons.delete(button)) {

			return false;

		}

		const behavior = this.lockButtons.get(button);

		if(behavior === "lock-hold") {

			this.updateMovementAllowed();

		}

		return behavior !== "lock";

	}

	/**
	 * Refreshes movement eligibility after a lock-hold button is released.
	 */

	private updateMovementAllowed(): void {

		for(const [button, behavior] of this.lockButtons) {

			if(behavior === "lock" || this.mouseButtons.has(button)) {

				this._movementAllowed = true;
				return;

			}

		}

		this._movementAllowed = false;

	}

	/**
	 * Clears mouse button state and releases the current lock. Pending requests settle normally.
	 *
	 * @param element - The target that held input before the reset.
	 */

	clear(element = this.context.domElement): void {

		if(this.pendingRequest !== null) {

			this.pendingRequest.abandoned = true;

		}

		this.mouseButtons.clear();
		this.lockButtons.clear();
		this._movementAllowed = true;
		this.exit(element);

	}

	/**
	 * Requests pointer lock and handles the result against the current target and lock state.
	 *
	 * @param element - The target that initiated the request.
	 * @return A promise that resolves after the request is handled.
	 */

	private async request(element: HTMLElement): Promise<void> {

		if(this.pendingRequest !== null) {

			return;

		}

		const document = element.ownerDocument;

		if(document.pointerLockElement === element) {

			this.ownsLock = true;
			return;

		}

		const request = { abandoned: false };
		this.pendingRequest = request;

		try {

			await element.requestPointerLock();

		} catch {

			// Check the actual lock state below after a failed request.

		}

		this.pendingRequest = null;
		const current = !request.abandoned && this.context.domElement === element;

		if(document.pointerLockElement === element) {

			if(current && this.lockButtons.size > 0) {

				this.ownsLock = true;

			} else {

				document.exitPointerLock();

			}

			return;

		}

		if(!current) {

			return;

		}

		const buttons = Array.from(this.lockButtons.keys());
		this.lockButtons.clear();
		this._movementAllowed = true;

		// A denied lock request leaves physically held buttons with ordinary hold behavior.
		for(const button of buttons) {

			if(!this.mouseButtons.has(button)) {

				this.context.releasePointerButton(button);

			}

		}

	}

	/**
	 * Releases the target's lock and clears ownership before the change event.
	 *
	 * @param element - The target to unlock.
	 */

	private exit(element: HTMLElement | null): void {

		this.ownsLock = false;

		if(element !== null && element.ownerDocument.pointerLockElement === element) {

			element.ownerDocument.exitPointerLock?.();

		}

	}

}
