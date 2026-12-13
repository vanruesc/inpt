import { EventTarget } from "synthetic-event";
import { GamepadSettingsJSON } from "./GamepadSettingsJSON.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Settings shared by the gamepads on an input manager.
 *
 * @group Settings
 */

export class GamepadSettings extends EventTarget<SettingsEventMap> {

	/**
	 * @see {@link pollingRateHz}
	 */

	private _pollingRateHz: number;

	/**
	 * Constructs gamepad settings with the default rate.
	 */

	constructor() {

		super();
		this._pollingRateHz = 60;

	}

	/**
	 * The requested polling rate in whole Hz. Set to zero to poll manually.
	 *
	 * @defaultValue 60
	 * @throws {RangeError} If the rate is negative or is not a safe integer.
	 */

	get pollingRateHz(): number {

		return this._pollingRateHz;

	}

	set pollingRateHz(value: number) {

		if(!Number.isSafeInteger(value) || value < 0) {

			throw new RangeError("The gamepad polling rate must be a nonnegative safe integer");

		}

		if(value !== this._pollingRateHz) {

			this._pollingRateHz = value;
			this.dispatchEvent({ type: "change" });

		}

	}

	/**
	 * Copies the given gamepad settings.
	 *
	 * @param settings - The settings to copy.
	 * @return This instance.
	 */

	copy(settings: GamepadSettings): this {

		this.pollingRateHz = settings.pollingRateHz;
		return this;

	}

	/**
	 * Clones the gamepad settings.
	 *
	 * @return The cloned settings.
	 */

	clone(): GamepadSettings {

		return new GamepadSettings().copy(this);

	}

	/**
	 * Loads gamepad settings from serialized data.
	 *
	 * @param json - The serialized settings.
	 * @return This instance.
	 * @throws {RangeError} If the polling rate is invalid.
	 */

	fromJSON(json: string | GamepadSettingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as GamepadSettingsJSON : json;
		this.pollingRateHz = data.pollingRateHz;
		return this;

	}

	/**
	 * Returns the serialized gamepad settings.
	 *
	 * @return The serialized settings.
	 */

	toJSON(): GamepadSettingsJSON {

		return { pollingRateHz: this.pollingRateHz };

	}

}
