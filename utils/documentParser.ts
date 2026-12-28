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

interface PositionedPdfImage {
	y: number;
	mediaId: string;
	objectUrl: string;
}

export const CHAPTER_PATTERN =
	/^(?:#{1,2}\s*)?(?:chapter|ch\.|part|section|act|scene|article|module|unit|lesson|prologue|epilogue|introduction|conclusion)\s*(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)?(?:\s*[:\-–—.]\s*.*)?$/i;

function isStandaloneBoldBlock(el: Element): boolean {
	const fullText = (el.textContent || "").replace(/\s+/g, " ").trim();
	if (!fullText || fullText.length > 110) return false;

	if (/[.!?]$/.test(fullText) && !CHAPTER_PATTERN.test(fullText)) {
		return false;
	}

	const boldNodes = Array.from(el.querySelectorAll("strong, b"));
	if (boldNodes.length === 0) return false;

	const boldText = boldNodes
		.map((b) => (b.textContent || "").replace(/\s+/g, " ").trim())
		.join(" ")
		.trim();

	return boldText.length >= fullText.length * 0.85;
}

function multiplyPdfMatrices(m1: number[], m2: number[]): number[] {
	return [
		m1[0] * m2[0] + m1[1] * m2[2],
		m1[0] * m2[1] + m1[1] * m2[3],
		m1[2] * m2[0] + m1[3] * m2[2],
		m1[2] * m2[1] + m1[3] * m2[3],
		m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
		m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
	];
}

async function extractPdfPageImagesWithPosition(
	page: any,
	pageTextLength: number
): Promise<PositionedPdfImage[]> {
	if (typeof document === "undefined") return [];

	const operatorList = await page.getOperatorList();
	const OPS = (pdfjsLib as any).OPS;
	const imageAssets: PositionedPdfImage[] = [];
	const seenNames = new Set<string>();
	let hasVectorDrawings = false;

	let ctm: number[] = [1, 0, 0, 1, 0, 0];
	const ctmStack: number[][] = [];

	for (let i = 0; i < operatorList.fnArray.length; i++) {
		const fn = operatorList.fnArray[i];
		const args = operatorList.argsArray[i];

		if (fn === OPS.save) {
			ctmStack.push([...ctm]);
		} else if (fn === OPS.restore) {
			ctm = ctmStack.pop() || [1, 0, 0, 1, 0, 0];
		} else if (fn === OPS.transform && Array.isArray(args) && args.length === 6) {
			ctm = multiplyPdfMatrices(args, ctm);
		} else if (fn === OPS.constructPath) {
			hasVectorDrawings = true;
		}

		let imgObj: any = null;

		if (fn === OPS.paintImageXObject && args?.[0]) {
			const imgName = args[0];
			if (seenNames.has(imgName)) continue;
			seenNames.add(imgName);

			try {
				imgObj = await new Promise((resolve) => {
					const timeout = setTimeout(() => resolve(null), 2000);
					page.objs.get(imgName, (obj: any) => {
						clearTimeout(timeout);
						resolve(obj);
					});
				});
			} catch {
				imgObj = null;
			}
		} else if (fn === OPS.paintInlineImageXObject && args?.[0]) {
			imgObj = args[0];
		}

		if (!imgObj || !imgObj.width || !imgObj.height) continue;
		if (imgObj.width < 24 || imgObj.height < 24) continue;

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
			} else if (src.length === imgObj.width * imgObj.height) {
				for (let s = 0, d = 0; s < src.length; s += 1, d += 4) {
					dst[d] = src[s];
					dst[d + 1] = src[s];
					dst[d + 2] = src[s];
					dst[d + 3] = 255;
				}
				ctx.putImageData(imgData, 0, 0);
				drewImage = true;
			}
		}

		if (drewImage) {
			const asset = await storeMediaAsset(canvas);
			const topY = Math.round(ctm[5] + Math.abs(ctm[3] || 0));
			imageAssets.push({
				y: topY,
				mediaId: asset.mediaId,
				objectUrl: asset.objectUrl,
			});
		}
	}

	if (imageAssets.length === 0 && hasVectorDrawings && pageTextLength < 120) {
		try {
			const viewport = page.getViewport({ scale: 1.5 });
			const canvas = document.createElement("canvas");
			canvas.width = viewport.width;
			canvas.height = viewport.height;
			const ctx = canvas.getContext("2d");
			if (ctx) {
				await page.render({ canvasContext: ctx, viewport }).promise;
				const asset = await storeMediaAsset(canvas);
				imageAssets.push({
					y: 0,
					mediaId: asset.mediaId,
					objectUrl: asset.objectUrl,
				});
			}
		} catch {
			// Ignore render fallback errors
		}
	}

	return imageAssets;
}
async function normalizeAndPersistHtmlImages(
	rawHtml: string,
	zipArchive?: JSZip,
	baseDir = ""
): Promise<string> {
	if (typeof DOMParser === "undefined" || !rawHtml) return rawHtml;

	const doc = new DOMParser().parseFromString(`<div>${rawHtml}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return rawHtml;

	// Support both standard <img> and SVG <image> tags (used in some EPUBs)
	const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img"));

	for (const img of imgs) {
		let src = img.getAttribute("src") || "";

		if (
			zipArchive &&
			src &&
			!src.startsWith("data:") &&
			!src.startsWith("http") &&
			!src.startsWith("blob:")
		) {
			const cleanRel = decodeURIComponent(src)
				.replace(/^(\.\.\/)+/, "")
				.replace(/^\.\//, "");
			const candidates = [
				cleanRel,
				baseDir ? `${baseDir}/${cleanRel}` : cleanRel,
				`OEBPS/${cleanRel}`,
				`OPS/${cleanRel}`,
			];
			const matchedKey = Object.keys(zipArchive.files).find((k) =>
				candidates.some((c) => k.toLowerCase().endsWith(c.toLowerCase()))
			);

			if (matchedKey) {
				const blob = await zipArchive.files[matchedKey].async("blob");
				const { mediaId, objectUrl } = await storeMediaAsset(blob);
				img.setAttribute("data-media-id", mediaId);
				img.setAttribute("src", objectUrl);
				src = objectUrl;
			}
		}

		if (src.startsWith("data:image/")) {
			try {
				const res = await fetch(src);
				const blob = await res.blob();
				const { mediaId, objectUrl } = await storeMediaAsset(blob);
				img.setAttribute("data-media-id", mediaId);
				img.setAttribute("src", objectUrl);
			} catch {
				// Keep original data URL if fetch fails
			}
		}

		img.style.maxWidth = "100%";
		img.style.maxHeight = "260px";
		img.style.width = "auto";
		img.style.height = "auto";
		img.style.objectFit = "contain";
		img.style.borderRadius = "4px";
		img.style.display = "inline-block";

		// Promote <p><img /></p> to a top-level <figure> instead of nesting <figure> inside <p>
		const parentP = img.closest("p");
		if (parentP && (parentP.textContent || "").trim() === "") {
			const figure = doc.createElement("figure");
			figure.style.cssText = "margin: 12px 0; text-align: center;";
			figure.appendChild(img.cloneNode(true));
			parentP.replaceWith(figure);
		} else if (!img.closest("figure")) {
			const figure = doc.createElement("figure");
			figure.style.cssText = "margin: 12px 0; text-align: center;";
			img.parentNode?.insertBefore(figure, img);
			figure.appendChild(img);
		}
	}

	return root.innerHTML;
}

export function extractHeadingsFromHtml(html: string): HeadingNode[] {
	if (typeof DOMParser === "undefined") return [];
	const doc = new DOMParser().parseFromString(html, "text/html");
	const blocks = Array.from(doc.body.querySelectorAll("h1, h2, h3, h4, p, div"));
	const headings: HeadingNode[] = [];
	const seen = new Set<string>();

	for (const el of blocks) {
		if (el.tagName === "DIV" && el.querySelector("p, div, h1, h2, h3")) {
			continue;
		}

		const text = (el.textContent || "").replace(/\s+/g, " ").trim();
		if (!text || text.length > 120) continue;

		const tag = el.tagName.toLowerCase();
		let level: 1 | 2 | 3 | null = null;

		if (
			tag === "h1" ||
			el.getAttribute("data-chapter-heading") === "true" ||
			CHAPTER_PATTERN.test(text)
		) {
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

	// 1. DOCX Parser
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
						type: image.contentType || "image/png",
					});
					const { mediaId, objectUrl } = await storeMediaAsset(rawBlob);
					return {
						src: objectUrl,
						"data-media-id": mediaId,
						style:
							"max-width: 100%; max-height: 260px; width: auto; height: auto; object-fit: contain; border-radius: 4px; display: inline-block;",
					};
				}),
			}
		);
		return await normalizeAndPersistHtmlImages(result.value.trim());
	}
	// 2. PDF Parser
	if (ext === "pdf") {
		const arrayBuffer = await file.arrayBuffer();
		const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
		const pages: string[] = [];

		for (let i = 1; i <= pdf.numPages; i++) {
			const page = await pdf.getPage(i);
			const textContent = await page.getTextContent();
			const rawItems = (
				textContent.items as Array<{
					str: string;
					fontName?: string;
					transform?: number[];
				}>
			).filter((item) => (item.str || "").trim().length > 0);

			const items = [...rawItems].sort((a, b) => {
				const ay = a.transform ? Math.round(a.transform[5]) : 0;
				const by = b.transform ? Math.round(b.transform[5]) : 0;
				if (Math.abs(by - ay) > 3) return by - ay;
				const ax = a.transform ? Math.round(a.transform[4]) : 0;
				const bx = b.transform ? Math.round(b.transform[4]) : 0;
				return ax - bx;
			});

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

			const plainPageLength = visualLines.reduce((acc, l) => acc + l.text.length, 0);
			const positionedImages = await extractPdfPageImagesWithPosition(
				page,
				plainPageLength
			);

			const fontSizes = visualLines.map((l) => l.fontSize).sort((a, b) => a - b);
			const medianFontSize = fontSizes[Math.floor(fontSizes.length / 2)] || 12;

			const gaps: number[] = [];
			for (let g = 1; g < visualLines.length; g++) {
				const diff = Math.abs(visualLines[g - 1].y - visualLines[g].y);
				if (diff > 2 && diff < medianFontSize * 3) gaps.push(diff);
			}
			gaps.sort((a, b) => a - b);
			const medianGap = gaps[Math.floor(gaps.length / 2)] || medianFontSize * 1.3;

			const xCoords = visualLines.map((l) => l.x).sort((a, b) => a - b);
			const baseLeftX = xCoords[Math.floor(xCoords.length * 0.25)] || 0;

			type PageElement =
				| { kind: "line"; y: number; line: VisualLine }
				| { kind: "image"; y: number; image: PositionedPdfImage; index: number };

			const stream: PageElement[] = [
				...visualLines.map((line) => ({ kind: "line" as const, y: line.y, line })),
				...positionedImages.map((image, index) => ({
					kind: "image" as const,
					y: image.y,
					image,
					index,
				})),
			].sort((a, b) => b.y - a.y);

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

			for (const entry of stream) {
				if (entry.kind === "image") {
					flushParagraph();
					blocks.push(
						`<figure style="margin: 12px 0; text-align: center;"><img data-media-id="${entry.image.mediaId}" src="${entry.image.objectUrl}" alt="Page ${i} Figure ${entry.index + 1}" style="max-width: 100%; max-height: 260px; width: auto; height: auto; object-fit: contain; border-radius: 4px; display: inline-block;" /></figure>`
					);
					continue;
				}

				const line = entry.line;
				const text = line.text.replace(/\s+/g, " ").trim();
				if (!text) continue;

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

				if (paraBuffer.endsWith("-")) {
					paraBuffer = paraBuffer.slice(0, -1) + text;
				} else {
					paraBuffer += (paraBuffer ? " " : "") + text;
				}

				prevY = line.y;
				prevText = text;
			}

			flushParagraph();

			if (blocks.length > 0) {
				pages.push(blocks.join(""));
			}
		}

		return pages.join("").trim();
	}

	// 3. EPUB Parser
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
			if (cleaned) {
				const baseDir = filename.includes("/")
					? filename.slice(0, filename.lastIndexOf("/"))
					: "";
				const hydratedSection = await normalizeAndPersistHtmlImages(
					cleaned,
					zip,
					baseDir
				);
				sections.push(hydratedSection);
			}
		}
		return sections.join("").trim();
	}

	// 4. Plain Text / Markdown Parser
	const plainText = (await file.text()).trim();
	return plainText
		.split(/\n{2,}/)
		.map((block) => {
			const trimmed = block.trim();
			if (!trimmed) return "";
			if (/^#\s+/.test(trimmed) || CHAPTER_PATTERN.test(trimmed)) {
				return `<h1 data-chapter-heading="true">${trimmed.replace(/^#\s+/, "")}</h1>`;
			}
			if (/^#{2,3}\s+/.test(trimmed)) {
				return `<h2><strong>${trimmed.replace(/^#{2,3}\s+/, "")}</strong></h2>`;
			}
			return `<p>${trimmed.replace(/\n/g, "<br />")}</p>`;
		})
		.filter(Boolean)
		.join("");
}

export function splitIntoChapters(rawHtml: string, fallbackTitle: string): Chapter[] {
	const cleanedHtml = rawHtml
		.replace(/(<p>\s*<\/p>){2,}/gi, "<p><br></p>")
		.trim();

	if (typeof DOMParser !== "undefined" && cleanedHtml) {
		const doc = new DOMParser().parseFromString(`<div>${cleanedHtml}</div>`, "text/html");
		const root = doc.body.firstElementChild;

		if (root) {
			const blocks = Array.from(root.querySelectorAll("h1, h2, p, div"));

			for (const el of blocks) {
				if (el.tagName === "DIV" && el.querySelector("p, div, h1, h2, h3")) continue;
				if (el.querySelector("img, figure, table")) continue;

				const text = (el.textContent || "").replace(/\s+/g, " ").trim();
				if (!text || text.length > 120) continue;

				if (el.tagName === "H1" || CHAPTER_PATTERN.test(text)) {
					if (el.tagName !== "H1") {
						const h1 = doc.createElement("h1");
						h1.setAttribute("data-chapter-heading", "true");
						h1.innerHTML = el.innerHTML;
						el.replaceWith(h1);
					} else {
						el.setAttribute("data-chapter-heading", "true");
					}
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
