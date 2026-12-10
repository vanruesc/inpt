import { Disposable } from "./Disposable.js";
import { SourceInput } from "./SourceInput.js";

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Resolves the JSDoc links in editor hovers.
import type { InputManager } from "./InputManager.js";

/**
 * Receives transitions and clears detached controls for an input source.
 *
 * @internal
 */

export interface InputSourceContext {

	/**
	 * @see {@link InputManager.pressSourceInput}
	 */

	pressSourceInput(input: SourceInput, timeStamp: number, source: symbol): void;

	/**
	 * @see {@link InputManager.releaseSourceInput}
	 */

	releaseSourceInput(input: SourceInput, source: symbol): void;

	/**
	 * @see {@link InputManager.resetSourceInputs}
	 */

	resetSourceInputs(source: symbol, prefix: string, held: ReadonlySet<SourceInput>): void;

}

/**
 * Reports digital controls from one device to an input manager.
 *
 * Create one with {@link InputManager.addInputSource}. Bindings refer to the controls as `namespace:control`.
 *
 * @group Core
 */

export class InputSource implements Disposable {

	/**
	 * Receives control transitions and source resets.
	 */

	private readonly context: InputSourceContext;

	/**
	 * Distinguishes sources that report controls in the same namespace.
	 */

	private readonly id: symbol;

	/**
	 * The namespace and its separating colon.
	 */

	private readonly prefix: `${string}:`;

	/**
	 * The controls physically held by this device, including across manager resets.
	 */

	private held: Set<SourceInput>;

	/**
	 * Whether this source has stopped accepting input.
	 */

	private disposed: boolean;

	/**
	 * Creates a source for the given manager and namespace.
	 *
	 * @param context - The manager operations used by this source.
	 * @param namespace - A nonempty name without colons.
	 * @throws {TypeError} If the namespace is empty or contains a colon.
	 */

	private constructor(context: InputSourceContext, namespace: string) {

		if(namespace.length === 0 || namespace.includes(":")) {

			throw new TypeError("An input source namespace must be nonempty and contain no colons");

		}

		this.context = context;
		this.id = Symbol(namespace);
		this.prefix = `${namespace}:`;
		this.held = new Set();
		this.disposed = false;

	}

	/**
	 * Creates an input source attached to the given context.
	 *
	 * @param context - The manager that will handle this source's transitions.
	 * @param namespace - A nonempty name without colons.
	 * @return The attached input source.
	 * @internal
	 */

	static create(context: InputSourceContext, namespace: string): InputSource {

		return new InputSource(context, namespace);

	}

	/**
	 * Reports a press. Repeated presses while held are ignored, including across a manager reset.
	 *
	 * @param control - The control name within this source's namespace.
	 * @param timeStamp - The press time in milliseconds on the same clock as DOM input events.
	 * @defaultValue `performance.now()`
	 */

	press = (control: string, timeStamp = performance.now()): void => {

		const input: SourceInput = `${this.prefix}${control}`;

		if(!this.disposed && !this.held.has(input)) {

			this.held.add(input);
			this.context.pressSourceInput(input, timeStamp, this.id);

		}

	};

	/**
	 * Reports a physical release. Only the last source releasing a shared control can trigger a release binding.
	 *
	 * @param control - The control name within this source's namespace.
	 */

	release = (control: string): void => {

		const input: SourceInput = `${this.prefix}${control}`;

		if(!this.disposed && this.held.delete(input)) {

			this.context.releaseSourceInput(input, this.id);

		}

	};

	/**
	 * Clears the held set before reset notifications can synchronously report new input.
	 */

	private clear(): void {

		const held = this.held;
		this.held = new Set();
		this.context.resetSourceInputs(this.id, this.prefix, held);

	}

	/**
	 * Clears this source's held controls without firing release bindings.
	 * Use this when a device disconnects. The source can report new input afterward.
	 */

	reset = (): void => {

		if(!this.disposed) {

			this.clear();

		}

	};

	/**
	 * Clears the source as in {@link reset} and stops accepting input from it.
	 */

	dispose = (): void => {

		if(!this.disposed) {

			this.disposed = true;
			this.clear();

		}

	};

}
