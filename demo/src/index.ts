import { Input, InputManager, PointerButton } from "input-manager";
import { Pane } from "tweakpane";

window.addEventListener("load", () => {

	document.querySelector(".loading")?.classList.add("hidden");

	// InputManager

	const domElement = document.querySelector<HTMLElement>("viewport")!;
	const inputManager = new InputManager({ domElement });
	const settings = inputManager.settings;
	settings.pointer.setLockBehavior(PointerButton.MAIN, "none");

	settings.keyBindings.set("KeyW", "move-up");
	settings.keyBindings.set("KeyA", "move-left");
	settings.keyBindings.set("KeyS", "move-down");
	settings.keyBindings.set("KeyD", "move-right");

	settings.pointerBindings.set(new Input(PointerButton.MAIN, { modifiers: ["Ctrl"] }), "move");

	inputManager.addEventListener("activate", (event) => {

		console.log(event);

	});

	// Settings

	const params = {
		behaviorMain: settings.pointer.getLockBehavior(PointerButton.MAIN),
		behaviorSecondary: settings.pointer.getLockBehavior(PointerButton.SECONDARY)
	};

	const pane = new Pane({
		title: "Settings",
		container: domElement.querySelector<HTMLElement>(".tp")!,
		expanded: domElement.clientWidth >= 800
	});

	const pointerLockBehaviorOptions = {
		"none": "none",
		"lock": "lock",
		"lock-hold": "lock-hold"
	};

	let folder = pane.addFolder({ title: "Pointer" });
	folder.addBinding(params, "behaviorMain", { options: pointerLockBehaviorOptions })
		.on("change", (e) => settings.pointer.setLockBehavior(PointerButton.MAIN, e.value));
	folder.addBinding(params, "behaviorSecondary", { options: pointerLockBehaviorOptions })
		.on("change", (e) => settings.pointer.setLockBehavior(PointerButton.SECONDARY, e.value));

	folder = pane.addFolder({ title: "Sensitivity" });
	folder.addBinding(settings.pointer, "sensitivityX", { min: 0.1, max: 3.0, step: 0.01 });
	folder.addBinding(settings.pointer, "sensitivityY", { min: 0.1, max: 3.0, step: 0.01 });

	pane.addButton({ title: "save as JSON" }).on("click", () => {

		const settingsURL = URL.createObjectURL(settings.toBlob());
		const a = document.createElement("a");
		a.setAttribute("href", settingsURL);
		a.setAttribute("download", "spatial-controls.json");
		a.click();
		URL.revokeObjectURL(settingsURL);

	});

});
