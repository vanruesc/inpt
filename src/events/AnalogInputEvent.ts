import type { Event } from "synthetic-event";
import type { AnalogSample } from "./AnalogSample.js";

/**
 * A normalized analog sample from an input source.
 *
 * @group Events
 */

export interface AnalogInputEvent extends Event<"analog">, AnalogSample {}
