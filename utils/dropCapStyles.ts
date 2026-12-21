export type DropCapStyleKey =
	| "none"
	| "classic-dropped"
	| "royal-raised"
	| "editorial-boxed"
	| "ornamental-gold";

export interface DropCapPreset {
	key: DropCapStyleKey;
	label: string;
	description: string;
	previewLetter: string;
	inlineCss: string;
}

export const DROP_CAP_PRESETS: DropCapPreset[] = [
	{
		key: "classic-dropped",
		label: "Classic Dropped (3-Line)",
		description: "Traditional novel drop cap floating beside the opening lines",
		previewLetter: "T",
		inlineCss:
			"float: left; font-size: 3.4em; line-height: 0.82; padding-top: 4px; padding-right: 8px; padding-bottom: 2px; font-weight: 700; color: #0f172a; font-family: 'Playfair Display', 'Lora', Georgia, serif;",
	},
	{
		key: "royal-raised",
		label: "Royal Raised Initial",
		description: "Tall classical capital rising gracefully above the first line",
		previewLetter: "W",
		inlineCss:
			"font-size: 2.6em; line-height: 0.7; padding-right: 3px; font-weight: 700; color: #0a3d62; font-family: 'Cinzel', 'Playfair Display', Georgia, serif;",
	},
	{
		key: "editorial-boxed",
		label: "Editorial Framed Box",
		description: "Magazine & essay style framed initial with soft tint",
		previewLetter: "I",
		inlineCss:
			"float: left; font-size: 2.8em; line-height: 0.85; margin: 3px 10px 2px 0; padding: 6px 10px; border: 1px solid #cbd5e1; background-color: #f8fafc; font-weight: 700; color: #0a3d62;",
	},
	{
		key: "ornamental-gold",
		label: "Ornamental Amber Serif",
		description: "Warm literary accent initial ideal for memoirs & devotionals",
		previewLetter: "O",
		inlineCss:
			"float: left; font-size: 3.5em; line-height: 0.82; padding-top: 4px; padding-right: 9px; font-weight: 700; color: #b45309; font-family: 'Cormorant Garamond', 'Playfair Display', Georgia, serif;",
	},
	{
		key: "none",
		label: "None (Remove Drop Cap)",
		description: "Restore normal first-letter formatting",
		previewLetter: "A",
		inlineCss: "",
	},
];

/**
 * Unwraps any existing <span data-drop-cap="..."> inside a paragraph back into plain text.
 */
export function unwrapDropCapInParagraph(paragraphEl: HTMLElement): void {
	paragraphEl.querySelectorAll<HTMLElement>("[data-drop-cap]").forEach((span) => {
		const textNode = document.createTextNode(span.textContent || "");
		span.replaceWith(textNode);
	});
	paragraphEl.normalize();
}

/**
 * Wraps the first visible alphabetic/numeric character of a paragraph element
 * in a styled <span data-drop-cap="..."> and resets first-line indent so it aligns cleanly.
 */
export function applyDropCapToParagraphElement(
	paragraphEl: HTMLElement,
	styleKey: DropCapStyleKey
): boolean {
	unwrapDropCapInParagraph(paragraphEl);

	if (styleKey === "none") {
		paragraphEl.removeAttribute("data-has-drop-cap");
		return true;
	}

	const preset = DROP_CAP_PRESETS.find((p) => p.key === styleKey);
	if (!preset) return false;

	const doc = paragraphEl.ownerDocument;
	const walker = doc.createTreeWalker(paragraphEl, NodeFilter.SHOW_TEXT);
	let textNode = walker.nextNode() as Text | null;

	while (textNode) {
		const raw = textNode.textContent || "";
		const match = raw.match(/\S/); // Find first non-whitespace character
		if (match && match.index !== undefined) {
			const charIdx = match.index;
			const targetText =
				charIdx === 0 ? textNode : textNode.splitText(charIdx);
			if (targetText.length > 1) {
				targetText.splitText(1);
			}

			const dropSpan = doc.createElement("span");
			dropSpan.setAttribute("data-drop-cap", styleKey);
			dropSpan.style.cssText = preset.inlineCss;
			targetText.parentNode?.insertBefore(dropSpan, targetText);
			dropSpan.appendChild(targetText);

			// Professional typesetting rule: drop-capped paragraphs never have a first-line indent
			paragraphEl.style.textIndent = "0px";
			paragraphEl.setAttribute("data-has-drop-cap", styleKey);
			return true;
		}
		textNode = walker.nextNode() as Text | null;
	}

	return false;
}

/**
 * Applies a DropCapStyleKey to the paragraph where the user's cursor is currently placed.
 */
export function applyDropCapToSelection(
	pageEl: HTMLElement,
	styleKey: DropCapStyleKey
): boolean {
	const selection = window.getSelection();
	if (!pageEl || !selection || selection.rangeCount === 0) return false;

	pageEl.focus({ preventScroll: true });

	const anchorNode = selection.anchorNode;
	const anchorEl =
		anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement;
	let paragraph = anchorEl?.closest("p, div") as HTMLElement | null;

	if (!paragraph || paragraph === pageEl) {
		document.execCommand("formatBlock", false, "p");
		const updatedAnchor = window.getSelection()?.anchorNode;
		const updatedEl =
			updatedAnchor instanceof HTMLElement
				? updatedAnchor
				: updatedAnchor?.parentElement;
		paragraph = updatedEl?.closest("p") as HTMLElement | null;
	}

	if (!paragraph || paragraph === pageEl) return false;
	return applyDropCapToParagraphElement(paragraph, styleKey);
}

/**
 * Scans the entire manuscript HTML, detects every Chapter / Act / Article opening
 * (including the very start of the book), and applies the selected Drop Cap style
 * to the first body paragraph following each chapter opening.
 */
export function applyDropCapToAllChapters(
	fullHtml: string,
	styleKey: DropCapStyleKey
): string {
	if (typeof DOMParser === "undefined" || !fullHtml) return fullHtml;

	const parser = new DOMParser();
	const doc = parser.parseFromString(`<div>${fullHtml}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return fullHtml;

	// If removing drop caps across the entire document, unwrap all and return
	if (styleKey === "none") {
		root.querySelectorAll<HTMLElement>("p, div").forEach((el) => {
			unwrapDropCapInParagraph(el);
			el.removeAttribute("data-has-drop-cap");
		});
		return root.innerHTML;
	}

	let awaitingChapterLeadParagraph = true;

	Array.from(root.children).forEach((child) => {
		const el = child as HTMLElement;
		const tag = el.tagName;

		// Skip TOC section at the front
		if (el.dataset?.tocBlock === "true" || tag === "SECTION") {
			return;
		}

		// Any Chapter / Act / Article header marks the next body paragraph for a Drop Cap
		if (
			tag === "HEADER" ||
			tag === "H1" ||
			el.dataset?.chapterBlock === "true" ||
			el.dataset?.chapterHeading === "true"
		) {
			awaitingChapterLeadParagraph = true;
			return;
		}

		// Skip non-body structural blocks (images, tables, lists, dividers, stage directions)
		if (
			["FIGURE", "IMG", "TABLE", "UL", "OL", "HR", "BLOCKQUOTE"].includes(tag) ||
			el.querySelector("img, figure, table")
		) {
			return;
		}

		if (tag === "P" || tag === "DIV") {
			const text = (el.textContent || "").trim();
			// Skip short bracketed stage directions like "[Setting: ...]"
			if (!text || (text.startsWith("[") && text.endsWith("]"))) {
				return;
			}

			if (awaitingChapterLeadParagraph) {
				applyDropCapToParagraphElement(el, styleKey);
				awaitingChapterLeadParagraph = false;
			}
		}
	});

	return root.innerHTML;
}
