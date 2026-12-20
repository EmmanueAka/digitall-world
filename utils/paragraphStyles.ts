export type ParagraphStyleKey =
	| "normal"
	| "fiction-indent"
	| "modern-block"
	| "hanging-indent"
	| "literary-quote"
	| "epigraph"
	| "callout-box"
	| "chapter-lead";

export interface ParagraphStylePreset {
	key: ParagraphStyleKey;
	label: string;
	description: string;
	badge?: string;
	applyCss: (el: HTMLElement) => void;
}

export const PARAGRAPH_STYLE_PRESETS: ParagraphStylePreset[] = [
	{
		key: "normal",
		label: "Normal Body",
		description: "Standard flush-left paragraph with balanced spacing",
		applyCss: (el) => {
			el.style.textIndent = "";
			el.style.marginLeft = "";
			el.style.marginRight = "";
			el.style.marginBottom = "10px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "";
			el.style.fontSize = "";
			el.style.color = "";
		},
	},
	{
		key: "fiction-indent",
		label: "Novel First-Line Indent",
		description: "Classic book typesetting: 1.75em first-line indent, tight spacing",
		badge: "Book",
		applyCss: (el) => {
			el.style.textIndent = "1.75em";
			el.style.marginLeft = "";
			el.style.marginRight = "";
			el.style.marginBottom = "4px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "";
		},
	},
	{
		key: "chapter-lead",
		label: "Opening Paragraph",
		description: "Flush-left first paragraph after a chapter or scene break",
		applyCss: (el) => {
			el.style.textIndent = "0px";
			el.style.marginLeft = "";
			el.style.marginRight = "";
			el.style.marginBottom = "12px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "";
		},
	},
	{
		key: "modern-block",
		label: "Non-Fiction Block",
		description: "Clean flush-left paragraph with generous 14px bottom gap",
		badge: "KDP",
		applyCss: (el) => {
			el.style.textIndent = "0px";
			el.style.marginLeft = "";
			el.style.marginRight = "";
			el.style.marginBottom = "14px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "";
		},
	},
	{
		key: "hanging-indent",
		label: "Hanging Indent (Reference)",
		description: "First line flush left, wrapped lines indented (APA/Chicago)",
		applyCss: (el) => {
			el.style.textIndent = "-1.75em";
			el.style.marginLeft = "1.75em";
			el.style.marginRight = "";
			el.style.marginBottom = "8px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "";
		},
	},
	{
		key: "literary-quote",
		label: "Indented Blockquote",
		description: "Left-accented block quotation with subtle tint",
		applyCss: (el) => {
			el.style.textIndent = "0px";
			el.style.marginLeft = "1.25em";
			el.style.marginRight = "1.25em";
			el.style.marginBottom = "12px";
			el.style.padding = "8px 14px";
			el.style.borderLeft = "3px solid #0a3d62";
			el.style.backgroundColor = "#f8fafc";
			el.style.fontStyle = "italic";
			el.style.color = "#1e293b";
		},
	},
	{
		key: "epigraph",
		label: "Chapter Epigraph",
		description: "Right-aligned italic opening quote or scripture",
		applyCss: (el) => {
			el.style.textIndent = "0px";
			el.style.marginLeft = "25%";
			el.style.marginRight = "0px";
			el.style.marginBottom = "16px";
			el.style.padding = "";
			el.style.borderLeft = "";
			el.style.backgroundColor = "";
			el.style.fontStyle = "italic";
			el.style.fontSize = "0.94em";
			el.style.color = "#475569";
		},
	},
	{
		key: "callout-box",
		label: "Key Takeaway Box",
		description: "Highlighted editorial note or workbook tip box",
		applyCss: (el) => {
			el.style.textIndent = "0px";
			el.style.marginLeft = "0px";
			el.style.marginRight = "0px";
			el.style.marginBottom = "14px";
			el.style.padding = "10px 14px";
			el.style.borderLeft = "3px solid #d97706";
			el.style.backgroundColor = "#fffbeb";
			el.style.fontStyle = "normal";
			el.style.color = "#1e293b";
		},
	},
];

/**
 * Applies a ParagraphStyleKey to the active paragraph (or all paragraphs touched by the current selection)
 * inside a contentEditable page container. Returns true if at least one block was styled.
 */
export function applyParagraphPresetToPage(
	pageEl: HTMLElement,
	presetKey: ParagraphStyleKey
): boolean {
	const preset = PARAGRAPH_STYLE_PRESETS.find((p) => p.key === presetKey);
	const selection = window.getSelection();
	if (!preset || !pageEl || !selection || selection.rangeCount === 0) return false;

	pageEl.focus({ preventScroll: true });

	// Initialize an empty page with a <p> block so the style applies immediately
	if (!pageEl.innerHTML.trim()) {
		pageEl.innerHTML = "<p><br></p>";
		const range = document.createRange();
		range.selectNodeContents(pageEl.firstChild!);
		range.collapse(true);
		selection.removeAllRanges();
		selection.addRange(range);
	}

	const range = selection.getRangeAt(0);
	if (!pageEl.contains(range.commonAncestorContainer)) return false;

	const targetBlocks = new Set<HTMLElement>();

	// Collect all block-level paragraphs intersecting the selection range
	const candidateBlocks = Array.from(
		pageEl.querySelectorAll<HTMLElement>("p, blockquote, div")
	).filter((el) => el !== pageEl && !el.querySelector("p, div, table, figure"));

	for (const block of candidateBlocks) {
		if (range.intersectsNode(block)) {
			targetBlocks.add(block);
		}
	}

	// Fallback: wrap bare text node in a <p> if caret is directly inside pageEl
	if (targetBlocks.size === 0) {
		const anchorNode = selection.anchorNode;
		const anchorEl =
			anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement;
		let closestBlock = anchorEl?.closest("p, blockquote, div") as HTMLElement | null;

		if (!closestBlock || closestBlock === pageEl) {
			document.execCommand("formatBlock", false, "p");
			const updatedAnchor = window.getSelection()?.anchorNode;
			const updatedEl =
				updatedAnchor instanceof HTMLElement
					? updatedAnchor
					: updatedAnchor?.parentElement;
			closestBlock = updatedEl?.closest("p") as HTMLElement | null;
		}

		if (closestBlock && closestBlock !== pageEl) {
			targetBlocks.add(closestBlock);
		}
	}

	if (targetBlocks.size === 0) return false;

	targetBlocks.forEach((block) => {
		block.setAttribute("data-para-style", preset.key);
		preset.applyCss(block);
	});

	return true;
}

/**
 * Scans the entire manuscript HTML, normalizes loose text or <br>-separated lines
 * into clean <p> blocks, and applies the chosen paragraph style to every body paragraph
 * while preserving headings, images, tables, lists, and special callout blocks.
 */
export function applyParagraphPresetToAllBody(
	fullHtml: string,
	presetKey: ParagraphStyleKey
): string {
	const preset = PARAGRAPH_STYLE_PRESETS.find((p) => p.key === presetKey);
	if (!preset || typeof DOMParser === "undefined") return fullHtml;

	const parser = new DOMParser();
	const doc = parser.parseFromString(`<div>${fullHtml}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return fullHtml;

	const openingPreset = PARAGRAPH_STYLE_PRESETS.find((p) => p.key === "chapter-lead");

	// Step 1: Normalize loose text nodes or <br>-separated lines into proper <p> elements
	const normalizedNodes: Node[] = [];
	let inlineBuffer: Node[] = [];

	const flushInlineBuffer = () => {
		const hasMeaningfulContent = inlineBuffer.some(
			(n) =>
				(n.nodeType === Node.TEXT_NODE && (n.textContent || "").trim().length > 0) ||
				(n.nodeType === Node.ELEMENT_NODE && (n as HTMLElement).tagName !== "BR")
		);

		if (hasMeaningfulContent) {
			const p = doc.createElement("p");
			inlineBuffer.forEach((n) => p.appendChild(n.cloneNode(true)));
			normalizedNodes.push(p);
		}
		inlineBuffer = [];
	};

	Array.from(root.childNodes).forEach((node) => {
		if (node.nodeType === Node.TEXT_NODE) {
			if ((node.textContent || "").trim()) {
				inlineBuffer.push(node);
			}
			return;
		}

		if (node.nodeType === Node.ELEMENT_NODE) {
			const el = node as HTMLElement;
			const tag = el.tagName;

			if (tag === "BR") {
				flushInlineBuffer();
				return;
			}

			if (
				["SPAN", "STRONG", "B", "EM", "I", "U", "S", "STRIKE", "A", "SMALL"].includes(
					tag
				)
			) {
				inlineBuffer.push(node);
				return;
			}

			flushInlineBuffer();

			if (
				tag === "DIV" &&
				!el.dataset?.tocBlock &&
				!el.querySelector("p, div, h1, h2, h3, h4, table, figure, img, ul, ol, blockquote") &&
				(el.textContent || "").trim().length > 0
			) {
				const p = doc.createElement("p");
				p.innerHTML = el.innerHTML;
				normalizedNodes.push(p);
				return;
			}

			normalizedNodes.push(node.cloneNode(true));
		}
	});
	flushInlineBuffer();

	root.innerHTML = "";
	normalizedNodes.forEach((n) => root.appendChild(n));

	// Step 2: Walk top-level blocks and style every body paragraph
	let isImmediatelyAfterHeading = true;

	Array.from(root.children).forEach((child) => {
		const el = child as HTMLElement;
		const tag = el.tagName;

		if (["H1", "H2", "H3", "H4"].includes(tag) || el.dataset?.chapterHeading === "true") {
			isImmediatelyAfterHeading = true;
			return;
		}

		if (
			["FIGURE", "IMG", "TABLE", "UL", "OL", "HR", "SECTION"].includes(tag) ||
			el.querySelector("img, figure, table")
		) {
			isImmediatelyAfterHeading = true;
			return;
		}

		const existingStyle = el.getAttribute("data-para-style") as ParagraphStyleKey | null;
		if (
			presetKey !== "normal" &&
			existingStyle &&
			["literary-quote", "epigraph", "callout-box"].includes(existingStyle)
		) {
			isImmediatelyAfterHeading = false;
			return;
		}

		if (tag === "P" || tag === "BLOCKQUOTE") {
			if (presetKey === "fiction-indent" && isImmediatelyAfterHeading && openingPreset) {
				el.setAttribute("data-para-style", "chapter-lead");
				openingPreset.applyCss(el);
			} else {
				el.setAttribute("data-para-style", preset.key);
				preset.applyCss(el);
			}
			isImmediatelyAfterHeading = false;
		}
	});

	return root.innerHTML;
}
