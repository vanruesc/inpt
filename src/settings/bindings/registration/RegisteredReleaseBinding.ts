import { RegisteredBinding } from "./RegisteredBinding.js";
import type { ReleaseBinding } from "../ReleaseBinding.js";

/**
 * A release binding with normalized held requirements.
 *
 * @internal
 */

export class RegisteredReleaseBinding extends RegisteredBinding {

	/**
	 * Prepares a release declaration for matching.
	 *
	 * @param binding - The release declaration.
	 */

	constructor(binding: ReleaseBinding) {

		const { action, kind, input, priority } = binding;
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, input, requires, priority });

	}

}
