import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PointerSettings } from "input-manager";

describe("PointerSettings", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new PointerSettings());

	});

	it("can be copied", () => {

		const object1 = new PointerSettings();
		const object2 = new PointerSettings();
		assert.doesNotThrow(() => object1.copy(object2));

	});

	it("can be cloned", () => {

		const object = new PointerSettings();
		assert.doesNotThrow(() => object.clone());

	});

	it("can be serialized", () => {

		const object = new PointerSettings();
		assert.doesNotThrow(() => JSON.stringify(object));

	});

	it("can be deserialized", () => {

		const object0 = new PointerSettings();
		const object1 = new PointerSettings();

		object1.fromJSON(JSON.stringify(object0));

		// Compare JSON strings to ignore unrelated internal properties.
		assert.equal(JSON.stringify(object0), JSON.stringify(object1));

	});

});
