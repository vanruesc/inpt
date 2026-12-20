import type { InputManager } from "inpt";
import { EventLog, inputEventTypes } from "./EventLog.js";
import type { EventLogEntry, InputEvent, InputEventType } from "./EventLog.js";

/**
 * The inspector's existing controls and output elements.
 */

export interface EventInspectorElements {

	/**
	 * The scrollable log region.
	 */

	readonly viewport: HTMLElement;

	/**
	 * The table body containing the visible rows.
	 */

	readonly rows: HTMLTableSectionElement;

	/**
	 * The message shown when there are no visible rows.
	 */

	readonly empty: HTMLElement;

	/**
	 * The group to populate with event type controls.
	 */

	readonly filters: HTMLFieldSetElement;

	/**
	 * The toggle for scrolling to the newest event.
	 */

	readonly follow: HTMLInputElement;

	/**
	 * The button that clears recorded events.
	 */

	readonly clear: HTMLButtonElement;

	/**
	 * The input test surface to focus after clearing the log.
	 */

	readonly clearFocusTarget: HTMLElement;

}

/**
 * Records manager events and updates the filtered table at most once per animation frame.
 */

export class EventInspector {

	/**
	 * The inspector's controls and output.
	 */

	private readonly elements: EventInspectorElements;

	/**
	 * The recorded events, including any hidden by filters.
	 */

	private readonly log: EventLog;

	/**
	 * The event types currently recorded and shown in the table.
	 */

	private readonly enabledTypes: Set<InputEventType>;

	/**
	 * The start of the elapsed-time clock.
	 */

	private readonly startTime: number;

	/**
	 * The last sequence considered for display, including filtered entries.
	 */

	private renderedThrough: number;

	/**
	 * The pending animation frame, or null when a render has not been scheduled.
	 */

	private frame: number | null;

	/**
	 * The current event source, which can change with the test controller namespace.
	 */

	private manager: InputManager | null;

	/**
	 * Connects the inspector's controls for the lifetime of the page.
	 *
	 * @param elements - The controls and output nodes in the inspector.
	 */

	constructor(elements: EventInspectorElements) {

		this.elements = elements;
		this.log = new EventLog(250);
		this.enabledTypes = new Set(inputEventTypes);
		this.startTime = performance.now();
		this.renderedThrough = 0;
		this.frame = null;
		this.manager = null;

		for(const type of inputEventTypes) {

			this.addFilter(type);

		}

		elements.clear.addEventListener("click", () => {

			this.log.clear();
			this.rebuild();
			elements.clearFocusTarget.focus();

		});

		elements.follow.addEventListener("change", () => this.scheduleRender());
		elements.viewport.addEventListener("scroll", () => this.updateFollow());
		this.render();

	}

	/**
	 * Follows a manager while preserving the recorded history.
	 *
	 * @param manager - The manager currently used for testing.
	 */

	connect(manager: InputManager): void {

		for(const type of inputEventTypes) {

			this.manager?.removeEventListener(type, this);
			manager.addEventListener(type, this);

		}

		this.manager = manager;

	}

	/**
	 * Records enabled events before the manager can reuse their payloads.
	 *
	 * @param event - The manager event being dispatched.
	 */

	handleEvent(event: InputEvent): void {

		if(this.enabledTypes.has(event.type)) {

			this.log.append(event, performance.now() - this.startTime);
			this.scheduleRender();

		}

	}

	/**
	 * Adds a checkbox for one event type. Changes rebuild the table from retained events.
	 *
	 * @param type - The event type to show or hide.
	 */

	private addFilter(type: InputEventType): void {

		const label = document.createElement("label");
		const input = document.createElement("input");
		input.type = "checkbox";
		input.checked = true;
		label.append(input, type);
		this.elements.filters.append(label);

		input.addEventListener("change", () => {

			if(input.checked) {

				this.enabledTypes.add(type);

			} else {

				this.enabledTypes.delete(type);

			}

			this.rebuild();

		});

	}

	/**
	 * Queues one table update even when several events arrive in quick succession.
	 */

	private scheduleRender(): void {

		this.frame ??= requestAnimationFrame(() => {

			this.frame = null;
			this.render();

		});

	}

	/**
	 * Restarts rendering from the oldest retained event.
	 */

	private rebuild(): void {

		this.elements.rows.replaceChildren();
		this.renderedThrough = 0;
		this.scheduleRender();

	}

	/**
	 * Pauses automatic scrolling when the user scrolls away from the latest event.
	 */

	private updateFollow(): void {

		const { viewport, follow } = this.elements;

		if(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 2) {

			follow.checked = false;

		}

	}

	/**
	 * Evicts expired rows and appends the visible portion of the newest batch.
	 */

	private render(): void {

		const { rows, empty, viewport, follow } = this.elements;
		const oldest = this.log.firstSequence;

		let first = rows.firstElementChild;

		while(first !== null && Number(first.getAttribute("data-sequence")) < oldest) {

			first.remove();
			first = rows.firstElementChild;

		}

		const batch = document.createDocumentFragment();

		for(const entry of this.log.entriesAfter(this.renderedThrough)) {

			this.renderedThrough = entry.sequence;

			if(this.enabledTypes.has(entry.type)) {

				batch.append(this.createRow(entry));

			}

		}

		rows.append(batch);
		empty.hidden = rows.rows.length > 0;

		empty.textContent = this.log.size === 0 && this.enabledTypes.size > 0 ?
			"Test an input to see its events here." : "No events match these filters.";

		if(follow.checked) {

			viewport.scrollTop = viewport.scrollHeight;

		}

	}

	/**
	 * Creates a text-only table row, including when an action name comes from user settings.
	 *
	 * @param entry - A captured event to display.
	 * @return The row to append to the current batch.
	 */

	private createRow(entry: EventLogEntry): HTMLTableRowElement {

		const row = document.createElement("tr");
		row.dataset.sequence = String(entry.sequence);
		row.dataset.type = entry.type;
		row.insertCell().textContent = String(entry.sequence);
		row.insertCell().textContent = entry.elapsed.toFixed(1);
		row.insertCell().textContent = entry.type;
		const cell = row.insertCell();

		if(typeof entry.details === "string") {

			cell.textContent = entry.details;

		} else {

			const metrics = document.createElement("div");
			metrics.className = "event-metrics";

			for(const detail of entry.details) {

				const metric = document.createElement("span");
				metric.textContent = detail;
				metrics.append(metric, " ");

			}

			cell.append(metrics);

		}

		return row;

	}

}
