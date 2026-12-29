import type { InputSettings, InputSettingsJSON, PointerButton, PointerLockBehavior, PointerSettingsJSON } from "inpt";
import { BindingEditor } from "./BindingEditor.js";
import { pointerButtons } from "./Controls.js";
import type { LiveInputTest } from "./LiveInputTest.js";
import { parseSettingsJSON } from "./SettingsJSON.js";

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
	 * An error when settings cannot be applied or imported.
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
	 * The button that downloads applied settings when the draft is clear.
	 */

	private readonly exportButton: HTMLButtonElement;

	/**
	 * Whether device or binding changes are staged for Apply or Discard.
	 */

	private hasUnappliedChanges: boolean;

	/**
	 * The draft's serialized pointer lock entries, including explicitly configured "none" values.
	 */

	private draftLocks: Map<PointerButton, PointerLockBehavior>;

	/**
	 * The file being read, or null once the read has been superseded or completed.
	 */

	private pendingImport: File | null;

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
		this.exportButton = root.querySelector<HTMLButtonElement>("#export-settings")!;
		this.hasUnappliedChanges = false;
		this.draftLocks = new Map();
		this.pendingImport = null;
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
		const fileInput = root.querySelector<HTMLInputElement>("#settings-file")!;
		root.querySelector("#import-settings")!.addEventListener("click", () => fileInput.click());
		fileInput.addEventListener("change", () => void this.importFile(fileInput));
		this.exportButton.addEventListener("click", () => this.exportSettings());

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

		this.pendingImport = null;
		this.hasUnappliedChanges = false;
		this.loadDraft(this.settings.toJSON());
		this.field("testNamespace").value = this.tester.namespace;
		this.status.textContent = message;
		this.error.textContent = "";
		this.updateActions();

	}

	/**
	 * Replaces the serializable fields in the draft.
	 *
	 * @param data - Validated input settings.
	 */

	private loadDraft(data: InputSettingsJSON): void {

		const { pointer, gamepad } = data;
		this.draftLocks = new Map(pointer.lockBehavior);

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
			field.value = this.draftLocks.get(button) ?? "none";

		}

		this.field("pollingRateHz").value = String(gamepad.pollingRateHz);
		this.field("stickDeadZone").value = String(gamepad.stickDeadZone);
		this.field("triggerDeadZone").value = String(gamepad.triggerDeadZone);
		this.bindings.load(data.bindings);

	}

	/**
	 * Marks a staged change and updates the available actions.
	 */

	private markEdited(message = "Unapplied changes"): void {

		this.pendingImport = null;
		this.hasUnappliedChanges = true;
		this.status.textContent = message;
		this.error.textContent = "";
		this.updateActions();

	}

	/**
	 * Enables draft actions for staged changes and keeps export in sync with the export guard.
	 */

	private updateActions(): void {

		this.applyButton.disabled = !this.hasUnappliedChanges;
		this.discardButton.disabled = !this.hasUnappliedChanges;
		this.exportButton.disabled = !this.canExport;

	}

	/**
	 * Whether settings can be exported without pending edits or a file read in progress.
	 */

	private get canExport(): boolean {

		return !this.hasUnappliedChanges && this.pendingImport === null;

	}

	/**
	 * Stages a local settings file after validating it. Edits and newer selections supersede pending reads.
	 *
	 * @param input - The file picker that selected the settings file.
	 */

	private async importFile(input: HTMLInputElement): Promise<void> {

		const file = input.files?.[0];

		if(file === undefined) {

			return;

		}

		input.value = "";
		this.pendingImport = file;
		this.error.textContent = "";
		this.updateActions();

		try {

			const source = await file.text();

			if(this.pendingImport === file) {

				this.loadDraft(parseSettingsJSON(source));
				this.markEdited("Imported draft. Apply to test.");

			}

		} catch(error) {

			if(this.pendingImport === file) {

				this.pendingImport = null;
				this.updateActions();
				const message = error instanceof Error ? error.message : String(error);
				this.error.textContent = `Import failed. ${message}`;

			}

		}

	}

	/**
	 * Downloads the applied settings once pending changes have been resolved.
	 */

	private exportSettings(): void {

		if(!this.canExport) {

			return;

		}

		const url = URL.createObjectURL(this.settings.toBlob());
		const link = document.createElement("a");
		link.href = url;
		link.download = "inpt.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 0);

	}

	/**
	 * Reads the pointer settings from the validated form.
	 *
	 * @return The library's pointer settings declaration.
	 */

	private readPointer(): PointerSettingsJSON {

		const locks = new Map(this.draftLocks);

		for(const button of pointerButtons.keys()) {

			const field = this.form.elements.namedItem(`lock-${button}`) as HTMLSelectElement;
			const behavior = field.value as PointerLockBehavior;

			if(locks.has(button) || behavior !== "none") {

				locks.set(button, behavior);

			}

		}

		return {
			sensitivityX: this.field("sensitivityX").valueAsNumber,
			sensitivityY: this.field("sensitivityY").valueAsNumber,
			tapMaxDuration: this.field("tapMaxDuration").valueAsNumber,
			tapMaxDistance: this.field("tapMaxDistance").valueAsNumber,
			multiClickInterval: this.field("multiClickInterval").valueAsNumber,
			lockBehavior: Array.from(locks)
		};

	}

	/**
	 * Applies the device values and all binding lists through the library's bulk settings API.
	 */

	private apply(): void {

		this.pendingImport = null;
		this.updateActions();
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
				gamepad: {
					pollingRateHz: this.field("pollingRateHz").valueAsNumber,
					stickDeadZone: this.field("stickDeadZone").valueAsNumber,
					triggerDeadZone: this.field("triggerDeadZone").valueAsNumber
				}
			});

			this.tester.configure(namespace);
			this.load("Settings applied");

		} catch(error) {

			this.error.textContent = error instanceof Error ? error.message : String(error);

		}

	}

}
