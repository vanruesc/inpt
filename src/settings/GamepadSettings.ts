import { EventTarget } from "synthetic-event";
import { GamepadSettingsJSON } from "./GamepadSettingsJSON.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Validates a required normalized dead zone. A value of one would leave no usable range to rescale.
 *
 * @param value - The dead zone to validate.
 * @throws {RangeError} If the value is outside the range from zero (inclusive) to one (exclusive).
 */

function validateDeadZone(value: number): void {

	if(!Number.isFinite(value) || value < 0 || value >= 1) {

		throw new RangeError("The gamepad dead zone must be at least zero and less than one");

	}

}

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
	 * @see {@link stickDeadZone}
	 */

	private _stickDeadZone: number;

	/**
	 * @see {@link triggerDeadZone}
	 */

	private _triggerDeadZone: number;

	/**
	 * Constructs gamepad settings with the default polling rate and dead zones.
	 */

	constructor() {

		super();
		this._pollingRateHz = 60;
		this._stickDeadZone = 0.08;
		this._triggerDeadZone = 0;

	}

	/**
	 * The radial dead zone shared by both sticks. Zero disables it. Changes take effect on the next poll.
	 *
	 * @defaultValue 0.08
	 * @throws {RangeError} If the value is outside the range from zero (inclusive) to one (exclusive).
	 */

	get stickDeadZone(): number {

		return this._stickDeadZone;

	}

	set stickDeadZone(value: number) {

		validateDeadZone(value);

		if(value !== this._stickDeadZone) {

			this._stickDeadZone = value;
			this.dispatchEvent({ type: "change" });

		}

	}

	/**
	 * The linear dead zone shared by both triggers. Zero disables it. Changes take effect on the next poll.
	 *
	 * @defaultValue 0
	 * @throws {RangeError} If the value is outside the range from zero (inclusive) to one (exclusive).
	 */

	get triggerDeadZone(): number {

		return this._triggerDeadZone;

	}

	set triggerDeadZone(value: number) {

		validateDeadZone(value);

		if(value !== this._triggerDeadZone) {

			this._triggerDeadZone = value;
			this.dispatchEvent({ type: "change" });

		}

	}

	/**
	 * The requested polling rate in whole Hz. Set to zero to poll manually.
	 *
	 * @remarks
	 * Automatic polling uses a timer to schedule input processing independently of the rendering frame rate.
	 * Polling once per frame can miss short button presses when frames slow down.
	 * The Gamepad specification's usage guidance recommends polling with `requestAnimationFrame()` when
	 * coordinating input with animation.
	 *
	 * Chromium's gamepad provider and Firefox's DirectInput and XInput polling on Windows use a 4 ms interval
	 * (about 250 Hz). Treat 250 Hz as a practical upper target. Polling faster than the browser updates its
	 * gamepad state adds duplicate reads. The update rate can vary by browser, platform, and controller.
	 *
	 * @defaultValue 60
	 * @throws {RangeError} If the rate is negative or is not a safe integer.
	 * @see [Chromium source](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_provider.cc)
	 * @see [Firefox source](https://searchfox.org/firefox-main/source/dom/gamepad/windows/WindowsGamepad.cpp)
	 * @see [Gamepad specification usage examples](https://www.w3.org/TR/gamepad/#usage-examples)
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
		this.stickDeadZone = settings.stickDeadZone;
		this.triggerDeadZone = settings.triggerDeadZone;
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
	 * @throws {RangeError} If the polling rate or either required dead zone is invalid.
	 */

	fromJSON(json: string | GamepadSettingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as GamepadSettingsJSON : json;
		validateDeadZone(data.stickDeadZone);
		validateDeadZone(data.triggerDeadZone);
		this.pollingRateHz = data.pollingRateHz;
		this.stickDeadZone = data.stickDeadZone;
		this.triggerDeadZone = data.triggerDeadZone;
		return this;

	}

	/**
	 * Returns the serialized gamepad settings.
	 *
	 * @return The serialized settings.
	 */

	toJSON(): GamepadSettingsJSON {

		return {
			pollingRateHz: this.pollingRateHz,
			stickDeadZone: this.stickDeadZone,
			triggerDeadZone: this.triggerDeadZone
		};

	}

}
