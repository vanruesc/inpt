import type { Binding } from "inpt";
import { InputManager, PointerButton } from "inpt";
import { Pane } from "tweakpane";

window.addEventListener("load", () => {

	document.querySelector(".loading")?.classList.add("hidden");

	// Box

	const box = document.querySelector<HTMLElement>(".box")!;

	const position = { x: 0, y: 0 };
	const size = { x: box.offsetWidth, y: box.offsetHeight };

	const actions = new Set<string>();
	let zoom = 1;
	let angle = 0;

	function translate(deltaX = 0, deltaY = 0) {

		const boxHalfWidth = box.offsetWidth * zoom / 2;
		const boxHalfHeight = box.offsetHeight * zoom / 2;
		const containerHalfWidth = container.offsetWidth / 2;
		const containerHalfHeight = container.offsetHeight / 2;
		const maxX = Math.max(0, containerHalfWidth - boxHalfWidth);
		const maxY = Math.max(0, containerHalfHeight - boxHalfHeight);
		const minX = -maxX;
		const minY = -maxY;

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

	/**
	 * Scales the box by a factor within the demo's zoom range.
	 */

	function scaleBox(factor: number): void {

		zoom = Math.min(Math.max(zoom * factor, 0.25), 4);
		box.style.scale = String(zoom);

	}

	/**
	 * Restores the box's default position, size, scale, and rotation.
	 */

	function resetTransform(): void {

		box.removeAttribute("style");
		position.x = 0;
		position.y = 0;
		size.x = box.offsetWidth;
		size.y = box.offsetHeight;
		zoom = 1;
		angle = 0;

	}

	// InputManager

	const container = document.querySelector<HTMLElement>(".viewport")!;

	// Focus the viewport before a matching pointer binding can prevent the browser's default focus.
	container.addEventListener("pointerdown", () => container.focus({ preventScroll: true }));
	const inputManager = new InputManager({ domElement: container });
	const settings = inputManager.settings;
	settings.pointer.setLockBehavior(PointerButton.MAIN, "none");

	const bindings: Binding[] = [
		{ action: "red", kind: "press", input: "KeyR" },
		{ action: "green", kind: "press", input: "KeyG" },
		{ action: "blue", kind: "press", input: "KeyB" },
		{ action: "move", kind: "hold", input: PointerButton.MAIN },
		{ action: "resize", kind: "hold", input: PointerButton.MAIN, requires: ["Ctrl"] },
		{ action: "zoom", kind: "pinch" },
		{ action: "zoom", kind: "wheel", rotation: "up" },
		{ action: "zoom", kind: "wheel", rotation: "down" },
		{ action: "rotate", kind: "rotate" },
		{ action: "reset", kind: "click", count: 2 },
		{ action: "reset", kind: "tap", pointers: 2 },
		{ action: "reset", kind: "sequence", inputs: ["KeyX", "KeyX"] }
	];
	settings.bindings.set(bindings);

	const bindingCode = document.querySelector<HTMLElement>(".binding-code code")!;
	bindingCode.textContent = `settings.bindings.set(${JSON.stringify(bindings, null, 2)});`;

	inputManager.addEventListener("activate", ({ action }) => actions.add(action));
	inputManager.addEventListener("deactivate", ({ action }) => actions.delete(action));

	inputManager.addEventListener("trigger", ({ action }) => {

		if(action === "reset") {

			resetTransform();

		}

		box.classList.remove("red", "green", "blue");
		box.classList.add(action === "reset" ? "blue" : action);

	});

	inputManager.addEventListener("scale", ({ action, scale }) => {

		if(action === "zoom") {

			scaleBox(scale);

		}

	});

	inputManager.addEventListener("wheel", ({ action, deltaY }) => {

		if(action === "zoom") {

			scaleBox(deltaY < 0 ? 1.1 : 1 / 1.1);

		}

	});

	inputManager.addEventListener("rotate", ({ action, rotation }) => {

		if(action === "rotate") {

			angle += rotation;
			box.style.rotate = `${angle}rad`;

		}

	});

	inputManager.addEventListener("move", (event) => {

		if(actions.has("move")) {

			translate(event.deltaX, event.deltaY);

		}

		if(actions.has("resize")) {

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

	pane.addButton({ title: "Open configurator" }).on("click", () => {

		window.location.assign("https://vanruesc.github.io/inpt/configurator/");

	});

});
