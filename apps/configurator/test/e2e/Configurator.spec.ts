import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { InputSettingsJSON } from "inpt";

test.beforeEach(async({ page }) => {

	await page.goto("/");

});

async function addPress(page: Page, action: string, input: string): Promise<void> {

	await page.getByRole("button", { name: "Add binding", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Add binding" });
	await dialog.getByLabel("Action", { exact: true }).fill(action);
	await dialog.getByRole("textbox", { name: "Shortcut", exact: true }).fill(input);
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await expect(dialog).toBeHidden();

}

async function exportSettings(page: Page): Promise<InputSettingsJSON> {

	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("button", { name: "Export JSON", exact: true }).click()
	]);

	expect(download.suggestedFilename()).toBe("inpt.json");
	return JSON.parse(await readFile(await download.path(), "utf8")) as InputSettingsJSON;

}

test("blocks JSON export until an imported draft with contextual bindings is applied", async({ page }) => {

	const initial = await exportSettings(page);

	const imported: InputSettingsJSON = {
		...initial,
		pointer: { ...initial.pointer, sensitivityX: -1.5, lockBehavior: [[2, "none"], [0, "lock-hold"]] },
		gamepad: { pollingRateHz: 0, stickDeadZone: 0.125, triggerDeadZone: 0.1875 },
		bindings: {
			current: [
				{ kind: "press", action: "imported action", input: "KeyY", requires: [], priority: 0 },
				{ kind: "analog", action: "imported stick", input: "p2:LeftStick", requires: [], priority: 0 }
			],
			defaults: initial.bindings.defaults,
			contexts: [{
				id: "menu",
				mode: "modal",
				current: [{ kind: "press", action: "confirm", input: "Enter", requires: [], priority: 0 }],
				defaults: [{ kind: "hold", action: "preview", input: "Space", requires: [], priority: 1 }]
			}]
		}
	};

	const filePicker = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Import JSON" }).click();
	const file = await filePicker;

	await file.setFiles({
		name: "inpt.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify(imported))
	});

	await expect(page.locator("#configuration-status")).toHaveText("Imported draft. Apply to test.");
	await expect(page.locator("#binding-rows")).toContainText("imported action");
	await expect(page.locator("#binding-rows")).toContainText("Analog · p2:LeftStick");
	await expect(page.getByLabel("Stick dead zone")).toHaveValue("0.125");
	await expect(page.getByLabel("Trigger dead zone")).toHaveValue("0.1875");
	const exportButton = page.getByRole("button", { name: "Export JSON", exact: true });
	await expect(exportButton).toBeDisabled();

	const invalid = { ...imported, pointer: { ...imported.pointer, sensitivityX: "invalid" } };

	await file.setFiles({
		name: "inpt.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify(invalid))
	});

	await expect(page.locator("#configuration-error")).toContainText("pointer.sensitivityX must be a finite number.");
	await expect(exportButton).toBeDisabled();
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(page.locator("#configuration-status")).toHaveText("Settings applied");
	expect(await exportSettings(page)).toEqual(imported);

});

test("blocks JSON export during device edits and restores it after Discard", async({ page }) => {

	const initial = await exportSettings(page);
	const exportButton = page.getByRole("button", { name: "Export JSON", exact: true });
	await page.getByText("Device settings", { exact: true }).click();
	const sensitivity = page.getByLabel("Horizontal sensitivity");
	await sensitivity.fill("");
	await expect(exportButton).toBeDisabled();

	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(exportButton).toBeDisabled();

	const attemptedExport = await exportButton.evaluate(button => {

		const createObjectURL = URL.createObjectURL;
		let called = false;
		URL.createObjectURL = () => {

			called = true;
			throw new Error("Attempted to export with unapplied changes.");

		};

		try {

			button.dispatchEvent(new MouseEvent("click"));
			return called;

		} finally {

			URL.createObjectURL = createObjectURL;

		}

	});
	expect(attemptedExport).toBe(false);

	await page.getByRole("button", { name: "Discard", exact: true }).click();
	await expect(sensitivity).toHaveValue(String(initial.pointer.sensitivityX));
	expect(await exportSettings(page)).toEqual(initial);

});

test("inspects left-stick movement with the initial bindings", async({ page }) => {

	await page.evaluate(() => {

		const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
		const pad = { buttons, axes: [1, 0, 0, 0], index: 0, id: "Test controller", connected: true, mapping: "standard" };
		Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });

	});

	await expect(page.locator("#binding-rows")).toContainText("Analog · gamepad:LeftStick");
	await page.getByRole("region", { name: "Input test surface" }).focus();
	const log = page.getByRole("table", { name: "InputManager events" });
	await expect(log).toContainText("\"gamepad move\" gamepad:LeftStick x=1.0000 y=0.0000");

});

test("edits analog bindings and inspects stick and trigger values", async({ page }) => {

	await page.evaluate(() => {

		const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
		const pad = { buttons, axes: [0, 0, 0, 0], index: 0, id: "Test controller", connected: true, mapping: "standard" };
		Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });

	});

	await page.getByText("Device settings", { exact: true }).click();
	await page.getByLabel("Polling rate (Hz)").fill("0");
	await page.getByLabel("Stick dead zone").fill("0.2");
	await page.getByLabel("Trigger dead zone").fill("0.25");
	await page.getByLabel("Test namespace").fill("p1");
	const apply = page.getByRole("button", { name: "Apply", exact: true });
	await apply.click();

	for(const [action, control] of [["steer", "RightStick"], ["brake", "LeftTrigger"]]) {

		await page.getByRole("button", { name: "Add binding", exact: true }).click();
		const dialog = page.getByRole("dialog", { name: "Add binding" });
		await dialog.getByLabel("Action", { exact: true }).fill(action);
		await dialog.getByRole("combobox", { name: "Kind", exact: true }).selectOption("analog");
		await expect(dialog.getByLabel("Gamepad namespace")).toHaveValue("p1");
		await dialog.getByRole("combobox", { name: "Control", exact: true }).selectOption(control);
		await dialog.getByRole("button", { name: "Save binding" }).click();
		await expect(dialog).toBeHidden();

	}

	await page.getByRole("button", { name: "Edit steer", exact: true }).click();
	const edit = page.getByRole("dialog", { name: "Edit binding" });
	await expect(edit.getByLabel("Gamepad namespace")).toHaveValue("p1");
	await expect(edit.getByRole("combobox", { name: "Control", exact: true })).toHaveValue("RightStick");
	await edit.getByRole("textbox", { name: "Held requirements" }).fill("p1:South");
	await edit.getByRole("button", { name: "Save binding" }).click();
	await apply.click();
	await expect(page.locator("#configuration-status")).toHaveText("Settings applied");

	await page.evaluate(() => {

		const pad = navigator.getGamepads()[0]!;
		Object.assign(pad.axes, { 2: -0.6 });
		Object.assign(pad.buttons[0], { pressed: true });
		Object.assign(pad.buttons[6], { value: 0.625 });

	});

	const poll = page.getByRole("button", { name: "Poll gamepad once" });
	await poll.click();
	const log = page.getByRole("table", { name: "InputManager events" });
	const steer = log.getByRole("row").filter({ hasText: "p1:RightStick" });
	const brake = log.getByRole("row").filter({ hasText: "p1:LeftTrigger" });
	await expect(steer.last()).toContainText("\"steer\" p1:RightStick x=-0.5000 y=0.0000");
	await expect(brake.last()).toContainText("\"brake\" p1:LeftTrigger value=0.5000");

	await page.evaluate(() => {

		const pad = navigator.getGamepads()[0]!;
		Object.assign(pad.axes, { 2: 0 });
		Object.assign(pad.buttons[6], { value: 0 });

	});

	await poll.click();
	await expect(steer.last()).toContainText("x=0.0000 y=0.0000");
	await expect(brake.last()).toContainText("value=0.0000");
	const analogFilter = page.getByRole("checkbox", { name: "analog", exact: true });
	await analogFilter.uncheck();
	await expect(steer).toHaveCount(0);
	await expect(brake).toHaveCount(0);
	await analogFilter.check();
	await expect(steer).toHaveCount(2);
	await expect(brake).toHaveCount(2);

});

test("inspects wheel deltas and their units", async({ page }) => {

	const surface = page.getByRole("region", { name: "Input test surface" });
	await surface.focus();
	await surface.evaluate(element => {

		element.dispatchEvent(new WheelEvent("wheel", {
			bubbles: true,
			cancelable: true,
			deltaX: 3,
			deltaY: -1.5,
			deltaMode: WheelEvent.DOM_DELTA_LINE
		}));

	});

	const log = page.getByRole("table", { name: "InputManager events" });
	const row = log.getByRole("row").filter({ hasText: "scroll up" });
	await expect(row.getByRole("cell", { name: "wheel", exact: true })).toBeVisible();
	await expect(row).toContainText("Δx=0.00 Δy=-1.50 unit=line");

});

test("clears the event log and returns focus to the input test surface", async({ page }) => {

	const surface = page.getByRole("region", { name: "Input test surface" });
	const log = page.getByRole("table", { name: "InputManager events" });
	await surface.press("Space");
	await expect(log).toContainText("\"confirm\"");

	await page.getByRole("button", { name: "Clear", exact: true }).click();
	await expect(surface).toBeFocused();
	await expect(log.getByRole("row")).toHaveCount(1);

	await page.keyboard.press("Space");
	await expect(log).toContainText("\"confirm\"");

});

test("records a shortcut and tests it after Apply", async({ page }) => {

	await page.getByRole("button", { name: "Add binding", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Add binding" });
	await dialog.getByLabel("Action", { exact: true }).fill("recorded key");
	const shortcut = dialog.getByRole("textbox", { name: "Shortcut", exact: true });

	await dialog.getByRole("button", { name: "Record shortcut" }).click();
	await expect(shortcut).toBeFocused();
	await page.keyboard.down("ControlLeft");
	await page.keyboard.press("KeyJ");
	await page.keyboard.up("ControlLeft");
	await expect(shortcut).toHaveValue("ControlLeft + KeyJ");
	await expect(shortcut).toBeEditable();
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await expect(dialog).toBeHidden();
	await expect(page.locator("#configuration-status")).toHaveText("Unapplied changes");
	await expect(page.getByRole("button", { name: "Export JSON", exact: true })).toBeDisabled();

	const surface = page.getByRole("region", { name: "Input test surface" });
	const log = page.getByRole("table", { name: "InputManager events" });
	await surface.press("Control+KeyJ");
	await expect(log).not.toContainText("\"recorded key\"");
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(page.locator("#configuration-status")).toHaveText("Settings applied");
	await surface.press("KeyJ");
	await expect(log).not.toContainText("\"recorded key\"");
	await surface.press("Control+KeyJ");
	await expect(log).toContainText("\"recorded key\"");

	await page.getByRole("button", { name: "Remove recorded key" }).click();
	await page.getByRole("button", { name: "Discard", exact: true }).click();
	await expect(page.getByRole("button", { name: "Edit recorded key" })).toBeVisible();

});

test("edits context metadata and restores the ordered default list", async({ page }) => {

	await page.getByRole("button", { name: "Add context", exact: true }).click();
	let context = page.getByRole("dialog", { name: "Add context" });
	await context.getByLabel("Context name").fill("vehicle");
	await context.getByRole("combobox", { name: "Context mode" }).selectOption("modal");
	await context.getByRole("button", { name: "Save context" }).click();
	const layer = page.getByRole("combobox", { name: "Layer", exact: true });
	await expect(layer).toHaveValue("vehicle");
	await expect(page.locator("#binding-layer-status")).toContainText("Modal context");

	const list = page.getByRole("combobox", { name: "Binding list", exact: true });
	await list.selectOption("defaults");
	await addPress(page, "accelerate", "KeyW");
	await addPress(page, "brake", "KeyS");
	await page.getByRole("button", { name: "Move brake up" }).click();
	await list.selectOption("current");
	await page.getByRole("button", { name: "Restore defaults", exact: true }).click();
	const actions = page.locator("#binding-rows strong");
	await expect(actions).toHaveText(["brake", "accelerate"]);

	await page.getByRole("button", { name: "Edit context", exact: true }).click();
	context = page.getByRole("dialog", { name: "Edit context" });
	await context.getByLabel("Context name").fill("driving");
	await context.getByRole("combobox", { name: "Context mode" }).selectOption("overlay");
	await context.getByRole("button", { name: "Save context" }).click();
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(layer).toHaveValue("driving");
	await expect(actions).toHaveText(["brake", "accelerate"]);
	await expect(page.locator("#binding-layer-status")).toContainText("Overlay context");
	await page.getByRole("button", { name: "Remove context", exact: true }).click();
	await expect(layer).toHaveValue("");
	await page.getByRole("button", { name: "Discard", exact: true }).click();
	await layer.selectOption("driving");
	await expect(actions).toHaveText(["brake", "accelerate"]);

});

test("validates gesture bounds and records supported pointer buttons", async({ page }) => {

	await page.getByRole("button", { name: "Add binding", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Add binding" });
	await dialog.getByLabel("Action", { exact: true }).fill("precision rotate");
	await dialog.getByRole("combobox", { name: "Kind", exact: true }).selectOption("rotate");
	const minimum = dialog.getByLabel("Minimum contacts");
	await expect(minimum).toHaveAttribute("placeholder", "Default is 2");
	await minimum.fill("3");
	await dialog.getByLabel("Maximum contacts").fill("2");
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await expect(dialog.getByRole("alert")).toContainText("Maximum contacts must be at least the minimum.");
	await minimum.clear();
	await dialog.getByRole("button", { name: "Record held requirements" }).click();
	const held = dialog.getByRole("textbox", { name: "Held requirements" });
	await page.keyboard.down("ShiftLeft");
	await held.click({ button: "middle" });
	await page.keyboard.up("ShiftLeft");
	await expect(held).toHaveValue("ShiftLeft + Middle button");
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await expect(page.locator("#binding-rows")).toContainText("2–2 contacts · hold ShiftLeft + Middle button");
	await page.getByRole("button", { name: "Edit precision rotate" }).click();
	await expect(page.getByRole("dialog", { name: "Edit binding" }).getByLabel("Minimum contacts")).toHaveValue("2");

});

test("records ordered holds and released-step sequences with repeated keys", async({ page }) => {

	await page.getByRole("button", { name: "Add binding", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Add binding" });
	const kind = dialog.getByRole("combobox", { name: "Kind", exact: true });
	await dialog.getByLabel("Action", { exact: true }).fill("combo");
	await kind.selectOption("orderedHold");
	const inputs = dialog.getByRole("textbox", { name: "Ordered inputs" });
	const record = dialog.getByRole("button", { name: "Record ordered inputs" });
	await record.click();
	await page.keyboard.down("KeyV");
	await page.keyboard.down("KeyC");
	await page.keyboard.up("KeyC");
	await page.keyboard.up("KeyV");
	await expect(inputs).toHaveValue("KeyV > KeyC");
	await kind.selectOption("sequence");
	await expect(inputs).toHaveValue("KeyV > KeyC");
	await record.click();
	await page.keyboard.press("KeyV");
	const done = dialog.getByRole("button", { name: "Done", exact: true });
	await expect(done).toBeDisabled();
	await page.keyboard.press("KeyV");
	await page.keyboard.press("KeyC");
	await expect(inputs).toHaveValue("KeyV > KeyV > KeyC");
	await page.keyboard.press("Tab");
	await expect(done).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(inputs).toBeEditable();
	await dialog.getByLabel("Maximum gap (ms)").fill("800");
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await expect(page.locator("#binding-rows")).toContainText("Sequence · KeyV → KeyV → KeyC · 800 ms gap");
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	const surface = page.getByRole("region", { name: "Input test surface" });
	await surface.press("KeyV");
	await surface.press("KeyV");
	await surface.press("KeyC");
	await expect(page.getByRole("table", { name: "InputManager events" })).toContainText("\"combo\"");

	await page.getByRole("button", { name: "Edit combo", exact: true }).click();
	const edit = page.getByRole("dialog", { name: "Edit binding" });
	await edit.getByRole("combobox", { name: "Kind", exact: true }).selectOption("release");
	const shortcut = edit.getByRole("textbox", { name: "Shortcut", exact: true });
	await shortcut.fill("Primary button");
	await edit.getByRole("button", { name: "Save binding" }).click();
	await expect(edit.getByRole("alert")).toContainText("must be a key or gamepad button");
	await shortcut.fill("Escape");
	await edit.getByRole("button", { name: "Record shortcut" }).click();
	await page.keyboard.press("Escape");
	await expect(shortcut).toHaveValue("Escape");
	await edit.getByRole("button", { name: "Save binding" }).click();
	await expect(page.locator("#binding-rows")).toContainText("Release · Escape");

});

test("records a controller chord and supports a namespaced manual live test", async({ page }) => {

	await page.evaluate(() => {

		const buttons = Array.from({ length: 17 }, (_, index) => ({ pressed: index === 0 }));
		const pad = { buttons, index: 0, id: "Test controller", connected: true, mapping: "standard" };
		Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });

	});

	await page.getByText("Device settings", { exact: true }).click();
	await page.getByLabel("Polling rate (Hz)").fill("0");
	await page.getByLabel("Test namespace").fill("p1");
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(page.getByRole("button", { name: "Poll gamepad once" })).toBeVisible();

	await page.getByRole("button", { name: "Add binding", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Add binding" });
	await dialog.getByLabel("Action", { exact: true }).fill("controller action");
	const shortcut = dialog.getByRole("textbox", { name: "Shortcut", exact: true });
	await dialog.getByRole("button", { name: "Record shortcut" }).click();
	await expect(shortcut).toBeFocused();

	await page.evaluate(async() => {

		const [south, east] = navigator.getGamepads()[0]!.buttons;
		Object.assign(south, { pressed: false });
		await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
		Object.assign(south, { pressed: true });
		Object.assign(east, { pressed: true });

	});

	await expect(shortcut).toHaveValue("p1:South + p1:East");
	await dialog.getByRole("button", { name: "Done", exact: true }).click();
	await dialog.getByRole("button", { name: "Save binding" }).click();
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	const poll = page.getByRole("button", { name: "Poll gamepad once" });
	await poll.focus();
	await expect(page.locator("#test-status")).toHaveText("Release the gamepad button");
	await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.buttons[0], { pressed: false }));
	await expect(page.locator("#test-status")).toHaveText("Release the gamepad button");
	await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.buttons[1], { pressed: false }));
	await expect(page.locator("#test-status")).toHaveText("Testing input");

	await page.evaluate(() => {

		const [south, east] = navigator.getGamepads()[0]!.buttons;
		Object.assign(south, { pressed: true });
		Object.assign(east, { pressed: true });

	});

	await poll.click();
	await expect(page.getByRole("table", { name: "InputManager events" })).toContainText("\"controller action\"");

});
