import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputSettings } from "input-manager";

describe("InputSettings", () => {

	it("can be instantiated", () => {

		assert.doesNotThrow(() => new InputSettings());

	});

	it("can be copied", () => {

		const object1 = new InputSettings();
		const object2 = new InputSettings();
		assert.doesNotThrow(() => object1.copy(object2));

	});

	it("can be cloned", () => {

		const object = new InputSettings();
		assert.doesNotThrow(() => object.clone());

	});

	it("can be serialized", () => {

		const object = new InputSettings();
		assert.doesNotThrow(() => JSON.stringify(object));

	});

	it("can be deserialized", () => {

		const object0 = new InputSettings();
		const object1 = new InputSettings();

		object1.fromJSON(JSON.stringify(object0));

		// Compare JSON strings to ignore unrelated internal properties.
		assert.equal(JSON.stringify(object0), JSON.stringify(object1));

	});

});
