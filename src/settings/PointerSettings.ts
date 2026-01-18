import { EventTarget } from "synthetic-event";
import { PointerButton } from "../core/PointerButton.js";
import { PointerLockBehavior } from "../core/PointerLockBehavior.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Pointer settings.
 *
 * @group Settings
 */

export class PointerSettings extends EventTarget<SettingsEventMap> {

	// #region Backing Data

	/**
	 * @see {@link sensitivityX}
	 */

	private _sensitivityX: number;

	/**
	 * @see {@link sensitivityY}
	 */

	private _sensitivityY: number;

	/**
	 * @see {@link lockBehavior}
	 */

	private _lockBehavior: Map<PointerButton, PointerLockBehavior>;

	// #endregion

	/**
	 * Constructs new pointer settings.
	 */

	constructor() {

		super();

		this._sensitivityX = 1e-3;
		this._sensitivityY = 1e-3;
		this._lockBehavior = new Map();

	}

	/**
	 * The horizontal sensitivity.
	 *
	 * This sensitivity acts as a baseline scale for pointer movement deltas.
	 *
	 * @defaultValue 1e-3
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
	 * @defaultValue 1e-3
	 */

	get sensitivityY(): number {

		return this._sensitivityY;

	}

	set sensitivityY(value: number) {

		this._sensitivityY = value;
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Sets the horizontal and vertical rotation sensitivity.
	 *
	 * This sensitivity acts as a baseline scale for pointer movement deltas.
	 *
	 * @defaultValue 1e-3
	 */

	set sensitivity(value: number) {

		this._sensitivityX = value;
		this._sensitivityY = value;
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Defines the pointer lock behavior.
	 *
	 * The behavior defaults to `none` if not set.
	 *
	 * @see {@link setLockBehavior} for changing the pointer behavior.
	 * @internal
	 */

	private get lockBehavior(): ReadonlyMap<PointerButton, PointerLockBehavior> {

		return this._lockBehavior;

	}

	private set lockBehavior(value: Map<PointerButton, PointerLockBehavior>) {

		this._lockBehavior = value;

	}

	/**
	 * Returns the pointer behavior for a specific button.
	 *
	 * @param button - A pointer button.
	 * @return The behavior.
	 */

	getLockBehavior(button: PointerButton): PointerLockBehavior {

		return this._lockBehavior.get(button) ?? "none";

	}

	/**
	 * Sets the pointer behavior for a specific button.
	 *
	 * @param button - The button.
	 * @param behavior - The behavior.
	 */

	setLockBehavior(button: PointerButton, behavior: PointerLockBehavior): void {

		this._lockBehavior.set(button, behavior);
		this.dispatchEvent({ type: "change" });

	}

	/**
	 * Copies the given pointer settings.
	 *
	 * @param settings - Pointer settings.
	 * @return This instance.
	 */

	copy(settings: PointerSettings): PointerSettings {

		this.lockBehavior = new Map(settings.lockBehavior);
		this.sensitivity = settings.sensitivity;

		return this;

	}

	/**
	 * Clones this pointer settings instance.
	 *
	 * @return The cloned pointer settings.
	 */

	clone(): PointerSettings {

		const clone = new PointerSettings();
		return clone.copy(this);

	}

	/**
	 * Copies the given JSON data.
	 *
	 * @param json - The JSON data.
	 * @return This instance.
	 */

	fromJSON(json: string | PointerSettings): PointerSettings {

		if(typeof json === "string") {

			json = JSON.parse(json) as PointerSettings;

		}

		this.lockBehavior = new Map(json.lockBehavior);
		this.sensitivity = json.sensitivity;

		return this;

	}

	toJSON(): Record<string, unknown> {

		return {
			behaviour: Array.from(this.lockBehavior.entries()),
			sensitivity: this.sensitivity
		};

	}

}
