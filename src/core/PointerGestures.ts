import { ClickTriggerEvent } from "../enums/ClickTriggerEvent.js";
import { GestureChannel } from "../enums/GestureChannel.js";
import { PointerButton } from "../enums/PointerButton.js";
import { TapGroupType } from "../enums/TapGroupType.js";
import { ClickMatch } from "../settings/ClickMatch.js";
import { PointerSettings } from "../settings/PointerSettings.js";
import { ClientPosition } from "./ClientPosition.js";
import { PendingGesture } from "./PendingGesture.js";
import { TapGroup } from "./TapGroup.js";
import { TapSeries } from "./TapSeries.js";

/**
 * Returns the distance between two pointer positions in CSS pixels.
 *
 * @param a - The first position.
 * @param b - The second position.
 * @return The distance.
 */

function distance(a: ClientPosition, b: ClientPosition): number {

	return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

}

/**
 * Recognizes completed pointer gestures and resolves exclusive multi-click matches.
 *
 * @internal
 */

export class PointerGestures {

	/**
	 * The settings used to recognize gestures.
	 */

	private readonly settings: PointerSettings;

	/**
	 * Finds a trigger for a completed gesture.
	 */

	private readonly match: (type: ClickTriggerEvent, count: number, pointers: number) => ClickMatch | undefined;

	/**
	 * Emits the action associated with a trigger.
	 */

	private readonly emit: (action: string) => void;

	/**
	 * The contacts that can still complete as a tap.
	 */

	private group: TapGroup | undefined;

	/**
	 * The latest tap series for each pointer type.
	 */

	private readonly taps: Map<TapGroupType, TapSeries>;

	/**
	 * A pending exclusive action for each gesture channel.
	 */

	private readonly pending: Map<GestureChannel, PendingGesture>;

	/**
	 * Whether a mouse press has started a fresh click.
	 */

	private mousePressed: boolean;

	/**
	 * The most recent native mouse click count.
	 */

	private lastDetail: number;

	/**
	 * Clicks from the current native series that occurred before the last reset.
	 */

	private clickOffset: number;

	/**
	 * Changes when a listener resets gesture recognition during dispatch.
	 */

	private revision: number;

	/**
	 * Constructs a pointer gesture recognizer.
	 *
	 * @param settings - The pointer settings.
	 * @param match - Finds the best matching trigger.
	 * @param emit - Emits a matched action.
	 */

	constructor(settings: PointerSettings, match: PointerGestures["match"], emit: PointerGestures["emit"]) {

		this.group = undefined;
		this.taps = new Map();
		this.pending = new Map();
		this.mousePressed = false;
		this.lastDetail = 0;
		this.clickOffset = 0;
		this.revision = 0;

		this.settings = settings;
		this.match = match;
		this.emit = emit;

	}

	/**
	 * Records the start of a primary mouse click.
	 */

	mouseDown(): void {

		this.mousePressed = true;

	}

	/**
	 * Completes a native primary mouse click.
	 *
	 * @param event - The native click event.
	 */

	click(event: MouseEvent): void {

		const pointerType = (event as PointerEvent).pointerType;

		if(!this.mousePressed || (event.button as PointerButton) !== PointerButton.MAIN || event.detail < 1 ||
			(pointerType && pointerType !== "mouse")) {

			return;

		}

		this.mousePressed = false;

		if(this.lastDetail === 0 || event.detail <= this.lastDetail) {

			// A browser can keep its native click series across a manager reset.
			this.clickOffset = event.detail - 1;

		}

		this.lastDetail = event.detail;

		if(this.complete("click", event.detail - this.clickOffset)) {

			event.preventDefault();

		}

	}

	/**
	 * Starts or extends a possible tap while eligible pointers are down.
	 *
	 * @param event - The pointer press.
	 * @param pointerCount - The number of eligible pointers, including this press.
	 */

	pointerDown(event: PointerEvent, pointerCount: number): void {

		const type = event.pointerType;
		const main = (event.button as PointerButton) === PointerButton.MAIN;
		const group = this.group;

		if(pointerCount === 1) {

			if((type === "touch" || type === "pen") && event.isPrimary && main) {

				this.group = new TapGroup(type, event);

			}

			return;

		}

		// Every contact must land before the first release so that they all overlap.
		if(type === "touch" && group?.type === "touch" && !group.releasing && main) {

			this.cancelSingleTaps();
			group.starts.set(event.pointerId, event);

		} else {

			this.cancelTaps();

		}

	}

	/**
	 * Cancels touch and pen tap candidates, series and exclusive timers.
	 */

	cancelTaps(): void {

		this.group = undefined;
		this.taps.clear();
		this.cancelPending("touch");
		this.cancelPending("pen");

	}

	/**
	 * Discards single-contact tap series and timers when contacts overlap.
	 */

	private cancelSingleTaps(): void {

		for(const type of ["touch", "pen"] as const) {

			if(this.taps.get(type)?.pointers === 1) {

				this.taps.delete(type);

			}

			if(this.pending.get(type)?.pointers === 1) {

				this.cancelPending(type);

			}

		}

	}

	/**
	 * Discards tap candidates that moved too far, even if they later return to the start.
	 *
	 * @param event - The pointer movement.
	 */

	pointerMove(event: PointerEvent): void {

		const group = this.group;
		const start = group?.starts.get(event.pointerId);

		if(group !== undefined && start !== undefined && distance(start, event) > this.settings.tapMaxDistance) {

			this.discardTap(group.type);

		}

	}

	/**
	 * Records a release and completes the tap when all contacts have lifted.
	 *
	 * @param event - The pointer release.
	 */

	pointerUp(event: PointerEvent): void {

		const group = this.group;
		const start = group?.starts.get(event.pointerId);

		if(group === undefined || start === undefined) {

			return;

		}

		if(event.timeStamp - group.timeStamp > this.settings.tapMaxDuration ||
			distance(start, event) > this.settings.tapMaxDistance) {

			this.discardTap(group.type);
			return;

		}

		const tap = group.release(event);

		if(tap === undefined) {

			return;

		}

		this.group = undefined;
		const previous = this.taps.get(group.type);

		if(previous !== undefined && previous.pointers === tap.pointers &&
			tap.timeStamp - previous.timeStamp <= this.settings.multiClickInterval &&
			distance(previous, tap) <= this.settings.tapMaxDistance) {

			tap.count = previous.count + 1;

		}

		this.taps.set(group.type, tap);
		this.complete(group.type, tap.count, tap.pointers);

	}

	/**
	 * Discards an unfinished tap and its series progress. A pending action can still fire for an earlier valid tap.
	 *
	 * @param type - The native pointer type of the invalid tap.
	 */

	private discardTap(type: TapGroupType): void {

		this.group = undefined;
		this.taps.delete(type);

	}

	/**
	 * Clears and returns an exclusive action waiting in a gesture channel.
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
	 * Starts an exclusive wait for a higher count in the same gesture series.
	 *
	 * @param channel - The gesture series.
	 * @param action - The action to fire if the wait expires.
	 * @param pointers - The number of simultaneous contacts in the gesture.
	 */

	private defer(channel: GestureChannel, action: string, pointers: number): void {

		const timer = setTimeout(() => {

			this.pending.delete(channel);

			if(channel === "click") {

				// The exclusive wait can end before the browser's native click series.
				this.lastDetail = 0;

			}

			this.emit(action);

		}, this.settings.multiClickInterval);

		this.pending.set(channel, { action, pointers, timer });

	}

	/**
	 * Resolves a completed gesture and any lower-count action waiting on it.
	 *
	 * @param channel - The gesture series.
	 * @param count - The number of consecutive gestures.
	 * @param pointers - The number of simultaneous contacts in the gesture.
	 * @return Whether the gesture matched a binding.
	 */

	private complete(channel: GestureChannel, count: number, pointers = 1): boolean {

		const pending = this.cancelPending(channel);

		if(pending !== undefined && count === 1) {

			// A new series means the browser or tap recognizer ended the old one.
			const revision = this.revision;
			this.emit(pending.action);

			if(revision !== this.revision) {

				return false;

			}

		}

		const match = this.match(channel === "click" ? "click" : "tap", count, pointers);
		if(match === undefined) {

			// An unbound intermediate count can still lead to a higher-count match.
			if(count > 1 && pending !== undefined) {

				this.defer(channel, pending.action, pointers);

			}

			return false;

		}

		if(match.defer) {

			this.defer(channel, match.action, pointers);

		} else {

			this.emit(match.action);

		}

		return true;

	}

	/**
	 * Clears unfinished gestures and cancels pending exclusive actions.
	 */

	clear(): void {

		++this.revision;

		this.mousePressed = false;
		this.lastDetail = 0;
		this.cancelTaps();
		this.cancelPending("click");

	}

}
