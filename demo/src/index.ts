import { InputManager, PointerButton } from "inpt";
import { Pane } from "tweakpane";

window.addEventListener("load", () => {

	document.querySelector(".loading")?.classList.add("hidden");

	// Box

	const box = document.querySelector<HTMLElement>(".box")!;

	const position = { x: 0, y: 0 };
	const size = { x: box.offsetWidth, y: box.offsetHeight };

	let moving = false;
	let resizing = false;

	function translate(deltaX = 0, deltaY = 0) {

		const boxHalfWidth = box.offsetWidth / 2;
		const boxHalfHeight = box.offsetHeight / 2;
		const containerHalfWidth = container.offsetWidth / 2;
		const containerHalfHeight = container.offsetHeight / 2;
		const minX = boxHalfWidth - containerHalfWidth;
		const minY = boxHalfHeight - containerHalfHeight;
		const maxX = containerHalfWidth - boxHalfWidth;
		const maxY = containerHalfHeight - boxHalfHeight;

		position.x = Math.min(Math.max(position.x + deltaX, minX), maxX);
		position.y = Math.min(Math.max(position.y + deltaY, minY), maxY);

		box.style.translate = `${position.x}px ${position.y}px`;

	}

	function resize(deltaX = 0, deltaY = 0) {

		size.x = Math.min(Math.max(size.x + deltaX, 1), 500);
		size.y = Math.min(Math.max(size.y + deltaY, 1), 500);

		box.style.width = `${size.x}px`;
		box.style.height = `${size.y}px`;

	}

	// InputManager

	const container = document.querySelector<HTMLElement>(".viewport")!;
	const inputManager = new InputManager({ domElement: container });
	const settings = inputManager.settings;
	settings.pointer.setLockBehavior(PointerButton.MAIN, "none");

	settings.bindings.set([
		{ input: { type: "trigger", event: "press", input: "KeyR" }, action: "red" },
		{ input: { type: "trigger", event: "press", input: "KeyG" }, action: "green" },
		{ input: { type: "trigger", event: "press", input: "KeyB" }, action: "blue" },
		{ input: { type: "input", input: PointerButton.MAIN }, action: "move" },
		{ input: { type: "chord", primary: PointerButton.MAIN, requires: ["Ctrl"] }, action: "resize" }
	]);

	inputManager.addEventListener("activate", (event) => {

		switch(event.action) {

			case "move":
				moving = true;
				break;

			case "resize":
				resizing = true;
				break;

		}

	});

	inputManager.addEventListener("deactivate", (event) => {

		switch(event.action) {

			case "move":
				moving = false;
				break;

			case "resize":
				resizing = false;
				break;

		}

	});

	inputManager.addEventListener("trigger", (event) => {

		box.classList.remove("red", "green", "blue");
		box.classList.add(event.action);

	});

	inputManager.addEventListener("move", (event) => {

		if(moving) {

			translate(event.deltaX, event.deltaY);

		}

		if(resizing) {

			resize(event.deltaX, event.deltaY);

		}

	});

	// Settings

	const params = {
		behavior: {
			main: settings.pointer.getLockBehavior(PointerButton.MAIN),
			secondary: settings.pointer.getLockBehavior(PointerButton.SECONDARY),
			auxiliary: settings.pointer.getLockBehavior(PointerButton.AUXILIARY)
		}
	};

	const pane = new Pane({
		title: "Settings",
		container: document.querySelector<HTMLElement>(".tp")!,
		expanded: container.clientWidth >= 800
	});

	const pointerLockBehaviorOptions = {
		"none": "none",
		"lock": "lock",
		"lock-hold": "lock-hold"
	};

	const folder = pane.addFolder({ title: "Pointer" });
	let subfolder = folder.addFolder({ title: "Lock Behavior" });
	subfolder.addBinding(params.behavior, "main", { options: pointerLockBehaviorOptions })
		.on("change", (e) => settings.pointer.setLockBehavior(PointerButton.MAIN, e.value));
	subfolder.addBinding(params.behavior, "secondary", { options: pointerLockBehaviorOptions })
		.on("change", (e) => settings.pointer.setLockBehavior(PointerButton.SECONDARY, e.value));
	subfolder.addBinding(params.behavior, "auxiliary", { options: pointerLockBehaviorOptions })
		.on("change", (e) => settings.pointer.setLockBehavior(PointerButton.AUXILIARY, e.value));

	subfolder = folder.addFolder({ title: "Sensitivity" });
	subfolder.addBinding(settings.pointer, "sensitivityX", { min: 0.0, max: 2.0, step: 0.01 });
	subfolder.addBinding(settings.pointer, "sensitivityY", { min: 0.0, max: 2.0, step: 0.01 });

	pane.addButton({ title: "save as JSON" }).on("click", () => {

		const settingsURL = URL.createObjectURL(settings.toBlob());
		const a = document.createElement("a");
		a.setAttribute("href", settingsURL);
		a.setAttribute("download", "inpt.json");
		a.click();
		URL.revokeObjectURL(settingsURL);

	});

});
