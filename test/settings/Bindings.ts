import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Bindings } from "input-manager";

describe("Bindings", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new Bindings());

	});

	it("can be copied", () => {

		const object1 = new Bindings();
		const object2 = new Bindings();
		assert.doesNotThrow(() => object1.copy(object2));

	});

	it("can be cloned", () => {

		const object = new Bindings();
		assert.doesNotThrow(() => object.clone());

	});

	it("can be serialized", () => {

		const object = new Bindings();
		assert.doesNotThrow(() => JSON.stringify(object));

	});

	it("can be deserialized", () => {

		const object0 = new Bindings();
		const object1 = new Bindings();

		object1.fromJSON(JSON.stringify(object0));

		// Compare JSON strings to ignore unrelated internal properties.
		assert.equal(JSON.stringify(object0), JSON.stringify(object1));

	});

	it("can set bindings", () => {

		const object = new Bindings();
		assert.doesNotThrow(() => object.set("KeyA", "test"));
		assert.ok(object.has("KeyA"));

	});

	it("can remove bindings", () => {

		const object = new Bindings();
		assert.doesNotThrow(() => object.set("KeyA", "test"));
		assert.doesNotThrow(() => object.delete("KeyA"));
		assert.ok(!object.has("KeyA"));

	});

	it("can match bindings", () => {

		const object = new Bindings();
		assert.doesNotThrow(() => object.set("KeyA", "test"));
		assert.notEqual(object.match("KeyA"), undefined);
		assert.equal(object.match("KeyA")!.length, 1);
		assert.equal(object.match("KeyA")![0], "test");

	});

});
