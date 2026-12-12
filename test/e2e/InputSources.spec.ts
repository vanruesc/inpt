import { expect, test } from "./inputManagerFixture.ts";

test("keeps keyboard and pointer listeners off for gamepad-only and empty source lists", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadSource, InputManager } = window.inputFixture;
		const domElement = document.createElement("div");
		domElement.style.touchAction = "pan-x";
		const observed: string[] = [];

		// eslint-disable-next-line @typescript-eslint/unbound-method -- The wrapper uses the original receiver.
		const addEventListener = EventTarget.prototype.addEventListener;

		/**
		 * Records listener types registered during manager construction.
		 */

		EventTarget.prototype.addEventListener = function(this: EventTarget, type, listener, options): void {

			observed.push(type);
			addEventListener.call(this, type, listener, options);

		};

		try {

			const empty = new InputManager({ domElement, sources: [] });
			const emptyListeners = observed.splice(0);
			empty.dispose();

			const manager = new InputManager({ domElement, sources: [new GamepadSource()] });
			const gamepadListeners = observed.filter(type => type !== "visibilitychange");
			const touchAction = domElement.style.touchAction;
			manager.dispose();

			return { emptyListeners, gamepadListeners, touchAction };

		} finally {

			EventTarget.prototype.addEventListener = addEventListener;

		}

	});

	expect(result).toEqual({ emptyListeners: [], gamepadListeners: [], touchAction: "pan-x" });

});

test("notifies custom sources about page visibility before attachment and on changes", async({ page }) => {

	const events = await page.evaluate(() => {

		const { InputManager, InputSource } = window.inputFixture;
		const events: string[] = [];

		class CustomSource extends InputSource {

			override setPageHidden(hidden: boolean): void {

				events.push(hidden ? "hidden" : "visible");

			}

			override attach(): void {

				events.push("attach");

			}

			override detach(): void {

				events.push("detach");

			}

		}

		Object.defineProperty(document, "hidden", { configurable: true, value: true });
		const manager = new InputManager({ sources: [new CustomSource()] });
		manager.addEventListener("reset", () => events.push("reset"));

		Object.defineProperty(document, "hidden", { value: false });
		document.dispatchEvent(new Event("visibilitychange"));
		Object.defineProperty(document, "hidden", { value: true });
		document.dispatchEvent(new Event("visibilitychange"));

		manager.dispose();
		Object.defineProperty(document, "hidden", { value: false });
		document.dispatchEvent(new Event("visibilitychange"));
		return events;

	});

	expect(events).toEqual(["hidden", "attach", "visible", "hidden", "reset", "detach", "reset"]);

});
