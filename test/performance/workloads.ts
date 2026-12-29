import type { AnalogActionEvent, Binding } from "inpt";
import { GamepadSource, InputManager, InputSettings, KeyboardSource, PointerSource } from "inpt";
import { MockGamepads } from "../support/gamepads.ts";

const bindings: Binding[] = [
	{ action: "press", kind: "press", input: "KeyA" },
	{ action: "hold", kind: "hold", input: "KeyA" },
	{ action: "release", kind: "release", input: "KeyA" },
	{ action: "scroll", kind: "wheel", rotation: "up" },
	{ action: "pan", kind: "wheel", rotation: "right" },
	{ action: "zoom", kind: "pinch" },
	// Use a higher minimum to measure the two-contact pinch separately from rotation.
	{ action: "turn", kind: "rotate", minPointers: 3 },
	{ action: "click", kind: "click", count: 1, exclusive: true },
	{ action: "doubleClick", kind: "click", count: 2 },
	{ action: "p1-move", kind: "analog", input: "p1:LeftStick" },
	{ action: "p2-move", kind: "analog", input: "p2:LeftStick" }
];

const gamepads = new MockGamepads();
gamepads.connect(0);
gamepads.connect(1);

function createSettings(bindingCount: number): InputSettings {

	const settings = new InputSettings();
	const padding = Array.from({ length: bindingCount - bindings.length }, (_, i): Binding => {

		const action = `extra-${i}`;

		switch(i % 4) {

			case 0: return { action, kind: "hold", input: "KeyW", requires: ["Shift"] };
			case 1: return { action, kind: "sequence", inputs: ["KeyW", "KeyS"] };
			case 2: return { action, kind: "press", input: "KeyS" };
			default: return { action, kind: "release", input: "KeyS" };

		}

	});

	const quarter = Math.floor(padding.length / 4);
	settings.bindings.defineContext("overlay1", padding.slice(0, quarter));
	settings.bindings.defineContext("overlay2", padding.slice(quarter, 2 * quarter));
	settings.bindings.set([...padding.slice(2 * quarter), ...bindings]);
	return settings;

}

function createSurface() {

	return document.body.appendChild(document.createElement("div"));

}

function createGamepads() {

	return [
		new GamepadSource({ index: 0, namespace: "p1" }),
		new GamepadSource({ index: 1, namespace: "p2" })
	];

}

function pointer(type: string, id: number, x: number, y: number, pointerType = "touch") {

	return new PointerEvent(type, {
		pointerId: id,
		pointerType,
		clientX: x,
		clientY: y,
		movementX: 1,
		cancelable: true
	});

}

function measure(run: () => void, observations: () => number, eventsPerOperation: number) {

	const iterations = 2000;
	const samples: number[] = [];

	for(let batch = 0; batch < 30; ++batch) {

		const before = observations();
		const start = performance.now();

		for(let i = 0; i < iterations; ++i) {

			run();

		}

		const elapsed = performance.now() - start;

		if(observations() - before !== iterations * eventsPerOperation) {

			throw new Error("The workload emitted an unexpected number of events");

		}

		if(batch >= 5) {

			samples.push(elapsed * 1000 / iterations);

		}

	}

	samples.sort((a, b) => a - b);
	return {
		median: samples[Math.floor(samples.length / 2)],
		p95: samples[Math.ceil(samples.length * 0.95) - 1]
	};

}

function createTraffic(bindingCount: number) {

	const settings = createSettings(bindingCount);
	settings.gamepad.pollingRateHz = 0;
	const domElement = createSurface();
	const controllers = createGamepads();

	const manager = new InputManager({
		domElement,
		settings,
		sources: [new KeyboardSource(), new PointerSource(), ...controllers]
	});

	manager.pushContext("overlay1");
	manager.pushContext("overlay2");

	let observed = 0;
	let axis = 0.3;
	let pointerTime = 0;
	const observe = () => ++observed;
	const observations = () => observed;
	manager.addEventListener("trigger", observe);
	manager.addEventListener("activate", observe);
	manager.addEventListener("deactivate", observe);
	manager.addEventListener("move", observe);
	manager.addEventListener("scale", observe);
	manager.addEventListener("rotate", observe);
	manager.addEventListener("wheel", observe);
	manager.addEventListener("analog", observe);

	const down = new KeyboardEvent("keydown", { code: "KeyA", cancelable: true });
	const up = new KeyboardEvent("keyup", { code: "KeyA", cancelable: true });
	const scroll = new WheelEvent("wheel", { deltaX: 1, deltaY: -1, cancelable: true });
	const mouseMove = pointer("pointermove", 1, 21, 20, "mouse");
	const touchMoves = [pointer("pointermove", 2, 20, 20), pointer("pointermove", 2, 21, 21)];

	return {

		observations,

		key(this: void) {

			domElement.dispatchEvent(down);
			domElement.dispatchEvent(up);

		},

		wheel(this: void) {

			domElement.dispatchEvent(scroll);

		},

		startMouseDrag(this: void) {

			domElement.dispatchEvent(pointer("pointerdown", 1, 20, 20, "mouse"));
			domElement.dispatchEvent(new MouseEvent("mousedown", { button: 0 }));

		},

		mouseMove(this: void) {

			domElement.dispatchEvent(mouseMove);

		},

		startTouches(this: void, from: number, to: number) {

			for(let id = from; id <= to; ++id) {

				domElement.dispatchEvent(pointer("pointerdown", id, 10 * id, 10 * (id % 3)));

			}

		},

		touchMove(this: void) {

			domElement.dispatchEvent(touchMoves[pointerTime++ % 2]);

		},

		poll(this: void) {

			axis = axis === 0.3 ? 0.8 : 0.3;
			gamepads.setAxes(0, axis, 0, 0, 0);
			gamepads.setAxes(1, -axis, 0, 0, 0);
			GamepadSource.updateAll(controllers);

		},

		dispose(this: void) {

			manager.dispose();
			domElement.remove();

		}

	};

}

export function benchmark(bindingCount: number) {

	const {
		key,
		wheel,
		startMouseDrag,
		mouseMove,
		startTouches,
		touchMove,
		poll,
		observations,
		dispose
	} = createTraffic(bindingCount);

	try {

		const keyboard = measure(key, observations, 4);
		const diagonalWheel = measure(wheel, observations, 2);
		const gamepad = measure(poll, observations, 2);
		startMouseDrag();
		const mouse = measure(mouseMove, observations, 1);
		startTouches(2, 3);
		const pinch = measure(touchMove, observations, 2);
		startTouches(4, 6);
		const pinchAndRotate = measure(touchMove, observations, 3);
		return { keyboard, diagonalWheel, gamepad, mouse, pinch, pinchAndRotate };

	} finally {

		dispose();

	}

}

// Keep settings alive across cycles to expose a leaked listener on a long-lived publisher.
const sharedSettings = createSettings(64);
sharedSettings.pointer.multiClickInterval = 60000;

export function cycleManagers(count: number) {

	for(let i = 0; i < count; ++i) {

		const first = createSurface();
		const second = createSurface();
		const controllers = createGamepads();

		const manager = new InputManager({
			domElement: first,
			settings: sharedSettings,
			sources: [new KeyboardSource(), new PointerSource(), ...controllers]
		});

		manager.domElement = second;
		manager.enabled = false;
		manager.enabled = true;
		gamepads.setAxes(0, 0.8, 0, 0, 0);
		GamepadSource.updateAll(controllers);

		const click = new MouseEvent("click", { button: 0, detail: 1, cancelable: true });
		second.dispatchEvent(new MouseEvent("mousedown", { button: 0 }));
		second.dispatchEvent(new MouseEvent("mouseup", { button: 0, bubbles: true }));
		second.dispatchEvent(click);
		second.dispatchEvent(pointer("pointerdown", 2, 20, 20));
		manager.dispose();
		first.remove();
		second.remove();

		if(!click.defaultPrevented) {

			throw new Error("The deferred click workload did not match a binding");

		}

	}

}

export function startSoak() {

	const traffic = createTraffic(256);
	traffic.startTouches(2, 4);

	return (count: number) => {

		for(let i = 0; i < count; ++i) {

			traffic.key();
			traffic.wheel();
			traffic.touchMove();
			traffic.poll();

		}

	};

}

const retainedFrameSources: GamepadSource[] = [];

export function cycleFrameSources(count: number, sample: boolean): void {

	const settings = new InputSettings();
	settings.gamepad.pollingRateHz = 0;
	settings.bindings.bind({ action: "move", kind: "analog", input: "p1:LeftStick" });
	gamepads.setAxes(0, 0.8, 0, 0, 0);

	const getGamepads = navigator.getGamepads.bind(navigator);
	let movement = 0;

	const observe = (event: AnalogActionEvent) => {

		if(typeof event.value !== "number" && event.value.x !== 0) {

			++movement;

		}

	};

	for(let i = 0; i < count; ++i) {

		const frame = document.body.appendChild(document.createElement("iframe"));
		const { contentWindow, contentDocument } = frame;

		if(contentWindow === null || contentDocument === null) {

			throw new Error("Missing iframe window");

		}

		Object.defineProperty(contentWindow.navigator, "getGamepads", { value: getGamepads });
		const source = new GamepadSource({ index: 0, namespace: "p1" });
		const manager = new InputManager({ settings, domElement: contentDocument.body, sources: [source] });
		manager.addEventListener("analog", observe);

		if(sample) {

			source.update();

		}

		manager.dispose();
		source.dispose();
		frame.remove();
		retainedFrameSources.push(source);

	}

	if(movement !== (sample ? count : 0)) {

		throw new Error("The iframe workload emitted an unexpected number of analog events");

	}

}

export function releaseFrameSources(): void {

	retainedFrameSources.length = 0;

}

export const trackedClasses = { InputManager, KeyboardSource, PointerSource, GamepadSource };
