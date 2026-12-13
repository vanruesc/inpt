/**
 * Serialized gamepad settings.
 *
 * @group Settings
 */

export interface GamepadSettingsJSON {

	/**
	 * The requested polling rate in Hz. Zero selects manual polling.
	 */

	readonly pollingRateHz: number;

}
