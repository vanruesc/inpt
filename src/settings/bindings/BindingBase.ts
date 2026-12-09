/**
 * Fields shared by every binding.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface BindingBase<TKind extends string = string> {

	/**
	 * Identifies the binding kind and determines which fields it supports.
	 */

	readonly kind: TKind;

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
