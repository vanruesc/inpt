import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Bindings, PointerButton } from "inpt";
import type { Input } from "inpt";

describe("Bindings", () => {

	it("updates or unbinds matching chords regardless of requirement order", () => {

		const bindings = new Bindings();
		const requires: Input[] = ["Ctrl", PointerButton.MAIN, "Shift"];
		const input = { type: "chord", primary: "KeyA", requires } as const;

		bindings.bind(input, "first");
		bindings.bind(input, "second");
		requires.reverse();
		bindings.bind(input, "first", 2);

		assert.deepEqual(bindings.toJSON().current.map(({ action, priority }) => [action, priority]), [
			["first", 2], ["second", 0]
		]);

		assert.equal(bindings.unbind(input, "second"), true);
		assert.equal(bindings.unbind(input, "second"), false);
		assert.deepEqual(bindings.toJSON().current.map(({ action }) => action), ["first"]);

	});

	it("keeps defaults and clones independent from edits and exported data", () => {

		const bindings = new Bindings();
		const input = { type: "input", input: "KeyA" } as const;
		bindings.bind(input, "default").useCurrentBindingsAsDefault();

		const clone = bindings.clone();
		const serialized = bindings.toJSON();
		Reflect.set(serialized.current[0], "action", "external");

		bindings.unbind(input);
		bindings.bind(input, "current");
		bindings.applyDefault();

		assert.deepEqual(bindings.toJSON(), clone.toJSON());
		assert.deepEqual(bindings.toJSON().current.map(({ action }) => action), ["default"]);

	});

});
