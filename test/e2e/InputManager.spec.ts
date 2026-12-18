import { PointerButton } from "inpt";
import { expect, setBindings, test } from "./inputManagerFixture.ts";

test("switches drag actions with either Ctrl key and tracks movement outside the surface", async({ page }) => {

	await setBindings(page, [
		{ action: "move", kind: "hold", input: PointerButton.MAIN },
		{ action: "resize", kind: "hold", input: PointerButton.MAIN, requires: ["Ctrl"] }
	]);
	await page.locator("#surface").focus();

	await page.mouse.move(40, 40);
	await page.mouse.down();
	await page.keyboard.down("ControlLeft");
	await page.keyboard.down("ControlRight");
	await page.keyboard.up("ControlLeft");
	await page.mouse.move(240, 40);

	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move",
		"deactivate:move",
		"activate:resize"
	]);

	await page.keyboard.up("ControlRight");
	await page.mouse.up();
	await page.mouse.move(40, 40);
	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);

	await page.keyboard.down("ControlRight");
	await page.mouse.click(40, 40);
	await page.keyboard.up("ControlRight");

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move",
		"deactivate:move",
		"activate:resize",
		"deactivate:resize",
		"activate:move",
		"deactivate:move",
		"activate:resize",
		"deactivate:resize"
	]);

});

test("consumes only a fresh shortcut press with its modifier held", async({ page }) => {

	await setBindings(page, [
		{ action: "save", kind: "press", input: "KeyS", requires: ["Ctrl"] }
	]);
	await page.locator("#surface").focus();

	await page.keyboard.down("KeyS");
	await page.keyboard.down("ControlLeft");
	await page.keyboard.down("KeyS");
	await page.keyboard.up("KeyS");
	await page.keyboard.press("KeyS");
	await page.keyboard.up("ControlLeft");

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:save"]);
	expect(await page.evaluate(() => window.inputFixture.keydownPrevented)).toEqual([false, false, false, true]);

});

test("keeps keyboard input within the surface and clears holds when focus leaves", async({ page }) => {

	await setBindings(page, [
		{ action: "hold", kind: "hold", input: "KeyA" },
		{ action: "release", kind: "release", input: "KeyA" }
	]);
	const surface = page.locator("#surface");
	await surface.evaluate(element => {

		const child = document.createElement("button");
		child.textContent = "Inside";
		element.append(child);
		element.after(document.createElement("input"));

	});

	await surface.focus();
	await page.keyboard.down("KeyA");
	await surface.getByRole("button", { name: "Inside" }).focus();
	await page.keyboard.up("KeyA");
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:hold", "deactivate:hold", "trigger:release"
	]);

	await page.keyboard.down("KeyA");
	const editor = page.getByRole("textbox");
	await editor.focus();
	await page.keyboard.up("KeyA");
	await page.keyboard.type("a");
	await expect(editor).toHaveValue("a");
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:hold", "deactivate:hold", "trigger:release", "activate:hold", "deactivate:hold", "reset"
	]);

});

test("matches both wheel axes and consumes the event when either matches", async({ page }) => {

	await setBindings(page, [
		{ action: "zoom", kind: "wheel", rotation: "up" },
		{ action: "horizontal", kind: "wheel", rotation: "right" }
	]);

	await page.mouse.move(40, 40);
	await page.mouse.wheel(0, -10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true]);

	await page.mouse.wheel(20, 10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true]);

	await page.mouse.wheel(20, -10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true, true]);

	await page.mouse.wheel(-20, 10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true, true, false]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"trigger:zoom",
		"trigger:horizontal",
		"trigger:zoom",
		"trigger:horizontal"
	]);

});

test("uses the browser's click counts for single and double click bindings", async({ page }) => {

	await setBindings(page, [
		{ action: "single", kind: "click" },
		{ action: "double", kind: "click", count: 2 }
	]);

	await page.locator("#surface").dblclick();

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:single", "trigger:double"]);

});
