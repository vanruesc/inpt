import { EventTarget } from "synthetic-event";
import { PointerButton } from "../core/enums/PointerButton.js";
import { PointerLockBehavior } from "../settings/PointerLockBehavior.js";
import { PointerSettingsJSON } from "./PointerSettingsJSON.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Pointer settings.
 *
 * @group Settings
 */

export class PointerSettings extends EventTarget<SettingsEventMap> {

	/**
	 * @see {@link sensitivityX}
	 */

	private _sensitivityX: number;

	/**
	 * @see {@link sensitivityY}
	 */

	private _sensitivityY: number;

	/**
	 * The lock behavior of each configured button.
	 */

	private lockBehavior: Map<PointerButton, PointerLockBehavior>;

	/**
	 * The maximum time from the first press to the final release of a tap, in milliseconds.
	 *
	 * @defaultValue 250
	 */

	tapMaxDuration: number;

	/**
	 * The maximum distance from each tap contact's start and between consecutive release centroids, in CSS pixels.
	 *
	 * @defaultValue 10
	 */

	tapMaxDistance: number;

	/**
	 * The maximum gap between consecutive taps and the wait for exclusive clicks and taps, in milliseconds.
	 *
	 * @defaultValue 400
	 */

	multiClickInterval: number;

	/**
	 * Constructs pointer settings with the default values.
	 */

	constructor() {

		super();
		this._sensitivityX = 1.0;
		this._sensitivityY = 1.0;
		this.lockBehavior = new Map();
		this.tapMaxDuration = 250;
		this.tapMaxDistance = 10;
		this.multiClickInterval = 400;

	}

	/**
	 * The horizontal sensitivity.
	 *
	 * This sensitivity acts as a baseline scale for pointer movement deltas.
	 *
	 * @defaultValue 1.0
	 */

	get sensitivityX(): number {

		return this._sensitivityX;

	}

	set sensitivityX(value: number) {

		this._sensitivityX = value;
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * The vertical sensitivity.
	 *
	 * This sensitivity acts as a baseline scale for pointer movement deltas.
	 *
	 * @defaultValue 1.0
	 */

	get sensitivityY(): number {

		return this._sensitivityY;

	}

	set sensitivityY(value: number) {

		this._sensitivityY = value;
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Sets the horizontal and vertical movement sensitivity.
	 *
	 * This sensitivity acts as a baseline scale for pointer movement deltas.
	 *
	 * @defaultValue 1.0
	 */

	set sensitivity(value: number) {

		this._sensitivityX = value;
		this._sensitivityY = value;
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Returns the pointer lock behavior for a specific mouse button. Unconfigured buttons use `"none"`.
	 *
	 * @param button - A pointer button.
	 * @return The behavior.
	 */

	getLockBehavior(button: PointerButton): PointerLockBehavior {

		return this.lockBehavior.get(button) ?? "none";

	}

	/**
	 * Sets the {@link PointerLockBehavior} for a specific mouse button.
	 *
	 * @param button - The button.
	 * @param behavior - The behavior.
	 */

	setLockBehavior(button: PointerButton, behavior: PointerLockBehavior): void {

		this.lockBehavior.set(button, behavior);
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Copies the given pointer settings.
	 *
	 * @param settings - Pointer settings.
	 * @return This instance.
	 */

	copy(settings: PointerSettings): this {

		return this.fromJSON(settings.toJSON());

	}

	/**
	 * Clones this pointer settings instance.
	 *
	 * @return The cloned pointer settings.
	 */

	clone(): PointerSettings {

		return new PointerSettings().copy(this);

	}

	/**
	 * Loads pointer settings from serialized data.
	 *
	 * @param json - The serialized settings.
	 * @return This instance.
	 */

	fromJSON(json: string | PointerSettingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as PointerSettingsJSON : json;

		this.lockBehavior = new Map(data.lockBehavior);
		this._sensitivityX = data.sensitivityX;
		this._sensitivityY = data.sensitivityY;
		this.tapMaxDuration = data.tapMaxDuration;
		this.tapMaxDistance = data.tapMaxDistance;
		this.multiClickInterval = data.multiClickInterval;

		this.dispatchEvent({ type: "change" });
		return this;

	}

	/**
	 * Returns a copy of the serialized pointer settings.
	 *
	 * @return The serialized settings.
	 */

	toJSON(): PointerSettingsJSON {

		return {
			sensitivityX: this.sensitivityX,
			sensitivityY: this.sensitivityY,
			lockBehavior: Array.from(this.lockBehavior),
			tapMaxDuration: this.tapMaxDuration,
			tapMaxDistance: this.tapMaxDistance,
			multiClickInterval: this.multiClickInterval
		};

	}

}
