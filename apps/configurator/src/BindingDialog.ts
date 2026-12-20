import { GamepadAnalogControl } from "inpt";
import type { Binding, Input, WheelRotation } from "inpt";
import { formatInputs, parseInputs } from "./Controls.js";
import type { InputSeparator } from "./Controls.js";
import { InputRecorder, RecordingMode } from "./InputRecorder.js";
import type { RecordingTarget } from "./InputRecorder.js";

/**
 * Labels for the binding kinds supported by InputManager.
 */

export const kindLabels: Record<Binding["kind"], string> = {
	press: "Press",
	release: "Release",
	hold: "Hold",
	orderedHold: "Ordered hold",
	sequence: "Sequence",
	analog: "Analog",
	wheel: "Wheel",
	click: "Click",
	tap: "Tap",
	pinch: "Pinch",
	rotate: "Rotate"
};

/**
 * Labels for the standard analog controls in the binding picker.
 */

const analogControlLabels: Record<GamepadAnalogControl, string> = {
	[GamepadAnalogControl.LEFT_STICK]: "Left stick",
	[GamepadAnalogControl.RIGHT_STICK]: "Right stick",
	[GamepadAnalogControl.LEFT_TRIGGER]: "Left trigger",
	[GamepadAnalogControl.RIGHT_TRIGGER]: "Right trigger"
};

/**
 * Edits a binding in a native modal and stages it only on Save.
 */

export class BindingDialog {

	/**
	 * The binding dialog element.
	 */

	private readonly dialog: HTMLDialogElement;

	/**
	 * The common and kind-specific fields.
	 */

	private readonly form: HTMLFormElement;

	/**
	 * The binding kind selector.
	 */

	private readonly kind: HTMLSelectElement;

	/**
	 * The standard gamepad control selector for analog bindings.
	 */

	private readonly analogControl: HTMLSelectElement;

	/**
	 * Supplies the test namespace for new analog bindings.
	 */

	private readonly tester: RecordingTarget;

	/**
	 * Inline validation errors.
	 */

	private readonly error: HTMLElement;

	/**
	 * Records input directly into the binding fields.
	 */

	private readonly recorder: InputRecorder;

	/**
	 * Receives the complete binding after validation.
	 */

	private saveBinding: ((binding: Binding) => void) | null;

	/**
	 * Initializes the binding form for repeated edits.
	 *
	 * @param dialog - The binding dialog markup.
	 * @param tester - The collaborator for recording and testing gamepad controls.
	 */

	constructor(dialog: HTMLDialogElement, tester: RecordingTarget) {

		this.dialog = dialog;
		this.form = dialog.querySelector("form")!;
		this.kind = dialog.querySelector<HTMLSelectElement>("#binding-kind")!;
		this.analogControl = dialog.querySelector<HTMLSelectElement>("#analog-control")!;
		this.error = dialog.querySelector<HTMLElement>("#binding-error")!;
		this.tester = tester;

		this.recorder = new InputRecorder(tester, dialog.querySelector<HTMLElement>("#recording")!);
		this.saveBinding = null;

		for(const [kind, label] of Object.entries(kindLabels)) {

			this.kind.add(new Option(label, kind));

		}

		for(const [control, label] of Object.entries(analogControlLabels)) {

			this.analogControl.add(new Option(label, control));

		}

		this.kind.addEventListener("change", () => this.updateKind());
		this.form.addEventListener("submit", event => {

			event.preventDefault();
			this.save();

		});

		dialog.querySelector("#cancel-binding")!.addEventListener("click", () => this.close());
		dialog.querySelector("#record-shortcut")!.addEventListener("click", () => {

			const mode = this.kind.value === "release" ? RecordingMode.RELEASE : RecordingMode.CHORD;
			this.recorder.start(this.field("shortcut"), mode);

		});

		dialog.querySelector("#record-order")!.addEventListener("click", () => {

			const mode = this.kind.value === "sequence" ? RecordingMode.SEQUENCE : RecordingMode.ORDERED_HOLD;
			this.recorder.start(this.field("orderedInputs"), mode);

		});

		dialog.querySelector("#record-requirements")!.addEventListener("click", () => {

			this.recorder.start(this.field("heldInputs"), RecordingMode.CHORD);

		});

		dialog.addEventListener("cancel", () => this.recorder.stop());
		dialog.addEventListener("close", () => {

			if(!dialog.open) {

				this.recorder.stop();
				this.saveBinding = null;

			}

		});

	}

	/**
	 * Opens the dialog for a new or existing binding.
	 *
	 * @param binding - The current binding, or null to add one.
	 * @param onSave - Receives the complete binding after validation.
	 */

	open(binding: Binding | null, onSave: (binding: Binding) => void): void {

		this.form.reset();
		this.error.textContent = "";

		this.dialog.querySelector("#binding-dialog-title")!.textContent = (binding === null) ?
			"Add binding" : "Edit binding";

		this.saveBinding = onSave;
		this.kind.value = binding?.kind ?? "press";
		this.field("action").value = binding?.action ?? "";
		this.field("priority").value = String(binding?.priority ?? 0);

		const requires = binding !== null && "requires" in binding ? binding.requires ?? [] : [];
		const shortcut = binding !== null && binding.kind !== "analog" && "input" in binding ?
			[...requires, binding.input] : [];

		this.field("shortcut").value = formatInputs(shortcut, "+");
		this.field("heldInputs").value = formatInputs(requires, "+");

		const [namespace, control] = binding?.kind === "analog" ? binding.input.split(":") :
			[this.tester.namespace, GamepadAnalogControl.LEFT_STICK];

		this.field("analogNamespace").value = namespace;
		this.analogControl.value = control;

		const ordered = binding !== null && "inputs" in binding ? binding.inputs : [];
		this.field("orderedInputs").value = formatInputs(ordered, ">");

		this.field("count").value = String(binding !== null && "count" in binding ? binding.count ?? 1 : 1);
		this.field("pointers").value = String(binding?.kind === "tap" ? binding.pointers ?? 1 : 1);
		this.field("exclusive").checked = binding !== null && "exclusive" in binding && binding.exclusive === true;
		this.field("maxGap").value = String(binding?.kind === "sequence" ? binding.maxGap ?? 1000 : 1000);

		const wheel = this.form.querySelector<HTMLSelectElement>("#wheel-direction")!;
		wheel.value = binding?.kind === "wheel" ? binding.rotation : "down";

		const isGesture = binding?.kind === "pinch" || binding?.kind === "rotate";
		const minimum = binding?.kind === "rotate" ? 3 : 2;
		this.field("minPointers").value = String(isGesture ? binding.minPointers ?? minimum : minimum);
		this.field("maxPointers").value = isGesture && binding.maxPointers !== undefined ?
			String(binding.maxPointers) : "";

		this.updateKind();
		this.dialog.showModal();
		this.field("action").focus();

	}

	/**
	 * Finds a named text, number or checkbox input in the binding form.
	 *
	 * @param name - The input's form name.
	 * @return The matching input.
	 */

	private field(name: string): HTMLInputElement {

		return this.form.elements.namedItem(name) as HTMLInputElement;

	}

	/**
	 * Shows and enables the fields for the selected kind.
	 */

	private updateKind(): void {

		this.recorder.stop();
		const kind = this.kind.value;

		for(const group of this.form.querySelectorAll<HTMLFieldSetElement>("[data-kinds]")) {

			group.hidden = !group.dataset.kinds!.split(" ").includes(kind);
			group.disabled = group.hidden;

		}

		const minimum = this.field("minPointers");
		minimum.min = kind === "rotate" ? "3" : "2";

		if(minimum.valueAsNumber < Number(minimum.min)) {

			minimum.value = minimum.min;

		}

	}

	/**
	 * Parses a text field and focuses it if its inputs are invalid.
	 *
	 * @param name - The form name to read.
	 * @param separator - The expected delimiter.
	 * @param example - An example to show on validation failure.
	 * @return The controls in field order.
	 */

	private readInputs(name: string, separator: InputSeparator, example: string): Input[] {

		const field = this.field(name);
		const inputs = parseInputs(field.value, separator);

		if(inputs === null) {

			field.focus();
			throw new Error(`Use controls such as ${example}.`);

		}

		return inputs;

	}

	/**
	 * Constructs a binding with only the fields applicable to its kind.
	 *
	 * @return The validated declaration to stage in the draft.
	 */

	private readBinding(): Binding {

		const action = this.field("action").value;

		if(action.trim().length === 0) {

			this.field("action").focus();
			throw new Error("Enter an action name.");

		}

		const common = { action, priority: this.field("priority").valueAsNumber };
		const kind = this.kind.value as Binding["kind"];

		if(kind === "press" || kind === "hold" || kind === "release") {

			const requires = this.readInputs("shortcut", "+", "Ctrl + KeyK");
			const input = requires.pop();

			if(input === undefined) {

				this.field("shortcut").focus();
				throw new Error("Enter a shortcut.");

			}

			if(kind === "release") {

				if(typeof input === "number") {

					this.field("shortcut").focus();
					throw new Error("The last control in a release shortcut must be a key or gamepad button.");

				}

				return { ...common, kind, input, requires };

			}

			return { ...common, kind, input, requires };

		}

		if(kind === "orderedHold" || kind === "sequence") {

			const [first, second, ...rest] = this.readInputs("orderedInputs", ">", "KeyG > KeyH");

			if(first === undefined || second === undefined) {

				this.field("orderedInputs").focus();
				throw new Error("Enter at least two inputs in order.");

			}

			const inputs: [Input, Input, ...Input[]] = [first, second, ...rest];

			return kind === "sequence" ?
				{ ...common, kind, inputs, maxGap: this.field("maxGap").valueAsNumber } :
				{ ...common, kind, inputs };

		}

		const requires = this.readInputs("heldInputs", "+", "Ctrl + Middle button");

		switch(kind) {

			case "analog": {

				const namespace = this.field("analogNamespace").value;
				const control = this.analogControl.value as GamepadAnalogControl;
				return { ...common, kind, input: `${namespace}:${control}`, requires };

			}

			case "wheel": {

				const rotation = this.form.querySelector<HTMLSelectElement>("#wheel-direction")!.value as WheelRotation;
				return { ...common, kind, rotation, requires };

			}

			case "click":
			case "tap": {

				const count = this.field("count").valueAsNumber;
				const exclusive = this.field("exclusive").checked;
				const repeat = { ...common, count, exclusive, requires };

				return kind === "tap" ?
					{ ...repeat, kind, pointers: this.field("pointers").valueAsNumber } :
					{ ...repeat, kind };

			}

			case "pinch":
			case "rotate": {

				const minPointers = this.field("minPointers").valueAsNumber;
				const maximum = this.field("maxPointers");
				const maxPointers = maximum.value === "" ? null : maximum.valueAsNumber;

				if(maxPointers !== null && maxPointers < minPointers) {

					maximum.focus();

					throw new Error("Maximum contacts must be at least the minimum.");

				}

				return { ...common, kind, minPointers, requires, ...(maxPointers === null ? {} : { maxPointers }) };

			}

		}

		throw new Error("Choose a binding kind.");

	}

	/**
	 * Saves valid changes to the draft and keeps the dialog open when validation fails.
	 */

	private save(): void {

		this.recorder.accept();

		try {

			this.saveBinding?.(this.readBinding());
			this.close();

		} catch(error) {

			this.error.textContent = error instanceof Error ? error.message : String(error);

		}

	}

	/**
	 * Stops recording and closes the binding form.
	 */

	private close(): void {

		this.recorder.stop();
		this.dialog.close();

	}

}
