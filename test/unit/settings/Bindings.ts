import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Bindings, PointerButton } from "inpt";
import type { Input } from "inpt";

describe("Bindings", () => {

	it("updates or unbinds matching chords regardless of requirement order", () => {

		const bindings = new Bindings();
		const requires: Input[] = ["Ctrl", PointerButton.MAIN, "Shift"];
		const input = { kind: "hold", input: "KeyA", requires } as const;
		let changes = 0;
		bindings.addEventListener("change", () => ++changes);

		bindings.bind({ action: "first", ...input });
		bindings.bind({ action: "second", ...input });
		requires.reverse();
		const first = { action: "first", ...input, priority: 2 };
		bindings.bind(first).bind(first);

		assert.deepEqual(bindings.toJSON().current.map(({ action, priority }) => [action, priority]), [
			["first", 2],
			["second", 0]
		]);

		assert.equal(bindings.unbind({ action: "second", ...input, priority: 5 }), true);
		assert.equal(bindings.unbind({ action: "second", ...input }), false);
		assert.deepEqual(bindings.toJSON().current.map(({ action }) => action), ["first"]);
		assert.equal(changes, 4);

	});

	it("keeps defaults and clones independent from edits and exported data", () => {

		const bindings = new Bindings();
		const binding = { action: "default", kind: "hold", input: "KeyA" } as const;
		bindings.bind(binding).useCurrentBindingsAsDefault();

		const clone = bindings.clone();
		const serialized = bindings.toJSON();
		Reflect.set(serialized.current[0], "action", "external");

		bindings.unbind(binding);
		bindings.bind({ ...binding, action: "current" });
		bindings.applyDefault();

		assert.deepEqual(bindings.toJSON(), clone.toJSON());
		assert.deepEqual(bindings.toJSON().current.map(({ action }) => action), ["default"]);

	});

});
