/**
 * The action and priority shared by every binding kind.
 *
 * @group Settings
 */

export interface BindingBase {

	/**
	 * The action name.
	 */

	readonly action: string;

	/**
	 * Higher priorities match first.
	 *
	 * @defaultValue 0
	 */

	readonly priority?: number;

}
