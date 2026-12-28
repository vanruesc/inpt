import type { PointerGestureInputEvent } from "../../events/PointerGestureInputEvent.js";
import { PointerButton } from "../../inputs/enums/PointerButton.js";
import type { PointerSettings } from "../../settings/PointerSettings.js";
import { distance } from "./ClientPosition.js";
import { TapGroup } from "./TapGroup.js";
import { TapGroupType } from "./TapGroupType.js";
import { TapSeries } from "./TapSeries.js";

/**
 * Recognizes native mouse clicks and groups touch and pen contacts into taps.
 *
 * @internal
 */

export class PointerGestures {

	/**
	 * The settings used to qualify tap gestures.
	 */

	private readonly settings: PointerSettings;

	/**
	 * The active tap group, or `null` when no tap is in progress.
	 */

	private group: TapGroup | null;

	/**
	 * The latest tap series for each pointer type.
	 */

	private readonly taps: Map<TapGroupType, TapSeries>;

	/**
	 * Whether a mouse press has started a fresh click.
	 */

	private mousePressed: boolean;

	/**
	 * Constructs a pointer gesture recognizer.
	 *
	 * @param settings - The pointer settings.
	 */

	constructor(settings: PointerSettings) {

		this.group = null;
		this.taps = new Map();
		this.mousePressed = false;

		this.settings = settings;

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
	 * @return The native click observation, or `null` if it is ineligible.
	 */

	click(event: MouseEvent): PointerGestureInputEvent | null {

		const pointerType = (event as PointerEvent).pointerType;

		if(!this.mousePressed || (event.button as PointerButton) !== PointerButton.MAIN || event.detail < 1 ||
			(pointerType && pointerType !== "mouse")) {

			return null;

		}

		this.mousePressed = false;
		return { type: "pointergesture", channel: "click", count: event.detail, pointers: 1 };

	}

	/**
	 * Starts or extends a possible tap while eligible pointers are down.
	 *
	 * @param event - The pointer press.
	 * @param pointerCount - The number of eligible pointers, including this press.
	 * @return Zero to cancel all waiting taps, one to cancel single-contact taps, or `null` to keep them.
	 */

	pointerDown(event: PointerEvent, pointerCount: number): number | null {

		const type = event.pointerType;
		const main = (event.button as PointerButton) === PointerButton.MAIN;
		const group = this.group;

		if(pointerCount === 1) {

			if((type === "touch" || type === "pen") && event.isPrimary && main) {

				this.group = new TapGroup(type, event);

			}

			return null;

		}

		// Every contact must land before the first release so that they all overlap.
		if(type === "touch" && group?.type === "touch" && !group.releasing && main) {

			for(const type of ["touch", "pen"] as const) {

				if(this.taps.get(type)?.pointers === 1) {

					this.taps.delete(type);

				}

			}

			group.starts.set(event.pointerId, event);
			return 1;

		}

		this.cancelTaps();
		return 0;

	}

	/**
	 * Clears touch and pen tap candidates and series.
	 */

	cancelTaps(): void {

		this.group = null;
		this.taps.clear();

	}

	/**
	 * Discards tap candidates that moved too far, even if they later return to the start.
	 *
	 * @param event - The pointer movement.
	 */

	pointerMove(event: PointerEvent): void {

		const group = this.group;
		const start = group?.starts.get(event.pointerId);
		const { tapMaxDistance } = this.settings;

		if(group !== null && start !== undefined && distance(start, event) > tapMaxDistance) {

			this.discardTap(group.type);

		}

	}

	/**
	 * Records a release and completes the tap when all contacts have lifted.
	 *
	 * @param event - The pointer release.
	 * @return The completed tap, or `null` while the group is incomplete or invalid.
	 */

	pointerUp(event: PointerEvent): PointerGestureInputEvent | null {

		const group = this.group;
		const start = group?.starts.get(event.pointerId);

		if(group === null || start === undefined) {

			return null;

		}

		const pointer = this.settings;

		if((event.timeStamp - group.timeStamp > pointer.tapMaxDuration) ||
			(distance(start, event) > pointer.tapMaxDistance)) {

			this.discardTap(group.type);
			return null;

		}

		const tap = group.release(event);

		if(tap === undefined) {

			return null;

		}

		this.group = null;
		const previous = this.taps.get(group.type);

		if(previous !== undefined && previous.pointers === tap.pointers &&
			tap.timeStamp - previous.timeStamp <= pointer.multiClickInterval &&
			distance(previous, tap) <= pointer.tapMaxDistance) {

			tap.count = previous.count + 1;

		}

		this.taps.set(group.type, tap);
		return { type: "pointergesture", channel: group.type, count: tap.count, pointers: tap.pointers };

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
	 * Clears all click and tap recognition state.
	 */

	clear(): void {

		this.mousePressed = false;
		this.cancelTaps();

	}

}
