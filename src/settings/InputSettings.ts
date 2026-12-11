import { EventTarget } from "synthetic-event";
import { Bindings } from "./bindings/Bindings.js";
import { InputSettingsJSON, inputSettingsVersion } from "./InputSettingsJSON.js";
import { PointerSettings } from "./PointerSettings.js";
import { SettingsEventMap } from "./SettingsEventMap.js";

/**
 * Bindings and pointer settings. Calling `copy()` or `fromJSON()` emits one `change` event
 * after both sections have been applied.
 *
 * @group Settings
 */

export class InputSettings extends EventTarget<SettingsEventMap> {

	/**
	 * Whether a bulk edit is applying both child settings.
	 */

	private updating: boolean;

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

		this.updating = false;
		this.bindings = new Bindings();
		this.pointer = new PointerSettings();
		this.bindings.addEventListener("change", () => this.onChange());
		this.pointer.addEventListener("change", () => this.onChange());

	}

	/**
	 * Forwards child changes outside bulk edits.
	 */

	private onChange(): void {

		if(!this.updating) {

			this.dispatchEvent({ type: "change" });

		}

	}

	/**
	 * Applies both child settings before emitting one settings-level change.
	 *
	 * @param pointer - The pointer settings to apply.
	 * @param bindings - The bindings to apply.
	 * @return This instance.
	 */

	private apply(pointer: PointerSettings, bindings: Bindings): this {

		const updating = this.updating;
		this.updating = true;

		try {

			this.pointer.copy(pointer);
			this.bindings.copy(bindings);

		} finally {

			this.updating = updating;

		}

		this.onChange();
		return this;

	}

	/**
	 * Copies the given input settings.
	 *
	 * @param settings - Input settings.
	 * @return This instance.
	 */

	copy(settings: InputSettings): this {

		return this.apply(settings.pointer, settings.bindings);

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
	 * Loads input settings in the current serialized format.
	 *
	 * @param json - The serialized settings.
	 * @return This instance.
	 * @throws {RangeError} If the settings version is unsupported.
	 * @throws {TypeError} If a binding kind or wheel rotation is invalid.
	 */

	fromJSON(json: string | InputSettingsJSON): this {

		const data = typeof json === "string" ? JSON.parse(json) as InputSettingsJSON : json;

		if(data?.version !== inputSettingsVersion) {

			throw new RangeError("Unsupported input settings version");

		}

		// Read both sections before notifying listeners of the change.
		const bindings = new Bindings().fromJSON(data.bindings);
		const pointer = new PointerSettings().fromJSON(data.pointer);
		return this.apply(pointer, bindings);

	}

	/**
	 * Returns the versioned representation of these settings.
	 *
	 * @return The serialized settings.
	 */

	toJSON(): InputSettingsJSON {

		return {
			version: inputSettingsVersion,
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
