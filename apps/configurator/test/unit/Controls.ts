import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PointerButton } from "inpt";
import { formatInputs, parseInputs } from "../../src/Controls.ts";

describe("Configurator binding text", () => {

	it("accepts typed chords and retains repeated ordered steps", () => {

		assert.deepEqual(parseInputs("Ctrl + k + Middle button", "+"), ["Ctrl", "KeyK", PointerButton.AUXILIARY]);
		assert.deepEqual(parseInputs("g > g > 2", ">"), ["KeyG", "KeyG", "Digit2"]);

	});

	it("quotes controls with punctuation in their gamepad namespace", () => {

		const inputs = ["Shift", "p+1>2:South"] as const;

		for(const separator of ["+", ">"] as const) {

			assert.deepEqual(parseInputs(formatInputs(inputs, separator), separator), inputs);

		}

	});

	it("detects malformed combinations and allows optional blank inputs", () => {

		assert.equal(parseInputs("KeyA +", "+"), null);
		assert.equal(parseInputs("KeyA + KeyB", ">"), null);
		assert.equal(parseInputs("\"team:South", "+"), null);
		assert.deepEqual(parseInputs(" ", "+"), []);

	});

});
