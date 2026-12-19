import type { Input } from "inpt";
import type { InputSeparator } from "./Controls.js";

import {
	formatInputs,
	gamepadButtons,
	parseInput,
	parseInputs,
	pointerButtons,
	standardGamepads
} from "./Controls.js";

/**
 * A physical controller button to wait for before starting the live test.
 */

export interface RecordedGamepadButton {

	/**
	 * The browser's controller index.
	 */

	readonly index: number;

	/**
	 * The button's index in the standard mapping.
	 */

	readonly button: number;

}

/**
 * The tester hook needed when recording a gamepad button.
 */

export interface RecordingTarget {

	/**
	 * The gamepad namespace used by the live test.
	 */

	readonly namespace: string;

	/**
	 * Pauses testing until the recorded button has been released.
	 */

	waitForRelease(button: RecordedGamepadButton): void;

}

/**
 * How physical inputs are grouped during recording.
 */

export enum RecordingMode {
	CHORD,
	RELEASE,
	ORDERED_HOLD,
	SEQUENCE
}

/**
 * State for the currently armed binding field.
 */

interface Recording {

	/**
	 * The active inline field and its controls.
	 */

	readonly field: HTMLInputElement;

	/**
	 * The parent fieldset containing the inline recording controls.
	 */

	readonly group: HTMLFieldSetElement;

	/**
	 * The value to restore on cancel.
	 */

	readonly previous: string;

	/**
	 * The capture rules for the binding kind.
	 */

	readonly mode: RecordingMode;

	/**
	 * The delimiter used in the field.
	 */

	readonly separator: InputSeparator;

	/**
	 * Namespace for recorded gamepad buttons.
	 */

	readonly namespace: string;

	/**
	 * The captured controls in press order.
	 */

	readonly inputs: Input[];

	/**
	 * The captured presses that are still down.
	 */

	readonly held: Set<Input>;

	/**
	 * Cancels native listeners belonging to this recording.
	 */

	readonly listeners: AbortController;

	/**
	 * True after the first held control is released in a chord.
	 */

	releasing: boolean;

	/**
	 * Controller slot and identity from the previous sample.
	 */

	pad: Gamepad | null;

	/**
	 * Previous state by standard button index.
	 */

	pressed: boolean[];

	/**
	 * The scheduled sampling frame.
	 */

	frame: number;

}

/**
 * Records a shortcut or its ordered steps directly into a binding field.
 */

export class InputRecorder {

	/**
	 * The tester that supplies the namespace and handles rearming.
	 */

	private readonly tester: RecordingTarget;

	/**
	 * Inline feedback and actions for the active field.
	 */

	private readonly region: HTMLElement;

	/**
	 * Instructions or feedback for the ongoing recording.
	 */

	private readonly status: HTMLElement;

	/**
	 * The button to accept the current capture.
	 */

	private readonly done: HTMLButtonElement;

	/**
	 * The current recording, if armed.
	 */

	private recording: Recording | null;

	/**
	 * Connects the inline recording controls to the live tester.
	 *
	 * @param tester - The collaborator managing live testing.
	 * @param region - The movable controls inside the binding dialog.
	 */

	constructor(tester: RecordingTarget, region: HTMLElement) {

		this.tester = tester;
		this.region = region;
		this.status = region.querySelector<HTMLElement>("#recording-status")!;
		this.done = region.querySelector<HTMLButtonElement>("#finish-recording")!;
		this.recording = null;
		this.done.addEventListener("click", () => this.end(true, true));
		region.querySelector("#cancel-recording")!.addEventListener("click", () => this.end(false, true));

	}

	/**
	 * Arms a binding field and samples the controller so already-held buttons are ignored.
	 *
	 * @param field - The field that displays and receives the capture.
	 * @param mode - The input grouping for the binding kind.
	 */

	start(field: HTMLInputElement, mode: RecordingMode): void {

		this.stop();

		const group = field.closest("fieldset")!;
		const ordered = mode === RecordingMode.ORDERED_HOLD || mode === RecordingMode.SEQUENCE;
		const separator = ordered ? ">" : "+";
		const inputs = parseInputs(field.value, separator);
		const current = inputs?.find(input => typeof input === "string" && input.includes(":"));
		const namespace = typeof current === "string" ? current.split(":")[0] : this.tester.namespace;
		const pad = standardGamepads()[0] ?? null;
		const listeners = new AbortController();
		const options = { signal: listeners.signal };

		this.recording = {
			field,
			group,
			mode,
			separator,
			namespace,
			pad,
			listeners,
			previous: field.value,
			inputs: [],
			held: new Set(),
			releasing: false,
			pressed: pad?.buttons.map(button => button.pressed) ?? [],
			frame: requestAnimationFrame(() => this.sample())
		};

		field.value = "";
		field.readOnly = true;
		group.dataset.recording = "true";
		this.region.hidden = false;
		group.append(this.region);
		this.render(this.recording);

		group.addEventListener("keydown", this, options);
		group.addEventListener("focusout", this, options);
		field.addEventListener("mousedown", this, options);
		field.addEventListener("pointerdown", this, options);
		field.addEventListener("contextmenu", this, options);
		window.addEventListener("keyup", this, options);
		window.addEventListener("mouseup", this, options);
		window.addEventListener("pointerup", this, options);
		window.addEventListener("pointercancel", this, options);
		window.addEventListener("blur", this, options);

		field.focus();

	}

	/**
	 * Cancels any outstanding recording when the binding editor changes or closes.
	 */

	stop(): void {

		this.end(false, false);

	}

	/**
	 * Keeps the text captured so far so the binding form can validate it.
	 */

	accept(): void {

		this.end(true, false);

	}

	/**
	 * Routes the native events involved in an armed recording.
	 *
	 * @param event - The keyboard, pointer, or focus event to process.
	 */

	handleEvent(event: Event): void {

		const recording = this.recording;

		if(recording === null) {

			return;

		}

		switch(event.type) {

			case "keydown": {

				this.onKeyDown(recording, event as KeyboardEvent);
				break;

			}

			case "keyup": {

				this.release(recording, parseInput((event as KeyboardEvent).code));
				break;

			}

			case "mousedown": {

				this.onPointerDown(recording, event as MouseEvent);
				break;

			}

			case "mouseup": {

				this.release(recording, (event as MouseEvent).button);
				break;

			}

			case "pointerdown": {

				const pointer = event as PointerEvent;

				if(pointer.pointerType !== "mouse" && pointer.isPrimary) {

					this.onPointerDown(recording, pointer);

				}

				break;

			}

			case "pointerup":
			case "pointercancel": {

				const pointer = event as PointerEvent;

				if(pointer.pointerType !== "mouse" && pointer.isPrimary) {

					if(event.type === "pointercancel") {

						this.stop();

					} else {

						this.release(recording, pointer.button);

					}

				}

				break;

			}

			case "contextmenu": {

				event.preventDefault();
				break;

			}

			case "focusout": {

				if(!recording.group.contains((event as FocusEvent).relatedTarget as Node | null)) {

					this.end(this.canFinish(recording), false);

				}

				break;

			}

			case "blur": {

				this.stop();
				break;

			}

		}

	}

	/**
	 * Captures a fresh physical key. Tab navigates to the inline actions, and Escape cancels.
	 *
	 * @param recording - The armed field.
	 * @param event - The browser's key press.
	 */

	private onKeyDown(recording: Recording, event: KeyboardEvent): void {

		if(event.key === "Escape") {

			event.preventDefault();
			this.end(false, true);

		} else if(event.target === recording.field && event.key !== "Tab") {

			event.preventDefault();
			const input = parseInput(event.code);

			if(!event.repeat && !event.isComposing && input !== null) {

				this.press(recording, input);

			}

		}

	}

	/**
	 * Captures a pointer button pressed inside the active field.
	 *
	 * @param recording - The armed field.
	 * @param event - The native button press.
	 */

	private onPointerDown(recording: Recording, event: MouseEvent): void {

		event.preventDefault();

		if(pointerButtons.has(event.button)) {

			this.press(recording, event.button);

		}

	}

	/**
	 * Adds a fresh control in order, or waits for all held controls before the next sequence step.
	 *
	 * @param recording - The armed field.
	 * @param input - The physical control pressed.
	 * @return Whether the press was added to the capture.
	 */

	private press(recording: Recording, input: Input): boolean {

		if(recording.releasing || recording.held.has(input)) {

			return false;

		}

		const overlaps = recording.mode === RecordingMode.SEQUENCE && recording.held.size > 0;
		recording.held.add(input);

		if(overlaps) {

			this.status.textContent = "Release the held controls before the next step.";
			return false;

		}

		recording.inputs.push(input);
		this.render(recording);
		return true;

	}

	/**
	 * Tracks releases and automatically finishes chords and ordered holds.
	 *
	 * @param recording - The armed field.
	 * @param input - The released physical control, if known.
	 */

	private release(recording: Recording, input: Input | null): void {

		if(input === null || !recording.held.delete(input) || recording.mode === RecordingMode.SEQUENCE) {

			return;

		}

		recording.releasing = true;

		if(recording.held.size === 0) {

			if(this.canFinish(recording)) {

				this.end(true, true);

			} else {

				recording.releasing = false;
				recording.inputs.length = 0;
				this.render(recording);

			}

		}

	}

	/**
	 * Samples every new button edge in standard mapping order, including multi-button chords.
	 */

	private sample(): void {

		const recording = this.recording;

		if(recording === null) {

			return;

		}

		const pad = standardGamepads()[0] ?? null;
		const pressed = pad?.buttons.map(button => button.pressed) ?? [];
		const samePad = pad !== null && pad.index === recording.pad?.index && pad.id === recording.pad.id;

		for(const [index, button] of gamepadButtons.entries()) {

			if(recording.pressed[index] && (!samePad || !pressed[index])) {

				this.release(recording, `${recording.namespace}:${button}`);

				if(this.recording !== recording) {

					return;

				}

			}

		}

		if(samePad) {

			for(const [index, button] of gamepadButtons.entries()) {

				if(pressed[index] && !recording.pressed[index] &&
					this.press(recording, `${recording.namespace}:${button}`)) {

					this.tester.waitForRelease({ index: pad.index, button: index });

				}

			}

		}

		recording.pad = pad;
		recording.pressed = pressed;
		recording.frame = requestAnimationFrame(() => this.sample());

	}

	/**
	 * Checks the minimum length and the release kind's primary-control restriction.
	 *
	 * @param recording - The armed field.
	 * @return Whether the capture can be committed.
	 */

	private canFinish(recording: Recording): boolean {

		const minimum = recording.separator === ">" ? 2 : 1;
		return recording.inputs.length >= minimum &&
			(recording.mode !== RecordingMode.RELEASE || typeof recording.inputs.at(-1) !== "number");

	}

	/**
	 * Shows the current recording and tells the user how to complete the selected kind.
	 *
	 * @param recording - The armed field.
	 */

	private render(recording: Recording): void {

		recording.field.value = formatInputs(recording.inputs, recording.separator);
		this.done.disabled = !this.canFinish(recording);

		switch(recording.mode) {

			case RecordingMode.SEQUENCE:
				this.status.textContent = "Press and release each control in order, then choose Done.";
				break;

			case RecordingMode.ORDERED_HOLD:
				this.status.textContent = "Hold at least two controls in order, then release them.";
				break;

			case RecordingMode.RELEASE:
				this.status.textContent = "Hold any requirements, then press the key or gamepad button to release.";
				break;

			case RecordingMode.CHORD:
				this.status.textContent = "Hold the controls together, then release them. Click the field to record a button.";
				break;

		}

	}

	/**
	 * Ends an armed capture and restores manual editing.
	 *
	 * @param accept - Whether to keep the recorded text.
	 * @param restoreFocus - Whether to return focus to the field.
	 */

	private end(accept: boolean, restoreFocus: boolean): void {

		const recording = this.recording;

		if(recording === null) {

			return;

		}

		this.recording = null;
		recording.listeners.abort();
		cancelAnimationFrame(recording.frame);
		delete recording.group.dataset.recording;
		this.region.hidden = true;
		recording.field.readOnly = false;

		if(!accept) {

			recording.field.value = recording.previous;

		}

		if(restoreFocus) {

			recording.field.focus();

		}

	}

}
