/**
 * Progress through a released-step sequence.
 *
 * @internal
 */

export interface SequenceProgress {

	/**
	 * The index of the last matched step in the sequence.
	 */

	step: number;

	/**
	 * The press index assigned to the last matched step.
	 */

	pressIndex: number;

	/**
	 * The attachments that supplied the matched presses, including released steps.
	 */

	readonly sources: Set<number>;

	/**
	 * The timestamp of the last matched press, in milliseconds.
	 */

	timeStamp: number;

}
