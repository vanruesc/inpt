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
	 * The status showing visible and retained event counts.
	 */

	readonly count: HTMLElement;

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
	 * The event types currently shown in the table.
	 */

	private readonly visibleTypes: Set<InputEventType>;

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
	 * Connects the inspector's controls for the lifetime of the page.
	 *
	 * @param elements - The controls and output nodes in the inspector.
	 */

	constructor(elements: EventInspectorElements) {

		this.elements = elements;
		this.log = new EventLog(500);
		this.visibleTypes = new Set(inputEventTypes);
		this.startTime = performance.now();
		this.renderedThrough = 0;
		this.frame = null;

		for(const type of inputEventTypes) {

			this.addFilter(type);

		}

		elements.clear.addEventListener("click", () => {

			this.log.clear();
			this.rebuild();

		});

		elements.follow.addEventListener("change", () => this.scheduleRender());
		elements.viewport.addEventListener("scroll", () => this.updateFollow());
		this.render();

	}

	/**
	 * Copies the event payload before the manager can reuse the event object.
	 *
	 * @param event - The manager event being dispatched.
	 */

	handleEvent(event: InputEvent): void {

		this.log.append(event, performance.now() - this.startTime);
		this.scheduleRender();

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

				this.visibleTypes.add(type);

			} else {

				this.visibleTypes.delete(type);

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

		const { rows, count, empty, viewport, follow } = this.elements;
		const oldest = this.log.firstSequence;

		let first = rows.firstElementChild;

		while(first !== null && Number(first.getAttribute("data-sequence")) < oldest) {

			first.remove();
			first = rows.firstElementChild;

		}

		const batch = document.createDocumentFragment();

		for(const entry of this.log.entriesAfter(this.renderedThrough)) {

			this.renderedThrough = entry.sequence;
			if(this.visibleTypes.has(entry.type)) {

				batch.append(this.createRow(entry));

			}

		}

		rows.append(batch);
		count.textContent = `${rows.rows.length} shown · ${this.log.size} / ${this.log.capacity} retained`;
		empty.hidden = rows.rows.length > 0;

		empty.textContent = this.log.size === 0 ?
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
		row.insertCell().textContent = entry.details;
		return row;

	}

}
