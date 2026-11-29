/**
 * An input state tracker.
 *
 * @group Core
 * @internal
 */

export class InputState {

	/**
	 * ?
	 */

	readonly sth: number;

	/**
	 * Constructs a new input state.
	 */

	constructor() {

		this.sth = 0;

	}

/*

oh boy

keep track of inputs
each tracked input is either a Key or a pointer button
each tracked input is assigned an incremental index for input sequence matching
matching happens on each new input and considers the entire input state

bindings -> tree structure
nodes with single input values or arrays of inputs:

	Alt (initial key stroke
		KeyX (depends on previous)
			KeyC (depends on previous)
				Pointerbutton.MAIN (finally, when the button is pressed there's a match)
	[Ctrl, KeyX, KeyC] (order doesn't matter)

input state needs to use the bindings to test for matches
	it constructs InputSequences `input` and uses bindings.match(input)
		bindings then use that information to perform tree walk
		if the input is order-independent, the whole input is compared to the first level nodes
		if it's order-dependent, the first part of the input is compared to the first level nodes, the second to the next level, etc.
		the bound action that is at the end of the sequence is then returned
	after finding an action, the input state tracks it together with the InputSequence
	when an input is released, all tracked action inputs are checked and those that are affected will be deactivated and removed
	if the input is then pressed again, the matching occurs as before and the action is returned and tracked again

double/triple/... click/tap = mousevent.detail

*/

}
