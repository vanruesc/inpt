import { PointerButton } from "../../inputs/enums/PointerButton.js";
import { ClickMatch } from "../../settings/bindings/ClickMatch.js";
import { ClickTriggerEvent } from "../../settings/bindings/ClickTriggerEvent.js";
import { InputSettings } from "../../settings/InputSettings.js";
import { distance } from "./ClientPosition.js";
import { GestureChannel } from "./GestureChannel.js";
import { PendingGesture } from "./PendingGesture.js";
import { TapGroup } from "./TapGroup.js";
import { TapGroupType } from "./TapGroupType.js";
import { TapSeries } from "./TapSeries.js";

/**
 * Provides the settings, input state and action dispatch for pointer gestures.
 */

interface PointerGesturesContext {

	/**
	 * The settings used to recognize gestures.
	 */

	readonly settings: InputSettings;

	/**
	 * Matches a completed gesture against the eligible bindings.
	 *
	 * @param event - The kind of gesture.
	 * @param count - The number of consecutive gestures.
	 * @param pointers - The number of simultaneous contacts.
	 * @return The matching trigger, if any.
	 */

	matchClick(event: ClickTriggerEvent, count: number, pointers: number): ClickMatch | undefined;

	/**
	 * Emits a one-shot action.
	 *
	 * @param action - The triggered action.
	 */

	trigger(action: string): void;

}

/**
 * Recognizes completed pointer gestures and resolves exclusive multi-click matches.
 *
 * @internal
 */

export class PointerGestures {

	/**
	 * The context used to match and emit actions.
	 */

	private readonly context: PointerGesturesContext;

	/**
	 * The active tap group, or `null` when no tap is in progress.
	 */

	private group: TapGroup | null;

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
	 * @param context - The settings, input state and action dispatch.
	 */

	constructor(context: PointerGesturesContext) {

		this.group = null;
		this.taps = new Map();
		this.pending = new Map();
		this.mousePressed = false;
		this.lastDetail = 0;
		this.clickOffset = 0;
		this.revision = 0;

		this.context = context;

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

		this.group = null;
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
		const { tapMaxDistance } = this.context.settings.pointer;

		if(group !== null && start !== undefined && distance(start, event) > tapMaxDistance) {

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

		if(group === null || start === undefined) {

			return;

		}

		const { pointer } = this.context.settings;

		if((event.timeStamp - group.timeStamp > pointer.tapMaxDuration) ||
			(distance(start, event) > pointer.tapMaxDistance)) {

			this.discardTap(group.type);
			return;

		}

		const tap = group.release(event);

		if(tap === undefined) {

			return;

		}

		this.group = null;
		const previous = this.taps.get(group.type);

		if(previous !== undefined && previous.pointers === tap.pointers &&
			tap.timeStamp - previous.timeStamp <= pointer.multiClickInterval &&
			distance(previous, tap) <= pointer.tapMaxDistance) {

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

		this.group = null;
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

			this.context.trigger(action);

		}, this.context.settings.pointer.multiClickInterval);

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
			this.context.trigger(pending.action);

			if(revision !== this.revision) {

				return false;

			}

		}

		const type = channel === "click" ? "click" : "tap";
		const match = this.context.matchClick(type, count, pointers);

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

			this.context.trigger(match.action);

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
