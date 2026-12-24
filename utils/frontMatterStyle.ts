export type FrontMatterSectionType =
	| "title-page"
	| "copyright"
	| "dedication"
	| "acknowledgments"
	| "foreword"
	| "preface";

export type FrontMatterDesignKey =
	| "classic-literary"
	| "modern-minimal"
	| "ornamental-heritage"
	| "executive-academic";

export interface FrontMatterDesignPreset {
	key: FrontMatterDesignKey;
	name: string;
	tagline: string;
}

export const FRONT_MATTER_DESIGN_PRESETS: FrontMatterDesignPreset[] = [
	{
		key: "classic-literary",
		name: "Classic Literary",
		tagline: "Centered serif titles • Italic dedication • Clean colophon",
	},
	{
		key: "modern-minimal",
		name: "Modern Minimal",
		tagline: "Flush-left crisp typography • Generous whitespace",
	},
	{
		key: "ornamental-heritage",
		name: "Ornamental Heritage",
		tagline: "Double gold rules • Centered flourish • Classic print feel",
	},
	{
		key: "executive-academic",
		name: "Executive & Academic",
		tagline: "Left accent rule • Structured metadata & acknowledgments",
	},
];

export const FRONT_MATTER_PATTERN =
	/^(?:#{1,3}\s*)?(?:title\s*page|half\s*title|copyright(?:\s*(?:page|notice|&.*))?|dedication|acknowledg?ments?|foreword|preface|about\s+the\s+author|epigraph)\s*:?$/i;

export function detectFrontMatterType(
	headingText: string
): FrontMatterSectionType | null {
	const clean = headingText.trim().toLowerCase();
	if (/copyright/.test(clean)) return "copyright";
	if (/dedication/.test(clean)) return "dedication";
	if (/acknowledg?ment/.test(clean)) return "acknowledgments";
	if (/foreword/.test(clean)) return "foreword";
	if (/preface/.test(clean)) return "preface";
	if (/title\s*page|half\s*title/.test(clean)) return "title-page";
	return null;
}
function getSectionWrapperCss(
	type: FrontMatterSectionType,
	design: FrontMatterDesignKey
): string {
	const base = "box-sizing: border-box; width: 100%; ";

	if (type === "title-page") {
		if (design === "modern-minimal") {
			return `${base} padding: 80px 12px 40px 20px; text-align: left; border-left: 4px solid #0a3d62;`;
		}
		if (design === "ornamental-heritage") {
			return `${base} padding: 72px 16px 40px; text-align: center; border-top: 2px solid #b45309; border-bottom: 2px solid #b45309;`;
		}
		return `${base} padding: 84px 16px 40px; text-align: center;`;
	}

	if (type === "copyright") {
		const align =
			design === "modern-minimal" || design === "executive-academic"
				? "left"
				: "center";
		return `${base} padding-top: 140px; font-size: 12px; line-height: 1.55; color: #475569; text-align: ${align};`;
	}

	if (type === "dedication") {
		if (design === "modern-minimal") {
			return `${base} padding: 110px 24px 40px; text-align: left; font-style: italic; color: #334155;`;
		}
		return `${base} padding: 120px 28px 40px; text-align: center; font-style: italic; color: #334155;`;
	}

	// Acknowledgments / Foreword / Preface
	if (design === "executive-academic") {
		return `${base} padding: 24px 0 24px 14px; border-left: 3px solid #0a3d62;`;
	}
	if (design === "ornamental-heritage") {
		return `${base} padding: 28px 8px; text-align: justify;`;
	}
	return `${base} padding: 24px 0;`;
}

function getSectionHeadingCss(
	type: FrontMatterSectionType,
	design: FrontMatterDesignKey
): string {
	if (type === "dedication") {
		return "font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.22em; color: #94a3b8; margin-bottom: 16px; font-style: normal;";
	}
	if (design === "ornamental-heritage") {
		return "font-size: 1.25em; font-weight: 700; text-align: center; letter-spacing: 0.12em; text-transform: uppercase; border-top: 1px solid rgba(180,83,9,0.35); border-bottom: 1px solid rgba(180,83,9,0.35); padding: 8px 0; margin-bottom: 18px; color: #0f172a;";
	}
	if (design === "modern-minimal" || design === "executive-academic") {
		return "font-size: 1.25em; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 14px; color: #0a3d62;";
	}
	return "font-size: 1.3em; font-weight: 700; text-align: center; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 18px; color: #0f172a;";
}

export function buildFrontMatterSectionHtml(
	type: FrontMatterSectionType,
	design: FrontMatterDesignKey,
	meta: { bookTitle: string; subtitle?: string; authorName: string }
): string {
	const wrapperCss = getSectionWrapperCss(type, design);
	const headingCss = getSectionHeadingCss(type, design);
	const dividerMargin =
		design === "modern-minimal" ? "0 0 36px 0" : "0 auto 36px auto";

	let innerHtml = "";
	switch (type) {
		case "title-page":
			innerHtml = `
				<h2 style="font-size: 1.85em; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #0f172a; margin-bottom: 10px;">${meta.bookTitle || "Untitled Book"}</h2>
				${meta.subtitle ? `<p style="font-size: 1.05em; font-style: italic; color: #475569; margin-bottom: 36px;">${meta.subtitle}</p>` : ""}
				<div style="width: 48px; height: 2px; background: #b45309; margin: ${dividerMargin};"></div>
				<p style="font-size: 0.95em; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #1e293b;">${meta.authorName || "Author Name"}</p>
				<p style="font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #94a3b8; margin-top: 64px;">SIGNS DIGITALL PRESS</p>
			`;
			break;
		case "copyright":
			innerHtml = `
				<p style="font-weight: 700; margin-bottom: 6px;">${meta.bookTitle || "Untitled Book"}</p>
				<p style="margin-bottom: 10px;">Copyright © ${new Date().getFullYear()} by ${meta.authorName || "Author Name"}. All rights reserved.</p>
				<p style="margin-bottom: 10px;">No part of this publication may be reproduced, distributed, or transmitted in any form or by any means without the prior written permission of the publisher.</p>
				<p>Published by Signs DigitAll Press • First Edition</p>
			`;
			break;
		case "dedication":
			innerHtml = `
				<p data-fm-heading="true" style="${headingCss}">Dedication</p>
				<p style="font-size: 1.1em; line-height: 1.75;">To those who believed in these pages before a single word was printed.</p>
			`;
			break;
		case "acknowledgments":
			innerHtml = `
				<h2 data-fm-heading="true" style="${headingCss}">Acknowledgments</h2>
				<p>Writing this book was made possible through the encouragement, insight, and patience of mentors, colleagues, and family who offered thoughtful feedback at every stage of the manuscript.</p>
			`;
			break;
		case "foreword":
			innerHtml = `
				<h2 data-fm-heading="true" style="${headingCss}">Foreword</h2>
				<p>Every enduring work begins with a question worth exploring deeply. In the pages that follow, the reader is invited to examine both foundational principles and practical applications.</p>
			`;
			break;
		case "preface":
			innerHtml = `
				<h2 data-fm-heading="true" style="${headingCss}">Preface</h2>
				<p>This edition was crafted to bridge clear editorial structure with practical insight. Each chapter builds progressively so you can read sequentially or consult individual sections as a reference.</p>
			`;
			break;
	}

	return `<section data-front-matter="true" data-front-matter-type="${type}" style="${wrapperCss}">${innerHtml.trim()}</section><div data-page-break="true"></div>`;
}
export function detectAndBeautifyFrontMatter(
	fullHtml: string, design: string): string {
	if (typeof DOMParser === "undefined" || !fullHtml) return fullHtml;

	const parser = new DOMParser();
	const doc = parser.parseFromString(`<div>${fullHtml}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return fullHtml;

	// 1. Re-style any already-tagged front-matter sections
	root
		.querySelectorAll<HTMLElement>("[data-front-matter='true']")
		.forEach((sec) => {
			const type =
				(sec.getAttribute(
					"data-front-matter-type"
				) as FrontMatterSectionType) || "acknowledgments";
			sec.style.cssText = getSectionWrapperCss(type, design);
			const heading = sec.querySelector<HTMLElement>(
				"h2, [data-fm-heading='true']"
			);
			if (heading) heading.style.cssText = getSectionHeadingCss(type, design);
		});

	// 2. Scan untagged leading blocks before the first Chapter / <h1>
	const children = Array.from(root.children) as HTMLElement[];
	const rebuiltNodes: Node[] = [];
	let currentFmType: FrontMatterSectionType | null = null;
	let currentFmNodes: HTMLElement[] = [];
	let reachedMainChapters = false;

	const flushFrontMatterGroup = () => {
		if (!currentFmType || currentFmNodes.length === 0) return;
		const section = doc.createElement("section");
		section.setAttribute("data-front-matter", "true");
		section.setAttribute("data-front-matter-type", currentFmType);
		section.style.cssText = getSectionWrapperCss(currentFmType, design);

		currentFmNodes.forEach((node, idx) => {
			if (idx === 0) {
				const h = doc.createElement("h2");
				h.setAttribute("data-fm-heading", "true");
				h.style.cssText = getSectionHeadingCss(currentFmType!, design);
				h.textContent = (node.textContent || "").trim();
				section.appendChild(h);
			} else {
				section.appendChild(node.cloneNode(true));
			}
		});

		rebuiltNodes.push(section);
		const pageBreak = doc.createElement("div");
		pageBreak.setAttribute("data-page-break", "true");
		rebuiltNodes.push(pageBreak);

		currentFmType = null;
		currentFmNodes = [];
	};

	for (const el of children) {
		if (
			el.dataset?.frontMatter === "true" ||
			el.dataset?.tocBlock === "true" ||
			el.dataset?.pageBreak === "true"
		) {
			flushFrontMatterGroup();
			rebuiltNodes.push(el.cloneNode(true));
			continue;
		}

		const text = (el.textContent || "").replace(/\s+/g, " ").trim();
		const isChapterStart =
			!reachedMainChapters &&
			(el.tagName === "H1" ||
				el.dataset?.chapterHeading === "true" ||
				/^(?:chapter|ch\.|part|act|module)\s+(?:\d+|[ivxlcdm]+|one|two|three)/i.test(
					text
				));

		if (isChapterStart) {
			flushFrontMatterGroup();
			reachedMainChapters = true;
			rebuiltNodes.push(el.cloneNode(true));
			continue;
		}

		if (!reachedMainChapters && text.length > 0 && text.length <= 70) {
			const detected = detectFrontMatterType(text);
			if (detected) {
				flushFrontMatterGroup();
				currentFmType = detected;
				currentFmNodes.push(el);
				continue;
			}
		}

		if (currentFmType) {
			currentFmNodes.push(el);
		} else {
			rebuiltNodes.push(el.cloneNode(true));
		}
	}

	flushFrontMatterGroup();
	root.innerHTML = "";
	rebuiltNodes.forEach((n) => root.appendChild(n));
	return root.innerHTML;
}
