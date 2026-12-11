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

	it("exports independent copies of held requirements and ordered inputs", () => {

		const bindings = new Bindings().set([
			{ action: "hold", kind: "hold", input: "KeyA", requires: ["Ctrl"] },
			{ action: "sequence", kind: "sequence", inputs: ["KeyG", "KeyG"] }
		]);

		const { current: [hold, sequence] } = bindings.toJSON();

		assert.ok(hold.kind === "hold" && hold.requires !== undefined);
		assert.ok(sequence.kind === "sequence");
		Reflect.set(hold.requires, 0, "Shift");
		Reflect.set(sequence.inputs, 0, "KeyZ");

		assert.deepEqual(bindings.toJSON().current, [
			{ action: "hold", kind: "hold", input: "KeyA", requires: ["Ctrl"], priority: 0 },
			{ action: "sequence", kind: "sequence", inputs: ["KeyG", "KeyG"], maxGap: 1000, priority: 0 }
		]);

	});

	it("rejects object prototype names as binding kinds", () => {

		const bindings = new Bindings();

		for(const kind of ["constructor", "toString", "__proto__"]) {

			const json = JSON.stringify({ current: [{ action: "invalid", kind }], defaults: [] });
			assert.throws(() => bindings.fromJSON(json), { name: "TypeError", message: "Invalid binding kind" });

		}

	});

	it("rejects legacy wheel rotations without replacing current bindings or defaults", () => {

		const bindings = new Bindings().bind({ action: "pan", kind: "wheel", rotation: "left" });
		bindings.useCurrentBindingsAsDefault();

		const before = bindings.toJSON();
		const json = JSON.stringify({
			current: [],
			defaults: [{ action: "old", kind: "wheel", rotation: "-x" }]
		});

		assert.throws(() => bindings.fromJSON(json), { name: "TypeError", message: "Invalid wheel rotation" });
		assert.deepEqual(bindings.toJSON(), before);

	});

});
