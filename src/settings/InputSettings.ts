import { EventTarget } from "synthetic-event";
import { KeyCode } from "../core/KeyCode.js";
import { PointerButton } from "../core/PointerButton.js";
import { WheelRotation } from "../core/WheelRotation.js";
import { Bindings } from "./Bindings.js";
import { PointerSettings } from "./PointerSettings.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Input settings.
 *
 * @group Settings
 */

export class InputSettings extends EventTarget<SettingsEventMap> {

	/**
	 * Key bindings.
	 */

	readonly keyBindings: Bindings<KeyCode>;

	/**
	 * Pointer bindings.
	 */

	readonly pointerBindings: Bindings<PointerButton | WheelRotation>;

	/**
	 * Pointer settings.
	 */

	readonly pointer: PointerSettings;

	/**
	 * Constructs new pointer settings.
	 */

	constructor() {

		super();

		this.keyBindings = new Bindings<KeyCode>();
		this.pointerBindings = new Bindings<PointerButton | WheelRotation>();

		this.pointer = new PointerSettings();
		this.pointer.addEventListener("change", e => this.dispatchEvent(e));

	}

	/**
	 * Copies the given pointer settings.
	 *
	 * @param settings - Pointer settings.
	 * @return This instance.
	 */

	copy(settings: InputSettings): this {

		this.keyBindings.copy(settings.keyBindings);
		this.pointerBindings.copy(settings.pointerBindings);
		this.pointer.copy(settings.pointer);

		return this;

	}

	/**
	 * Clones this pointer settings instance.
	 *
	 * @return The cloned pointer settings.
	 */

	clone(): InputSettings {

		const clone = new InputSettings();
		return clone.copy(this);

	}

	/**
	 * Copies the given JSON data.
	 *
	 * @param json - The JSON data.
	 * @return This instance.
	 */

	fromJSON(json: string | InputSettings): InputSettings {

		if(typeof json === "string") {

			json = JSON.parse(json) as InputSettings;

		}

		this.keyBindings.fromJSON(json.keyBindings);
		this.pointerBindings.fromJSON(json.pointerBindings);
		this.pointer.fromJSON(json.pointer);

		return this;

	}

	toJSON(): Record<string, unknown> {

		return {
			keyBindings: this.keyBindings,
			pointerBindings: this.pointerBindings,
			pointer: this.pointer
		};

	}

	/**
	 * Exports these settings as a data blob.
	 *
	 * @return The settings blob.
	 */

	toBlob(): Blob {

		return new Blob([JSON.stringify(this)], {
			type: "text/json"
		});

	}

}
