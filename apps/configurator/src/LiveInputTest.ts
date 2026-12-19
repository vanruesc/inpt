import { GamepadSource, InputManager, KeyboardSource, PointerSource } from "inpt";
import type { InputSettings } from "inpt";
import { standardGamepads } from "./Controls.js";
import type { EventInspector } from "./EventInspector.js";
import type { RecordedGamepadButton, RecordingTarget } from "./InputRecorder.js";

/**
 * Owns the live tester, including the controller source and its focus lifecycle.
 */

export class LiveInputTest implements RecordingTarget {

	/**
	 * The applied settings shared with the configuration editor.
	 */

	private readonly settings: InputSettings;

	/**
	 * Receives events from the current manager.
	 */

	private readonly inspector: EventInspector;

	/**
	 * The focus group for the surface and its manual poll button.
	 */

	private readonly zone: HTMLElement;

	/**
	 * The keyboard and pointer target.
	 */

	private readonly surface: HTMLElement;

	/**
	 * The text indicating whether testing is active.
	 */

	private readonly status: HTMLElement;

	/**
	 * The manual poll button, available only with an applied rate of zero.
	 */

	private readonly poll: HTMLButtonElement;

	/**
	 * The installed controller namespace.
	 */

	private currentNamespace: string;

	/**
	 * The source for the live test's single standard controller.
	 */

	private gamepad: GamepadSource;

	/**
	 * The manager, recreated when a different controller namespace is applied.
	 */

	private manager: InputManager;

	/**
	 * The recorded buttons that must be released before live testing resumes.
	 */

	private blockedButtons: RecordedGamepadButton[];

	/**
	 * The pending release check while the test area has focus.
	 */

	private frame: number | null;

	/**
	 * Starts the test area in its paused state.
	 *
	 * @param settings - The applied settings.
	 * @param inspector - The live event history.
	 * @param zone - The test surface and manual polling controls.
	 */

	constructor(settings: InputSettings, inspector: EventInspector, zone: HTMLElement) {

		this.settings = settings;
		this.inspector = inspector;
		this.zone = zone;
		this.surface = zone.querySelector<HTMLElement>("#test-surface")!;
		this.status = zone.querySelector<HTMLElement>("#test-status")!;
		this.poll = zone.querySelector<HTMLButtonElement>("#poll-gamepad")!;
		this.currentNamespace = "gamepad";
		this.gamepad = new GamepadSource();
		this.manager = this.createManager();
		this.blockedButtons = [];
		this.frame = null;

		// Focus during capture so the source receives the first pointerdown on the surface.
		this.surface.addEventListener("pointerdown", () => this.surface.focus({ preventScroll: true }), { capture: true });
		zone.addEventListener("focusin", () => this.setTesting(true));
		zone.addEventListener("focusout", event => {

			if(!zone.contains(event.relatedTarget as Node | null)) {

				this.setTesting(false);

			}

		}, { capture: true });

		window.addEventListener("blur", () => this.setTesting(false));
		window.addEventListener("focus", () => this.setTesting(zone.contains(document.activeElement)));
		this.poll.addEventListener("click", () => this.gamepad.update());
		this.configure(this.namespace);

	}

	/**
	 * The namespace used when testing or recording the standard controller.
	 */

	get namespace(): string {

		return this.currentNamespace;

	}

	/**
	 * Refreshes the test controls after Apply, recreating the manager only when the namespace changes.
	 *
	 * @param namespace - The controller namespace used for testing.
	 */

	configure(namespace: string): void {

		if(this.namespace !== namespace) {

			this.manager.dispose();
			this.gamepad.dispose();
			this.currentNamespace = namespace;
			this.gamepad = new GamepadSource({ namespace });
			this.manager = this.createManager();

		}

		this.poll.hidden = this.settings.gamepad.pollingRateHz !== 0;

	}

	/**
	 * Remembers a recorded button to avoid treating it as a new press when testing starts.
	 *
	 * @param button - The recorded physical controller button.
	 */

	waitForRelease(button: RecordedGamepadButton): void {

		if(!this.blockedButtons.some(blocked => blocked.index === button.index && blocked.button === button.button)) {

			this.blockedButtons.push(button);

		}

	}

	/**
	 * Creates a paused manager and connects its events to the existing log.
	 *
	 * @return The manager for the current controller source.
	 */

	private createManager(): InputManager {

		const manager = new InputManager({
			domElement: this.surface,
			settings: this.settings,
			sources: [new KeyboardSource(), new PointerSource(), this.gamepad]
		});

		manager.enabled = false;
		this.inspector.connect(manager);
		return manager;

	}

	/**
	 * Enables sources only while the test zone is focused and the recorded button has been released.
	 *
	 * @param focused - Whether the test zone has focus.
	 */

	private setTesting(focused: boolean): void {

		if(this.frame !== null) {

			cancelAnimationFrame(this.frame);
			this.frame = null;

		}

		let waiting = false;

		if(focused && this.blockedButtons.length > 0) {

			const pads = standardGamepads();
			this.blockedButtons = this.blockedButtons.filter(({ index, button }) =>
				pads.find(pad => pad.index === index)?.buttons[button]?.pressed === true);

			waiting = this.blockedButtons.length > 0;

			if(waiting) {

				this.frame = requestAnimationFrame(() => this.setTesting(this.zone.contains(document.activeElement)));

			}

		}

		this.manager.enabled = focused && !waiting;
		this.surface.dataset.active = String(this.manager.enabled);
		this.status.textContent = "Input paused";

		if(waiting) {

			this.status.textContent = "Release the gamepad button";

		} else if(this.manager.enabled) {

			this.status.textContent = "Testing input";

		}

	}

}
