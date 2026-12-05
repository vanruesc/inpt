import { TapGroupType } from "../enums/TapGroupType.js";
import { TapSeries } from "./TapSeries.js";

/**
 * A candidate tap from its initial press through the last contact release.
 *
 * @internal
 */

export class TapGroup {

	/**
	 * The group's native pointer type.
	 */

	readonly type: TapGroupType;

	/**
	 * The time of the first press.
	 */

	readonly timeStamp: number;

	/**
	 * Initial positions of contacts that are still down.
	 */

	readonly starts: Map<number, PointerEvent>;

	/**
	 * Number of contacts that have lifted.
	 */

	private released: number;

	/**
	 * Sum of the horizontal release positions.
	 */

	private releaseX: number;

	/**
	 * Sum of the vertical release positions.
	 */

	private releaseY: number;

	/**
	 * Starts a group with its first contact.
	 *
	 * @param type - The native pointer type of the first contact.
	 * @param event - The first press.
	 */

	constructor(type: TapGroupType, event: PointerEvent) {

		this.type = type;
		this.timeStamp = event.timeStamp;
		this.starts = new Map([[event.pointerId, event]]);
		this.released = 0;
		this.releaseX = 0;
		this.releaseY = 0;

	}

	/**
	 * Whether a contact has already lifted.
	 */

	get releasing(): boolean {

		return this.released > 0;

	}

	/**
	 * Records the release position of a tracked contact.
	 *
	 * @param event - The validated release event for the contact.
	 * @return The completed tap, if this was the last contact.
	 */

	release(event: PointerEvent): TapSeries | undefined {

		this.starts.delete(event.pointerId);
		++this.released;
		this.releaseX += event.clientX;
		this.releaseY += event.clientY;

		if(this.starts.size > 0) {

			return undefined;

		}

		return new TapSeries(this.releaseX / this.released, this.releaseY / this.released, event.timeStamp, this.released);

	}

}
