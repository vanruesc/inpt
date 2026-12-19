import type { InputSettings, PointerLockBehavior, PointerSettingsJSON } from "inpt";
import { BindingEditor } from "./BindingEditor.js";
import { pointerButtons } from "./Controls.js";
import type { LiveInputTest } from "./LiveInputTest.js";

/**
 * Stages device and binding changes and applies them to the live tester together.
 */

export class SettingsEditor {

	/**
	 * The applied settings kept by the live manager.
	 */

	private readonly settings: InputSettings;

	/**
	 * The collaborator that tests the applied settings.
	 */

	private readonly tester: LiveInputTest;

	/**
	 * The device fields, which retain edits until Apply or Discard.
	 */

	private readonly form: HTMLFormElement;

	/**
	 * The binding-list draft editor.
	 */

	private readonly bindings: BindingEditor;

	/**
	 * The applied or unapplied status shown beside the action buttons.
	 */

	private readonly status: HTMLElement;

	/**
	 * An error when the draft cannot be applied.
	 */

	private readonly error: HTMLElement;

	/**
	 * The button that applies the current draft.
	 */

	private readonly applyButton: HTMLButtonElement;

	/**
	 * The button that restores the applied values to the editor.
	 */

	private readonly discardButton: HTMLButtonElement;

	/**
	 * Connects the editor to the applied settings and the native forms.
	 *
	 * @param settings - The applied InputManager settings.
	 * @param tester - The live tester that owns controller assignment.
	 * @param root - The configuration panel.
	 */

	constructor(settings: InputSettings, tester: LiveInputTest, root: HTMLElement) {

		this.settings = settings;
		this.tester = tester;
		this.form = root.querySelector<HTMLFormElement>("#device-settings")!;
		this.status = root.querySelector<HTMLElement>("#configuration-status")!;
		this.error = root.querySelector<HTMLElement>("#configuration-error")!;
		this.applyButton = root.querySelector<HTMLButtonElement>("#apply-settings")!;
		this.discardButton = root.querySelector<HTMLButtonElement>("#discard-settings")!;
		const bindingSection = root.querySelector<HTMLElement>("#binding-settings")!;
		this.bindings = new BindingEditor(bindingSection, tester, () => this.markEdited());
		this.createLockFields();

		this.form.addEventListener("input", () => this.markEdited());
		this.form.addEventListener("invalid", () => {

			root.querySelector<HTMLDetailsElement>("#device-section")!.open = true;

		}, true);

		this.form.addEventListener("submit", event => {

			event.preventDefault();
			this.apply();

		});

		this.discardButton.addEventListener("click", () => this.load("Changes discarded"));

	}

	/**
	 * Creates lock behavior controls for each library pointer button.
	 */

	private createLockFields(): void {

		const group = this.form.querySelector<HTMLElement>("#pointer-lock-settings")!;

		for(const [button, name] of pointerButtons) {

			const label = document.createElement("label");
			label.textContent = name;
			const select = document.createElement("select");
			select.name = `lock-${button}`;
			select.add(new Option("No lock", "none"));
			select.add(new Option("Lock", "lock"));
			select.add(new Option("Lock, move while held", "lock-hold"));
			label.append(select);
			group.append(label);

		}

	}

	/**
	 * Finds a device setting input by its form name.
	 *
	 * @param name - The input's form name.
	 * @return The matching field.
	 */

	private field(name: string): HTMLInputElement {

		return this.form.elements.namedItem(name) as HTMLInputElement;

	}

	/**
	 * Populates draft fields from the applied settings.
	 *
	 * @param message - The status to display after loading the applied values.
	 */

	load(message = "Settings applied"): void {

		const data = this.settings.toJSON();
		const { pointer } = data;

		const numericFields = [
			"sensitivityX",
			"sensitivityY",
			"tapMaxDuration",
			"tapMaxDistance",
			"multiClickInterval"
		] as const;

		for(const key of numericFields) {

			this.field(key).value = String(pointer[key]);

		}

		for(const button of pointerButtons.keys()) {

			const field = this.form.elements.namedItem(`lock-${button}`) as HTMLSelectElement;
			field.value = this.settings.pointer.getLockBehavior(button);

		}

		this.field("pollingRateHz").value = String(data.gamepad.pollingRateHz);
		this.field("testNamespace").value = this.tester.namespace;
		this.bindings.load(data.bindings);
		this.status.textContent = message;
		this.error.textContent = "";
		this.applyButton.disabled = true;
		this.discardButton.disabled = true;

	}

	/**
	 * Marks a staged change and enables Apply and Discard.
	 */

	private markEdited(): void {

		this.status.textContent = "Unapplied changes";
		this.error.textContent = "";
		this.applyButton.disabled = false;
		this.discardButton.disabled = false;

	}

	/**
	 * Reads the pointer settings from the validated form.
	 *
	 * @return The library's pointer settings declaration.
	 */

	private readPointer(): PointerSettingsJSON {

		const lockBehavior = Array.from(pointerButtons.keys(), button => {

			const field = this.form.elements.namedItem(`lock-${button}`) as HTMLSelectElement;
			return [button, field.value as PointerLockBehavior] as const;

		}).filter(([, behavior]) => behavior !== "none");

		return {
			sensitivityX: this.field("sensitivityX").valueAsNumber,
			sensitivityY: this.field("sensitivityY").valueAsNumber,
			tapMaxDuration: this.field("tapMaxDuration").valueAsNumber,
			tapMaxDistance: this.field("tapMaxDistance").valueAsNumber,
			multiClickInterval: this.field("multiClickInterval").valueAsNumber,
			lockBehavior
		};

	}

	/**
	 * Applies the device values and all binding lists through the library's bulk settings API.
	 */

	private apply(): void {

		const namespaceField = this.field("testNamespace");
		const namespace = namespaceField.value.trim();

		if(namespace.length === 0 || namespace.includes(":")) {

			this.error.textContent = "Enter a test namespace without colons.";
			this.form.closest("details")!.open = true;
			namespaceField.focus();
			return;

		}

		try {

			this.settings.fromJSON({
				version: this.settings.toJSON().version,
				bindings: this.bindings.toJSON(),
				pointer: this.readPointer(),
				gamepad: { pollingRateHz: this.field("pollingRateHz").valueAsNumber }
			});

			this.tester.configure(namespace);
			this.load("Settings applied");

		} catch(error) {

			this.error.textContent = error instanceof Error ? error.message : String(error);

		}

	}

}
