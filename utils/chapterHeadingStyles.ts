import { HeadingStyleKey } from "@/components/studio/types";

export interface ChapterHeadingDesignConfig {
	key: HeadingStyleKey;
	label: string;
	wrapperCss: string;
	subtitleCss: string;
	titleCss: string;
	isCenteredPage?: boolean;
}

export const CHAPTER_HEADING_DESIGNS: Record<HeadingStyleKey, ChapterHeadingDesignConfig> = {
	"classic-serif": {
		key: "classic-serif",
		label: "Classic Serif",
		wrapperCss:
			"margin: 0 0 18px 0; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; text-align: left;",
		subtitleCss:
			"font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #b45309; margin: 0 0 4px 0;",
		titleCss:
			"font-size: 1.45em; font-weight: 700; color: #0f172a; margin: 0; line-height: 1.25;",
	},
	"modern-editorial": {
		key: "modern-editorial",
		label: "Modern Editorial",
		wrapperCss:
			"margin: 0 0 18px 0; padding-left: 14px; border-left: 4px solid #0a3d62; text-align: left;",
		subtitleCss:
			"font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #0a3d62; margin: 0 0 4px 0;",
		titleCss:
			"font-size: 1.5em; font-weight: 800; color: #0f172a; margin: 0; line-height: 1.2;",
	},
	"minimal-centered": {
		key: "minimal-centered",
		label: "Minimal Centered (Mid-Page Drop)",
		wrapperCss:
			"margin: 64px auto 28px auto; padding: 12px 0; text-align: center; max-width: 85%;",
		subtitleCss:
			"font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.22em; color: #64748b; margin: 0 0 8px 0;",
		titleCss:
			"font-size: 1.4em; font-weight: 600; text-transform: uppercase; letter-spacing: 0.16em; color: #1e293b; margin: 0; line-height: 1.35;",
		isCenteredPage: true,
	},
	"ornamental-chapter": {
		key: "ornamental-chapter",
		label: "Ornamental Book",
		wrapperCss:
			"margin: 36px 0 24px 0; padding: 14px 12px; border-top: 1px solid rgba(180, 83, 9, 0.35); border-bottom: 1px solid rgba(180, 83, 9, 0.35); text-align: center;",
		subtitleCss:
			"font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.18em; color: #b45309; margin: 0 0 6px 0;",
		titleCss:
			"font-size: 1.45em; font-weight: 700; color: #0f172a; margin: 0; line-height: 1.3;",
	},
	"dramatic-act-scene": {
		key: "dramatic-act-scene",
		label: "Stage & Screenplay (Centered)",
		wrapperCss:
			"margin: 56px auto 24px auto; padding: 16px 20px; background-color: #f8fafc; border: 1px solid #cbd5e1; text-align: center; max-width: 90%;",
		subtitleCss:
			"font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.24em; color: #0a3d62; margin: 0 0 6px 0;",
		titleCss:
			"font-size: 1.3em; font-weight: 800; text-transform: uppercase; letter-spacing: 0.18em; color: #0f172a; margin: 0; line-height: 1.35;",
		isCenteredPage: true,
	},
};

/**
 * Builds a complete, page-breaking Chapter / Act / Article opening block
 * with both a sub-heading label and main heading styled to match `headingStyle`.
 */
export function buildChapterOpeningHtml(
	headingStyle: HeadingStyleKey,
	subtitleText: string,
	titleText: string
): string {
	const design = CHAPTER_HEADING_DESIGNS[headingStyle] || CHAPTER_HEADING_DESIGNS["classic-serif"];
	return `<header data-chapter-block="true" data-chapter-heading="true" style="${design.wrapperCss}"><p data-chapter-subtitle="true" style="${design.subtitleCss}">${subtitleText}</p><h1 data-chapter-heading="true" style="${design.titleCss}">${titleText}</h1></header>`;
}

/**
 * Walks the entire manuscript HTML and updates EVERY chapter/act/article opening block
 * (and standalone <h1>) so all chapter openings across all pages match `headingStyle`.
 */
export function applyHeadingStyleToAllChapters(
	fullHtml: string,
	headingStyle: HeadingStyleKey
): string {
	if (typeof DOMParser === "undefined" || !fullHtml) return fullHtml;
	const design = CHAPTER_HEADING_DESIGNS[headingStyle] || CHAPTER_HEADING_DESIGNS["classic-serif"];

	const parser = new DOMParser();
	const doc = parser.parseFromString(`<div>${fullHtml}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return fullHtml;

	// 1. Update existing structured <header data-chapter-block="true"> blocks
	root.querySelectorAll<HTMLElement>("[data-chapter-block='true']").forEach((block) => {
		block.style.cssText = design.wrapperCss;
		const sub = block.querySelector<HTMLElement>("[data-chapter-subtitle='true']");
		if (sub) sub.style.cssText = design.subtitleCss;
		const h1 = block.querySelector<HTMLElement>("h1");
		if (h1) h1.style.cssText = design.titleCss;
	});

	// 2. Upgrade any standalone <h1> or [data-chapter-heading="true"] not yet inside a chapter block
	Array.from(root.querySelectorAll<HTMLElement>("h1, [data-chapter-heading='true']")).forEach(
		(el, idx) => {
			if (el.closest("[data-chapter-block='true']")) return;

			const wrapper = doc.createElement("header");
			wrapper.setAttribute("data-chapter-block", "true");
			wrapper.setAttribute("data-chapter-heading", "true");
			wrapper.style.cssText = design.wrapperCss;

			const sub = doc.createElement("p");
			sub.setAttribute("data-chapter-subtitle", "true");
			sub.style.cssText = design.subtitleCss;
			sub.textContent = `Section ${idx + 1}`;

			const h1 = doc.createElement("h1");
			h1.setAttribute("data-chapter-heading", "true");
			h1.style.cssText = design.titleCss;
			h1.innerHTML = el.innerHTML;

			wrapper.appendChild(sub);
			wrapper.appendChild(h1);
			el.replaceWith(wrapper);
		}
	);

	return root.innerHTML;
}
