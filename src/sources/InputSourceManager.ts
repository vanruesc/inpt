import type { GamepadSettings } from "../settings/GamepadSettings.js";
import type { PointerSettings } from "../settings/PointerSettings.js";

/**
 * The manager API available to an attached input source.
 *
 * @group Input Sources
 */

export interface InputSourceManager {

	/**
	 * The primary DOM input target, or `null` when no target is configured.
	 */

	readonly domElement: HTMLElement | null;

	/**
	 * Whether the manager is enabled.
	 */

	readonly enabled: boolean;

	/**
	 * The device settings used by input sources.
	 */

	readonly settings: { readonly gamepad: GamepadSettings; readonly pointer: PointerSettings };

}
