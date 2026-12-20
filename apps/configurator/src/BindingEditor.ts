import { InputContextMode } from "inpt";
import type { Binding, BindingsJSON } from "inpt";
import { BindingDialog, kindLabels } from "./BindingDialog.js";
import { inputLabel } from "./Controls.js";
import { button } from "./forms.js";
import type { RecordingTarget } from "./InputRecorder.js";

/**
 * Editable ordered lists for one binding layer.
 */

interface BindingLayerDraft {

	/**
	 * The bindings currently assigned to the layer.
	 */

	current: Binding[];

	/**
	 * The bindings to restore on request.
	 */

	defaults: Binding[];

}

/**
 * An editable named binding layer and its fallback policy.
 */

interface ContextDraft extends BindingLayerDraft {

	/**
	 * The unique identifier used by InputManager.
	 */

	id: string;

	/**
	 * Whether unmatched inputs fall through to lower layers.
	 */

	mode: `${InputContextMode}`;

}

/**
 * Summarizes the controls represented by a binding row.
 *
 * @param binding - The declaration to summarize.
 * @return The trigger and any held requirements in readable order.
 */

function describeControls(binding: Binding): string {

	const parts: string[] = [];

	if("input" in binding) {

		parts.push(inputLabel(binding.input));

	} else if("inputs" in binding) {

		parts.push(binding.inputs.map(inputLabel).join(" → "));

		if(binding.kind === "sequence") {

			parts.push(`${binding.maxGap ?? 1000} ms gap`);

		}

	} else if(binding.kind === "wheel") {

		parts.push(binding.rotation);

	} else if(binding.kind === "click" || binding.kind === "tap") {

		parts.push(`${binding.count ?? 1} ${binding.kind}${(binding.count ?? 1) === 1 ? "" : "s"}`);

		if(binding.kind === "tap") {

			parts.push(`contacts ${binding.pointers ?? 1}`);

		}

		if(binding.exclusive === true) {

			parts.push("wait for higher counts");

		}

	} else {

		const minimum = binding.minPointers ?? (binding.kind === "rotate" ? 3 : 2);
		const maximum = binding.maxPointers;
		parts.push(maximum === undefined ? `${minimum}+ contacts` : `${minimum}–${maximum} contacts`);

	}

	if("requires" in binding && binding.requires !== undefined && binding.requires.length > 0) {

		parts.push(`hold ${binding.requires.map(inputLabel).join(" + ")}`);

	}

	if(binding.priority !== undefined && binding.priority !== 0) {

		parts.push(`priority ${binding.priority}`);

	}

	return parts.join(" · ");

}

/**
 * Edits base and named layers in a draft independent of the live settings.
 */

export class BindingEditor {

	/**
	 * The layer selector, with an empty value for Base.
	 */

	private readonly layerChoice: HTMLSelectElement;

	/**
	 * The current/default list selector.
	 */

	private readonly listChoice: HTMLSelectElement;

	/**
	 * The ordered list of binding rows.
	 */

	private readonly rows: HTMLOListElement;

	/**
	 * The empty state for the selected list.
	 */

	private readonly empty: HTMLElement;

	/**
	 * Context-specific actions, hidden for Base.
	 */

	private readonly contextActions: HTMLElement;

	/**
	 * Reads the selected context's mode without changing the live context stack.
	 */

	private readonly layerStatus: HTMLElement;

	/**
	 * The button that copies the selected layer's defaults to its current list.
	 */

	private readonly restore: HTMLButtonElement;

	/**
	 * The reusable binding form.
	 */

	private readonly bindingDialog: BindingDialog;

	/**
	 * The dialog for adding or editing a context definition.
	 */

	private readonly contextDialog: HTMLDialogElement;

	/**
	 * The name field in the context dialog.
	 */

	private readonly contextName: HTMLInputElement;

	/**
	 * The mode field in the context dialog.
	 */

	private readonly contextMode: HTMLSelectElement;

	/**
	 * The error message in the context dialog.
	 */

	private readonly contextError: HTMLElement;

	/**
	 * Called whenever an edit changes the draft.
	 */

	private readonly onChange: () => void;

	/**
	 * The base layer draft.
	 */

	private base: BindingLayerDraft;

	/**
	 * Named contexts in definition order.
	 */

	private contexts: ContextDraft[];

	/**
	 * The context being edited, or null when creating one.
	 */

	private editingContext: ContextDraft | null;

	/**
	 * Connects controls for the binding draft.
	 *
	 * @param root - The binding settings section.
	 * @param tester - The collaborator for recording physical controls.
	 * @param onChange - Updates the configuration's draft status.
	 */

	constructor(root: HTMLElement, tester: RecordingTarget, onChange: () => void) {

		this.layerChoice = root.querySelector<HTMLSelectElement>("#binding-layer")!;
		this.listChoice = root.querySelector<HTMLSelectElement>("#binding-list-kind")!;
		this.rows = root.querySelector<HTMLOListElement>("#binding-rows")!;
		this.empty = root.querySelector<HTMLElement>("#bindings-empty")!;
		this.contextActions = root.querySelector<HTMLElement>("#context-actions")!;
		this.layerStatus = root.querySelector<HTMLElement>("#binding-layer-status")!;
		this.restore = root.querySelector<HTMLButtonElement>("#restore-bindings")!;
		this.bindingDialog = new BindingDialog(document.querySelector<HTMLDialogElement>("#binding-dialog")!, tester);
		this.contextDialog = document.querySelector<HTMLDialogElement>("#context-dialog")!;
		this.contextName = this.contextDialog.querySelector<HTMLInputElement>("#context-name")!;
		this.contextMode = this.contextDialog.querySelector<HTMLSelectElement>("#context-mode")!;
		this.contextError = this.contextDialog.querySelector<HTMLElement>("#context-error")!;

		this.onChange = onChange;
		this.base = { current: [], defaults: [] };
		this.contexts = [];
		this.editingContext = null;

		this.layerChoice.addEventListener("change", () => this.renderRows(true));
		this.listChoice.addEventListener("change", () => this.renderRows(true));

		root.querySelector("#add-binding")!.addEventListener("click", () => this.editBinding(null));
		root.querySelector("#add-context")!.addEventListener("click", () => this.openContext(null));
		root.querySelector("#edit-context")!.addEventListener("click", () => this.openContext(this.selectedContext));
		root.querySelector("#remove-context")!.addEventListener("click", () => this.removeContext());

		this.restore.addEventListener("click", () => {

			const layer = this.layer;
			layer.current = layer.defaults.slice();
			this.changed();

		});

		this.contextDialog.querySelector("#cancel-context")!.addEventListener("click", () => this.contextDialog.close());
		this.contextDialog.querySelector("form")!.addEventListener("submit", event => {

			event.preventDefault();
			this.saveContext();

		});

	}

	/**
	 * Replaces the binding draft from an applied snapshot.
	 *
	 * @param bindings - Base and context binding lists in registration order.
	 */

	load(bindings: BindingsJSON): void {

		const selected = this.layerChoice.value;
		this.base = { current: bindings.current.slice(), defaults: bindings.defaults.slice() };

		this.contexts = bindings.contexts.map(context => ({
			...context,
			current: context.current.slice(),
			defaults: context.defaults.slice()
		}));

		this.renderLayers(selected);

	}

	/**
	 * Returns the draft layers in the order expected by the settings loader.
	 *
	 * @return The base lists and named context definitions.
	 */

	toJSON(): BindingsJSON {

		return { ...this.base, contexts: this.contexts };

	}

	/**
	 * The currently selected context definition, or null for Base.
	 */

	private get selectedContext(): ContextDraft | null {

		return this.contexts.find(context => context.id === this.layerChoice.value) ?? null;

	}

	/**
	 * The binding layer containing the selected ordered lists.
	 */

	private get layer(): BindingLayerDraft {

		return this.selectedContext ?? this.base;

	}

	/**
	 * The list currently being edited.
	 */

	private get list(): Binding[] {

		return this.listChoice.value === "defaults" ? this.layer.defaults : this.layer.current;

	}

	/**
	 * Refreshes the layer selector and keeps the requested layer selected when available.
	 *
	 * @param selected - The context ID to select, or an empty string for Base.
	 */

	private renderLayers(selected: string): void {

		const previous = this.layerChoice.value;
		const options = this.contexts.map(context => new Option(context.id, context.id));
		this.layerChoice.replaceChildren(new Option("Base", ""), ...options);
		this.layerChoice.value = this.contexts.some(context => context.id === selected) ? selected : "";
		this.renderRows(this.layerChoice.value !== previous);

	}

	/**
	 * Renders the selected list in registration order.
	 *
	 * @param startAtTop - Whether to reset scrolling after switching lists or layers.
	 */

	private renderRows(startAtTop = false): void {

		const context = this.selectedContext;
		this.contextActions.hidden = context === null;
		this.layerStatus.textContent = context === null ?
			"Base bindings are active in the live test." :
			`${context.mode === "modal" ? "Modal" : "Overlay"} context. Live testing uses Base.`;

		this.restore.hidden = this.listChoice.value === "defaults";
		this.restore.disabled = JSON.stringify(this.layer.current) === JSON.stringify(this.layer.defaults);

		const list = this.list;
		this.rows.replaceChildren(...list.map((binding, index) => this.renderRow(binding, index, list.length)));
		this.rows.hidden = list.length === 0;
		this.empty.hidden = !this.rows.hidden;

		if(startAtTop) {

			this.rows.scrollTop = 0;

		}

	}

	/**
	 * Creates a row with per-binding editing and ordering controls.
	 *
	 * @param binding - The binding displayed in the row.
	 * @param index - Its position in the selected list.
	 * @param total - The number of bindings in the list.
	 * @return The row to display.
	 */

	private renderRow(binding: Binding, index: number, total: number): HTMLLIElement {

		const row = document.createElement("li");
		row.className = "binding-row";
		const details = document.createElement("div");

		const action = document.createElement("strong");
		action.textContent = binding.action;

		const description = document.createElement("p");
		description.className = "binding-summary";
		description.textContent = `${kindLabels[binding.kind]} · ${describeControls(binding)}`;
		details.append(action, description);

		const actions = document.createElement("div");
		actions.className = "row-actions";

		const edit = button("Edit", () => this.editBinding(index));
		const up = button("↑", () => this.move(index, index - 1));
		const down = button("↓", () => this.move(index, index + 1));

		const remove = button("Remove", () => {

			this.list.splice(index, 1);
			this.changed();
			this.focusRow(index);

		});

		up.disabled = index === 0;
		down.disabled = index === total - 1;

		edit.setAttribute("aria-label", `Edit ${binding.action}`);
		up.setAttribute("aria-label", `Move ${binding.action} up`);
		down.setAttribute("aria-label", `Move ${binding.action} down`);
		remove.setAttribute("aria-label", `Remove ${binding.action}`);

		actions.append(edit, up, down, remove);
		row.append(details, actions);

		return row;

	}

	/**
	 * Opens a binding dialog for the selected list.
	 *
	 * @param index - The existing row index, or null to append a binding.
	 */

	private editBinding(index: number | null): void {

		const list = this.list;
		const position = index ?? list.length;

		this.bindingDialog.open(list[position] ?? null, binding => {

			list[position] = binding;
			this.changed();
			queueMicrotask(() => this.focusRow(position));

		});

	}

	/**
	 * Moves an existing binding without changing the definitions around it.
	 *
	 * @param from - The current registration index.
	 * @param to - The new registration index.
	 */

	private move(from: number, to: number): void {

		const list = this.list;
		const [binding] = list.splice(from, 1);
		list.splice(to, 0, binding);

		this.changed();
		this.focusRow(to);

	}

	/**
	 * Returns focus to the edited row or the list selector when no rows remain.
	 *
	 * @param index - The row position to focus.
	 */

	private focusRow(index: number): void {

		const row = this.rows.children[Math.min(index, this.rows.childElementCount - 1)];
		(row?.querySelector("button") ?? this.listChoice).focus();

	}

	/**
	 * Refreshes the list and notifies the configuration editor of a draft edit.
	 */

	private changed(): void {

		this.renderRows();
		this.onChange();

	}

	/**
	 * Opens the context form for a new or existing definition.
	 *
	 * @param context - The existing definition, or null when creating one.
	 */

	private openContext(context: ContextDraft | null): void {

		this.editingContext = context;
		this.contextDialog.querySelector("#context-dialog-title")!.textContent =
			context === null ? "Add context" : "Edit context";

		this.contextName.value = context?.id ?? "";
		this.contextMode.value = context?.mode ?? InputContextMode.OVERLAY;
		this.contextError.textContent = "";
		this.contextDialog.showModal();
		this.contextName.focus();

	}

	/**
	 * Validates the context ID and commits the metadata to the draft.
	 */

	private saveContext(): void {

		const id = this.contextName.value.trim();

		if(id.length === 0 || this.contexts.some(context => context !== this.editingContext && context.id === id)) {

			this.contextError.textContent = "Enter a unique context name.";
			this.contextName.focus();
			return;

		}

		const mode = this.contextMode.value as InputContextMode;

		if(this.editingContext === null) {

			this.contexts.push({ id, mode, current: [], defaults: [] });

		} else {

			this.editingContext.id = id;
			this.editingContext.mode = mode;

		}

		this.contextDialog.close();
		this.renderLayers(id);
		this.layerChoice.focus();
		this.onChange();

	}

	/**
	 * Removes the selected context from the draft and returns to Base.
	 */

	private removeContext(): void {

		this.contexts = this.contexts.filter(context => context.id !== this.layerChoice.value);
		this.renderLayers("");
		this.layerChoice.focus();
		this.onChange();

	}

}
