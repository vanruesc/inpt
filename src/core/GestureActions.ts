import type { PointerGestureInputEvent } from "../events/PointerGestureInputEvent.js";
import type { ClickMatch } from "../settings/bindings/ClickMatch.js";
import type { ClickTriggerEvent } from "../settings/bindings/ClickTriggerEvent.js";
import type { PointerSettings } from "../settings/PointerSettings.js";
import type { GestureChannel } from "../sources/pointer/GestureChannel.js";
import type { PendingGesture } from "./PendingGesture.js";

/**
 * Provides the bindings and output used to resolve completed gestures.
 */

interface GestureActionsContext {

	/**
	 * The device settings that define the exclusive wait interval.
	 */

	readonly settings: { readonly pointer: PointerSettings };

	/**
	 * Finds the action for a completed gesture in the current contexts.
	 *
	 * @param event - The gesture kind.
	 * @param count - The gesture series count.
	 * @param pointers - The number of contacts.
	 * @return The matching trigger, if any.
	 */

	matchClick(event: ClickTriggerEvent, count: number, pointers: number): ClickMatch | undefined;

	/**
	 * Emits a one-shot action.
	 *
	 * @param action - The matching action.
	 */

	trigger(action: string): void;

}

/**
 * Matches recognized gestures and handles exclusive waits for higher counts.
 *
 * @internal
 */

export class GestureActions {

	/**
	 * The binding and action context.
	 */

	private readonly context: GestureActionsContext;

	/**
	 * Exclusive actions waiting for additional clicks or taps.
	 */

	private readonly pending: Map<GestureChannel, PendingGesture>;

	/**
	 * The browser's most recent click detail, or zero when the series is interrupted.
	 */

	private lastDetail: number;

	/**
	 * The browser click count preceding the current binding series.
	 */

	private clickOffset: number;

	/**
	 * Constructs a gesture action resolver.
	 *
	 * @param context - The manager's binding and action context.
	 */

	constructor(context: GestureActionsContext) {

		this.context = context;
		this.pending = new Map();
		this.lastDetail = 0;
		this.clickOffset = 0;

	}

	/**
	 * Rebases the native count when the browser or a binding interruption starts a new series.
	 *
	 * @param detail - The browser click count.
	 * @return The current binding series count.
	 */

	private clickCount(detail: number): number {

		if(this.lastDetail === 0 || detail <= this.lastDetail) {

			this.clickOffset = detail - 1;

		}

		this.lastDetail = detail;
		return detail - this.clickOffset;

	}

	/**
	 * Stops and returns a pending exclusive action.
	 *
	 * @param channel - The gesture series.
	 * @return The canceled action and timer, if any.
	 */

	private cancelPending(channel: GestureChannel): PendingGesture | undefined {

		const pending = this.pending.get(channel);

		if(pending !== undefined) {

			clearTimeout(pending.timer);
			this.pending.delete(channel);

		}

		return pending;

	}

	/**
	 * Waits for a higher count before publishing an exclusive match.
	 *
	 * @param channel - The gesture series.
	 * @param action - The action to fire if the wait expires.
	 * @param pointers - The contact count represented by the action.
	 */

	private defer(channel: GestureChannel, action: string, pointers: number): void {

		const timer = setTimeout(() => {

			this.pending.delete(channel);

			if(channel === "click") {

				// The binding's wait can end before the browser's native click series.
				this.lastDetail = 0;

			}

			this.context.trigger(action);

		}, this.context.settings.pointer.multiClickInterval);

		this.pending.set(channel, { action, pointers, timer });

	}

	/**
	 * Resolves a completed gesture against the contexts active at the time of matching.
	 *
	 * @param event - The recognized gesture.
	 * @return Whether a binding consumed the gesture.
	 */

	complete(event: PointerGestureInputEvent): boolean {

		const { channel, pointers } = event;
		const click = channel === "click";
		const count = click ? this.clickCount(event.count) : event.count;
		const pending = this.cancelPending(channel);

		if(pending !== undefined && count === 1) {

			// A new series closes the previous one. Its action can change the current context.
			this.context.trigger(pending.action);

		}

		const match = this.context.matchClick(click ? "click" : "tap", count, pointers);

		if(match === undefined) {

			if(count > 1 && pending !== undefined) {

				this.defer(channel, pending.action, pending.pointers);

			}

			return false;

		}

		if(match.defer) {

			this.defer(channel, match.action, pointers);

		} else {

			this.context.trigger(match.action);

		}

		return true;

	}

	/**
	 * Cancels pending touch and pen actions interrupted by contact changes.
	 *
	 * @param pointers - The contact count to cancel, or zero to cancel all pending taps.
	 */

	cancelTaps(pointers = 0): void {

		for(const channel of ["touch", "pen"] as const) {

			if(pointers === 0 || this.pending.get(channel)?.pointers === pointers) {

				this.cancelPending(channel);

			}

		}

	}

	/**
	 * Cancels pending gesture actions and starts a fresh click series.
	 */

	clear(): void {

		this.lastDetail = 0;
		this.cancelTaps();
		this.cancelPending("click");

	}

}
