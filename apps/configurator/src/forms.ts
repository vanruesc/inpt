/**
 * Creates a button that acts on a draft without submitting its surrounding form.
 *
 * @param label - The button text.
 * @param action - The action to perform on activation.
 * @return The configured button.
 */

export function button(label: string, action: () => void): HTMLButtonElement {

	const element = document.createElement("button");
	element.type = "button";
	element.textContent = label;
	element.addEventListener("click", action);
	return element;

}
