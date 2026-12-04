import assert from "node:assert/strict";

/**
 * Asserts that a value is present and approximately equal to the expected value.
 *
 * @param actual - The measured value.
 * @param expected - The expected value.
 */

export function closeTo(actual: number | undefined, expected: number): void {

	assert.ok(actual !== undefined && Math.abs(actual - expected) < 1e-10, `${actual} should be near ${expected}`);

}
