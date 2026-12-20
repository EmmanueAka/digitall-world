import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import { Chapter } from "@/components/studio/types";
import { storeMediaAsset } from "@/utils/mediaStore";

if (typeof window !== "undefined") {
	pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

export interface HeadingNode {
	level: 1 | 2 | 3;
	title: string;
	chapterId?: string;
}

interface ExtractedImageAsset {
	mediaId: string;
	objectUrl: string;
}

export const CHAPTER_PATTERN =
	/^(?:#{1,2}\s*)?(?:chapter|ch\.|part|section|act|scene|article|module|unit|lesson)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*[:\-–—.]\s*.*)?$/i;


/**
 * Checks whether a block element is a standalone bold line (e.g., <p><strong>Subheading</strong></p>)
 * rather than a full paragraph that merely starts with a bold word.
 */
function isStandaloneBoldBlock(el: Element): boolean {
	const fullText = (el.textContent || "").replace(/\s+/g, " ").trim();
	if (!fullText || fullText.length > 110) return false;

	// Avoid treating normal sentences ending in a period as headings
	if (/[.!?]$/.test(fullText) && !CHAPTER_PATTERN.test(fullText)) {
		return false;
	}

	const boldNodes = Array.from(el.querySelectorAll("strong, b"));
	if (boldNodes.length === 0) return false;

	const boldText = boldNodes
		.map((b) => (b.textContent || "").replace(/\s+/g, " ").trim())
		.join(" ")
		.trim();

	// At least 85% of the block's text must be bold
	return boldText.length >= fullText.length * 0.85;
}

/**
 * Scans HTML for:
 * - Level 1: Explicit "Chapter X" / "Part X" lines or <h1>
 * - Level 2: Semantic <h2> or standalone bold lines (<p><strong>...</strong></p>)
 * - Level 3: Semantic <h3> / <h4>
 */

async function extractPdfPageImages(
	page: any,
	pageTextLength: number
): Promise<ExtractedImageAsset[]> {
	if (typeof document === "undefined") return [];

	const operatorList = await page.getOperatorList();
	const OPS = (pdfjsLib as any).OPS;
	const imageAssets: ExtractedImageAsset[] = [];
	const seenNames = new Set<string>();
	let hasVectorDrawings = false;

	for (let i = 0; i < operatorList.fnArray.length; i++) {
		const fn = operatorList.fnArray[i];
		const args = operatorList.argsArray[i];

		if (fn === OPS.constructPath) {
			hasVectorDrawings = true;
		}

		let imgObj: any = null;

		if (fn === OPS.paintImageXObject && args?.[0]) {
			const imgName = args[0];
			if (seenNames.has(imgName)) continue;
			seenNames.add(imgName);

			try {
				imgObj = await new Promise((resolve) => {
					page.objs.get(imgName, (obj: any) => resolve(obj));
				});
			} catch {
				imgObj = null;
			}
		} else if (fn === OPS.paintInlineImageXObject && args?.[0]) {
			imgObj = args[0];
		}

		if (!imgObj || !imgObj.width || !imgObj.height) continue;
		if (imgObj.width < 40 || imgObj.height < 40) continue;

		const canvas = document.createElement("canvas");
		canvas.width = imgObj.width;
		canvas.height = imgObj.height;
		const ctx = canvas.getContext("2d");
		if (!ctx) continue;

		let drewImage = false;

		if (imgObj.bitmap) {
			ctx.drawImage(imgObj.bitmap, 0, 0);
			drewImage = true;
		} else if (imgObj.data) {
			const imgData = ctx.createImageData(imgObj.width, imgObj.height);
			const src = imgObj.data;
			const dst = imgData.data;

			if (src.length === imgObj.width * imgObj.height * 4) {
				dst.set(src);
				ctx.putImageData(imgData, 0, 0);
				drewImage = true;
			} else if (src.length === imgObj.width * imgObj.height * 3) {
				for (let s = 0, d = 0; s < src.length; s += 3, d += 4) {
					dst[d] = src[s];
					dst[d + 1] = src[s + 1];
					dst[d + 2] = src[s + 2];
					dst[d + 3] = 255;
				}
				ctx.putImageData(imgData, 0, 0);
				drewImage = true;
			}
		}

		if (drewImage) {
			const asset = await storeMediaAsset(canvas);
			imageAssets.push(asset);
		}
	}

	if (imageAssets.length === 0 && hasVectorDrawings && pageTextLength < 60) {
		try {
			const viewport = page.getViewport({ scale: 1.4 });
			const canvas = document.createElement("canvas");
			canvas.width = viewport.width;
			canvas.height = viewport.height;
			const ctx = canvas.getContext("2d");
			if (ctx) {
				await page.render({ canvasContext: ctx, viewport }).promise;
				const asset = await storeMediaAsset(canvas);
				imageAssets.push(asset);
			}
		} catch {
			// Ignore canvas render fallback errors
		}
	}

	return imageAssets;
}

export function extractHeadingsFromHtml(html: string): HeadingNode[] {
	if (typeof DOMParser === "undefined") return [];
	const doc = new DOMParser().parseFromString(html, "text/html");
	const blocks = Array.from(doc.body.querySelectorAll("h1, h2, h3, h4, p, div"));
	const headings: HeadingNode[] = [];
	const seen = new Set<string>();

	for (const el of blocks) {
		// Skip container <div>s that hold child paragraphs
		if (el.tagName === "DIV" && el.querySelector("p, div, h1, h2, h3")) {
			continue;
		}

		const text = (el.textContent || "").replace(/\s+/g, " ").trim();
		if (!text || text.length > 120) continue;

		const tag = el.tagName.toLowerCase();
		let level: 1 | 2 | 3 | null = null;

		if (tag === "h1" || CHAPTER_PATTERN.test(text)) {
			level = 1;
		} else if (tag === "h2" || isStandaloneBoldBlock(el)) {
			level = 2;
		} else if (tag === "h3" || tag === "h4") {
			level = 3;
		}

		if (level) {
			const dedupeKey = `${level}:${text.toLowerCase()}`;
			if (!seen.has(dedupeKey)) {
				seen.add(dedupeKey);
				headings.push({ level, title: text });
			}
		}
	}

	return headings;
}

export async function parseManuscriptFile(file: File): Promise<string> {
	const ext = file.name.split(".").pop()?.toLowerCase();

	// 1. DOCX: Preserve Word Headings (H1-H3), bold, italic, lists, tables, alignment & images
	if (ext === "docx") {
		const arrayBuffer = await file.arrayBuffer();
		const result = await mammoth.convertToHtml(
			{ arrayBuffer },
			{
				styleMap: [
					"p[style-name='Title'] => h1:fresh",
					"p[style-name='Heading 1'] => h1:fresh",
					"p[style-name='Heading 2'] => h2:fresh",
					"p[style-name='Heading 3'] => h3:fresh",
					"p[style-name='Subtitle'] => p.subtitle:fresh",
				],
				convertImage: mammoth.images.imgElement(async (image) => {
					const buffer = await image.read();
					const rawBlob = new Blob([new Uint8Array(buffer)], {
						type: image.contentType,
					});
					const { mediaId, objectUrl } = await storeMediaAsset(rawBlob);
					return {
						src: objectUrl,
						"data-media-id": mediaId,
						style: "max-width: 100%; max-height: 220px; height: auto; border-radius: 4px;",
					};
				}),
			}
		);
		return result.value.trim();
	}

	// 2. PDF: Reconstruct headings/subheadings by font height & preserve paragraphs + diagrams
	// 2. PDF: Reconstruct true paragraphs (joining wrapped lines) & detect headings by font size/Y-gap
	// 2. PDF: Reconstruct true continuous paragraphs using page median line-gap & detect headings
	if (ext === "pdf") {
		const arrayBuffer = await file.arrayBuffer();
		const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
		const pages: string[] = [];

		for (let i = 1; i <= pdf.numPages; i++) {
			const page = await pdf.getPage(i);
			const textContent = await page.getTextContent();
			const items = textContent.items as Array<{
				str: string;
				fontName?: string;
				transform?: number[];
				hasEOL?: boolean;
			}>;

			interface VisualLine {
				y: number;
				x: number;
				fontSize: number;
				isBold: boolean;
				text: string;
			}

			const visualLines: VisualLine[] = [];
			let currentLine: VisualLine | null = null;
			let lineBoldChars = 0;
			let lineTotalChars = 0;

			for (const item of items) {
				const str = item.str || "";
				if (!str.trim()) continue;

				const y = item.transform ? Math.round(item.transform[5]) : 0;
				const x = item.transform ? Math.round(item.transform[4]) : 0;
				const fontSize = item.transform
					? Math.round(Math.abs(item.transform[3] || item.transform[0] || 12))
					: 12;
				const isBoldFont = /bold|black|heavy/i.test(item.fontName || "");

				if (!currentLine || Math.abs(currentLine.y - y) > 3) {
					if (currentLine && currentLine.text.trim()) {
						currentLine.isBold =
							lineTotalChars > 0 && lineBoldChars / lineTotalChars >= 0.85;
						visualLines.push(currentLine);
					}
					currentLine = {
						y,
						x,
						fontSize,
						isBold: isBoldFont,
						text: str,
					};
					lineBoldChars = isBoldFont ? str.trim().length : 0;
					lineTotalChars = str.trim().length;
				} else {
					const needsSpace =
						currentLine.text.length > 0 &&
						!currentLine.text.endsWith(" ") &&
						!str.startsWith(" ");
					currentLine.text += (needsSpace ? " " : "") + str;
					currentLine.fontSize = Math.max(currentLine.fontSize, fontSize);
					lineBoldChars += isBoldFont ? str.trim().length : 0;
					lineTotalChars += str.trim().length;
				}
			}

			if (currentLine && currentLine.text.trim()) {
				currentLine.isBold =
					lineTotalChars > 0 && lineBoldChars / lineTotalChars >= 0.85;
				visualLines.push(currentLine);
			}

			// Compute median body font size and median vertical gap between consecutive lines
			const fontSizes = visualLines.map((l) => l.fontSize).sort((a, b) => a - b);
			const medianFontSize = fontSizes[Math.floor(fontSizes.length / 2)] || 12;

			const gaps: number[] = [];
			for (let g = 1; g < visualLines.length; g++) {
				const diff = Math.abs(visualLines[g - 1].y - visualLines[g].y);
				if (diff > 2 && diff < medianFontSize * 3) gaps.push(diff);
			}
			gaps.sort((a, b) => a - b);
			const medianGap = gaps[Math.floor(gaps.length / 2)] || medianFontSize * 1.3;

			// Compute left margin (most common X coordinate) to detect indented paragraphs
			const xCoords = visualLines.map((l) => l.x).sort((a, b) => a - b);
			const baseLeftX = xCoords[Math.floor(xCoords.length * 0.25)] || 0;

			const blocks: string[] = [];
			let paraBuffer = "";
			let prevY: number | null = null;
			let prevText = "";

			const flushParagraph = () => {
				const clean = paraBuffer.replace(/\s+/g, " ").trim();
				if (clean) {
					blocks.push(`<p>${clean}</p>`);
				}
				paraBuffer = "";
			};

			for (const line of visualLines) {
				const text = line.text.replace(/\s+/g, " ").trim();
				if (!text) continue;

				// Skip standalone running page numbers at top/bottom of PDF pages
				if (/^\d{1,4}$/.test(text)) continue;

				const isAllCapsHeading =
					text.length >= 4 &&
					text.length <= 80 &&
					/[A-Z]/.test(text) &&
					text === text.toUpperCase() &&
					!/[.!?]$/.test(text);

				const isChapter =
					CHAPTER_PATTERN.test(text) || line.fontSize >= medianFontSize * 1.35;

				const isSubheading =
					!isChapter &&
					text.length <= 100 &&
					(line.fontSize >= medianFontSize * 1.15 ||
						isAllCapsHeading ||
						(line.isBold && !/[.!?]$/.test(text)));

				if (isChapter) {
					flushParagraph();
					blocks.push(`<h1 data-chapter-heading="true">${text}</h1>`);
					prevY = line.y;
					prevText = text;
					continue;
				}

				if (isSubheading) {
					flushParagraph();
					blocks.push(`<h2><strong>${text}</strong></h2>`);
					prevY = line.y;
					prevText = text;
					continue;
				}

				const verticalGap = prevY !== null ? Math.abs(prevY - line.y) : 0;
				const hasExtraGap = prevY !== null && verticalGap > medianGap * 1.35;
				const hasIndent =
					prevY !== null &&
					line.x > baseLeftX + 12 &&
					/[.!?]["”']?$/.test(prevText);

				if (hasExtraGap || hasIndent) {
					flushParagraph();
				}

				// De-hyphenate words split across line breaks
				if (paraBuffer.endsWith("-")) {
					paraBuffer = paraBuffer.slice(0, -1) + text;
				} else {
					paraBuffer += (paraBuffer ? " " : "") + text;
				}

				prevY = line.y;
				prevText = text;
			}

			flushParagraph();

			const pageHtml = blocks.join("");
			const images = await extractPdfPageImages(
				page,
				pageHtml.replace(/<[^>]+>/g, "").length
			);
			const imagesHtml = images
				.map(
					({ mediaId, objectUrl }, idx) =>
						`<figure style="margin: 12px 0; text-align: center;"><img data-media-id="${mediaId}" src="${objectUrl}" alt="PDF Page ${i} Diagram ${idx + 1}" style="max-width: 100%; max-height: 220px; height: auto; border-radius: 4px; display: inline-block;" /></figure>`
				)
				.join("");

			if (pageHtml || imagesHtml) {
				pages.push(pageHtml + imagesHtml);
			}
		}

		return pages.join("").trim();
	}


	// 3. EPUB: Keep inner <body> HTML intact (headings, subheadings, emphasis, lists)
	if (ext === "epub") {
		const arrayBuffer = await file.arrayBuffer();
		const zip = await JSZip.loadAsync(arrayBuffer);
		const htmlFiles = Object.keys(zip.files).filter((name) =>
			/\.(xhtml|html|htm)$/i.test(name)
		);
		const sections: string[] = [];

		for (const filename of htmlFiles.sort()) {
			const rawHtml = await zip.files[filename].async("string");
			const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
			const cleaned = (bodyMatch ? bodyMatch[1] : rawHtml)
				.replace(/<script[\s\S]*?<\/script>/gi, "")
				.replace(/<style[\s\S]*?<\/style>/gi, "")
				.trim();
			if (cleaned) sections.push(cleaned);
		}
		return sections.join("").trim();
	}

	return (await file.text()).trim();
}

export function splitIntoChapters(rawHtml: string, fallbackTitle: string): Chapter[] {
	const cleanedHtml = rawHtml
		.replace(/(<p>\s*<\/p>){2,}/gi, "<p><br></p>")
		.trim();

	if (typeof DOMParser !== "undefined" && cleanedHtml) {
		const doc = new DOMParser().parseFromString(`<div>${cleanedHtml}</div>`, "text/html");
		const root = doc.body.firstElementChild;

		if (root) {
			const blocks = Array.from(root.querySelectorAll("h1, p, div"));

			for (const el of blocks) {
				// Skip wrapper containers or blocks that hold images/tables/diagrams
				if (el.tagName === "DIV" && el.querySelector("p, div, h1, h2, h3")) continue;
				if (el.querySelector("img, figure, table")) continue;

				const text = (el.textContent || "").replace(/\s+/g, " ").trim();
				if (!text || text.length > 120) continue;

				if (el.tagName === "H1" || CHAPTER_PATTERN.test(text)) {
					el.setAttribute("data-chapter-heading", "true");
				}
			}

			return [
				{
					id: `ch-${Date.now()}-1`,
					title: fallbackTitle,
					subtitle: "Full Manuscript",
					pageStart: 1,
					content: root.innerHTML,
				},
			];
		}
	}

	return [
		{
			id: `ch-${Date.now()}-1`,
			title: fallbackTitle,
			subtitle: "Full Manuscript",
			pageStart: 1,
			content: cleanedHtml,
		},
	];
}


