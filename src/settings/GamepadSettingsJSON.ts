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

	/**
	 * The radial dead zone shared by both sticks, at least zero and less than one.
	 */

	readonly stickDeadZone: number;

	/**
	 * The linear dead zone shared by both triggers, at least zero and less than one.
	 */

	readonly triggerDeadZone: number;

}
