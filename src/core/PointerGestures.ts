import { ClickTriggerEvent } from "../enums/ClickTriggerEvent.js";
import { GestureChannel } from "../enums/GestureChannel.js";
import { PointerButton } from "../enums/PointerButton.js";
import { ClickMatch } from "../settings/ClickMatch.js";
import { PointerSettings } from "../settings/PointerSettings.js";
import { PendingGesture } from "./PendingGesture.js";
import { TapSeries } from "./TapSeries.js";

/**
 * Returns the distance between two pointer positions in CSS pixels.
 *
 * @param a - The first position.
 * @param b - The second position.
 * @return The distance.
 */

function distance(a: PointerEvent, b: PointerEvent): number {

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

	private readonly match: (type: "click" | "tap", count: number) => ClickMatch | undefined;

	/**
	 * Emits the action associated with a trigger.
	 */

	private readonly emit: (action: string) => void;

	/**
	 * Touch or pen presses that can still complete as taps.
	 */

	private readonly starts: Map<number, PointerEvent>;

	/**
	 * The latest tap series for each pointer type.
	 */

	private readonly taps: Map<string, TapSeries>;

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

		this.starts = new Map();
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
	 * Starts tracking a possible touch or pen tap.
	 *
	 * @param event - The pointer press.
	 */

	pointerDown(event: PointerEvent): void {

		if((event.pointerType === "touch" || event.pointerType === "pen") &&
			event.isPrimary && (event.button as PointerButton) === PointerButton.MAIN) {

			this.starts.set(event.pointerId, event);

		}

	}

	/**
	 * Cancels touch and pen tap candidates, series and exclusive timers.
	 */

	cancelTaps(): void {

		this.starts.clear();
		this.taps.clear();

		for(const [channel, { timer }] of this.pending) {

			if(channel !== "click") {

				clearTimeout(timer);
				this.pending.delete(channel);

			}

		}

	}

	/**
	 * Discards tap candidates that moved too far, even if they later return to the start.
	 *
	 * @param event - The pointer movement.
	 */

	pointerMove(event: PointerEvent): void {

		const start = this.starts.get(event.pointerId);

		if(start !== undefined && distance(start, event) > this.settings.tapMaxDistance) {

			this.starts.delete(event.pointerId);
			this.taps.delete(event.pointerType);

		}

	}

	/**
	 * Completes a possible touch or pen tap.
	 *
	 * @param event - The pointer release.
	 */

	pointerUp(event: PointerEvent): void {

		const start = this.starts.get(event.pointerId);
		this.starts.delete(event.pointerId);

		if(start === undefined || (event.pointerType !== "touch" && event.pointerType !== "pen")) {

			return;

		}

		const type = event.pointerType;

		if(event.timeStamp - start.timeStamp > this.settings.tapMaxDuration ||
			distance(start, event) > this.settings.tapMaxDistance) {

			this.taps.delete(type);
			return;

		}

		const previous = this.taps.get(type);
		const count = previous !== undefined &&
			event.timeStamp - previous.event.timeStamp <= this.settings.multiClickInterval &&
			distance(previous.event, event) <= this.settings.tapMaxDistance ? previous.count + 1 : 1;

		this.taps.set(type, { event, count });
		this.complete(type, count);

	}

	/**
	 * Resolves a completed gesture and any lower-count action waiting on it.
	 *
	 * @param channel - The gesture series.
	 * @param count - The number of consecutive gestures.
	 * @return Whether the gesture matched a binding.
	 */

	private complete(channel: GestureChannel, count: number): boolean {

		const pending = this.pending.get(channel);

		if(pending !== undefined) {

			clearTimeout(pending.timer);
			this.pending.delete(channel);

			if(count === 1) {

				// A new series means the browser or tap recognizer ended the old one.
				const revision = this.revision;
				this.emit(pending.action);

				if(revision !== this.revision) {

					return false;

				}

			}

		}

		const match = this.match(channel === "click" ? "click" : "tap", count);
		// An unbound intermediate count can still lead to a higher-count match.
		const deferred = match === undefined ?
			(count > 1 ? pending?.action : undefined) : (match.defer ? match.action : undefined);

		if(deferred !== undefined) {

			const timer = setTimeout(() => {

				this.pending.delete(channel);

				if(channel === "click") {

					// The exclusive wait can end before the browser's native click series.
					this.lastDetail = 0;

				}

				this.emit(deferred);

			}, this.settings.multiClickInterval);

			this.pending.set(channel, { action: deferred, timer });

		} else if(match !== undefined) {

			this.emit(match.action);

		}

		return match !== undefined;

	}

	/**
	 * Clears unfinished gestures and cancels pending exclusive actions.
	 */

	clear(): void {

		++this.revision;

		this.mousePressed = false;
		this.lastDetail = 0;
		this.starts.clear();
		this.taps.clear();

		for(const { timer } of this.pending.values()) {

			clearTimeout(timer);

		}

		this.pending.clear();

	}

}
