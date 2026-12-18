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

const CHAPTER_PATTERN =
	/^(?:#{1,2}\s*)?(?:chapter|ch\.|part|section|module|unit|lesson)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*[:\-–—.]\s*.*)?$/i;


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
				hasEOL?: boolean;
			}>;

			let pageHtml = "";
			let currentLine = "";
			let lineBoldChars = 0;
			let lineTotalChars = 0;

			for (const item of items) {
				const str = item.str || "";
				const isBoldFont = /bold|black|heavy/i.test(item.fontName || "");
				currentLine += str + (item.hasEOL ? "" : " ");
				lineTotalChars += str.trim().length;
				if (isBoldFont) lineBoldChars += str.trim().length;

				if (item.hasEOL) {
					const clean = currentLine.replace(/\s+/g, " ").trim();
					if (clean) {
						const isMostlyBold =
							lineTotalChars > 0 && lineBoldChars / lineTotalChars >= 0.85;
						pageHtml += isMostlyBold
							? `<p><strong>${clean}</strong></p>`
							: `<p>${clean}</p>`;
					}
					currentLine = "";
					lineBoldChars = 0;
					lineTotalChars = 0;
				}
			}

			if (currentLine.trim()) {
				pageHtml += `<p>${currentLine.trim()}</p>`;
			}

			const images = await extractPdfPageImages(page, pageHtml.replace(/<[^>]+>/g, "").length);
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
	const chapterTagRegex =
		/(?:<h[1-2][^>]*>|<p[^>]*>|^)\s*(?:<strong>|<b>)?\s*(?:#{1,2}\s*)?(?:chapter|ch\.|part|section)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*[:\-–—.]\s*[^<\r\n]*)?\s*(?:<\/strong>|<\/b>)?\s*(?:<\/h[1-2]>|<\/p>|$)/gim;

	const matches = Array.from(rawHtml.matchAll(chapterTagRegex));

	if (matches.length < 2) {
		return [
			{
				id: `ch-${Date.now()}-1`,
				title: fallbackTitle,
				subtitle: "Full Manuscript",
				pageStart: 1,
				content: rawHtml.trim(),
			},
		];
	}

	const chapters: Chapter[] = [];
	let runningPage = 1;

	const firstIdx = matches[0].index ?? 0;
	const frontMatter = rawHtml.slice(0, firstIdx).trim();
	const frontPlain = frontMatter.replace(/<[^>]+>/g, " ").trim();

	if (frontPlain.length > 60) {
		const words = frontPlain.split(/\s+/).filter(Boolean).length;
		chapters.push({
			id: `ch-${Date.now()}-0`,
			title: "Front Matter / Preface",
			subtitle: "Opening Section",
			pageStart: runningPage,
			content: frontMatter,
		});
		runningPage += Math.max(1, Math.ceil(words / 250));
	}

	for (let i = 0; i < matches.length; i++) {
		const m = matches[i];
		const headingTitle = m[0]
			.replace(/<[^>]+>/g, "")
			.replace(/^#+\s*/, "")
			.trim();
		const start = (m.index ?? 0) + m[0].length;
		const end = i + 1 < matches.length ? matches[i + 1].index : rawHtml.length;
		const body = rawHtml.slice(start, end).trim();
		const words = body.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;

		chapters.push({
			id: `ch-${Date.now()}-${i + 1}`,
			title: headingTitle || `Chapter ${i + 1}`,
			subtitle: `Section ${i + 1}`,
			pageStart: runningPage,
			content: body || "<p><br></p>",
		});
		runningPage += Math.max(1, Math.ceil(words / 250));
	}

	return chapters;
}

