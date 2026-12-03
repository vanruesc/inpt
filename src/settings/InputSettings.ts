import { EventTarget } from "synthetic-event";
import { Bindings } from "./Bindings.js";
import { InputSettingsJSON } from "./InputSettingsJSON.js";
import { PointerSettings } from "./PointerSettings.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Input settings.
 *
 * @group Settings
 */

export class InputSettings extends EventTarget<SettingsEventMap> {

	/**
	 * The registry of held inputs and one-shot triggers.
	 */

	readonly bindings: Bindings;

	/**
	 * Pointer settings.
	 */

	readonly pointer: PointerSettings;

	/**
	 * Constructs new input settings.
	 */

	constructor() {

		super();

		this.bindings = new Bindings();
		this.pointer = new PointerSettings();
		this.bindings.addEventListener("change", () => this.dispatchEvent({ type: "change" }));
		this.pointer.addEventListener("change", () => this.dispatchEvent({ type: "change" }));

	}

	/**
	 * Copies the given input settings.
	 *
	 * @param settings - Input settings.
	 * @return This instance.
	 */

	copy(settings: InputSettings): this {

		this.pointer.copy(settings.pointer);
		this.bindings.copy(settings.bindings);
		return this;

	}

	/**
	 * Clones these input settings.
	 *
	 * @return The cloned input settings.
	 */

	clone(): InputSettings {

		return new InputSettings().copy(this);

	}

	/**
	 * Loads version 1 input settings.
	 *
	 * @param json - The serialized settings.
	 * @return This instance.
	 */

	fromJSON(json: string | InputSettingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as InputSettingsJSON : json;

		if(data?.version !== 1) {//import package version and only compare major versions

			throw new RangeError("Unsupported input settings version");

		}

		// Read both sections before notifying listeners of the change.
		const bindings = new Bindings().fromJSON(data.bindings);
		const pointer = new PointerSettings().fromJSON(data.pointer);
		this.pointer.copy(pointer);
		this.bindings.copy(bindings);

		return this;

	}

	/**
	 * Returns the versioned representation of these settings.
	 *
	 * @return The serialized settings.
	 */

	toJSON(): InputSettingsJSON {

		return {
			version: 1,// use package version
			bindings: this.bindings.toJSON(),
			pointer: this.pointer.toJSON()
		};

	}

	/**
	 * Exports these settings as a JSON blob.
	 *
	 * @return The settings blob.
	 */

	toBlob(): Blob {

		return new Blob([JSON.stringify(this)], { type: "application/json" });

	}

}
