import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import { Chapter } from "@/components/studio/types";
import { storeMediaAsset } from "@/utils/mediaStore";

if (typeof window !== "undefined") {
	pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

interface ExtractedImageAsset {
	mediaId: string;
	objectUrl: string;
}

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

	// Fallback: Capture vector-drawn charts/diagrams if no raster images were extracted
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

export async function parseManuscriptFile(file: File): Promise<string> {
	const ext = file.name.split(".").pop()?.toLowerCase();

	if (ext === "docx") {
		const arrayBuffer = await file.arrayBuffer();
		const result = await mammoth.convertToHtml(
			{ arrayBuffer },
			{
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


	if (ext === "pdf") {
		const arrayBuffer = await file.arrayBuffer();
		const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
		const pages: string[] = [];

		for (let i = 1; i <= pdf.numPages; i++) {
			const page = await pdf.getPage(i);
			const textContent = await page.getTextContent();
			const pageText = textContent.items
				.map((item: any) => item.str)
				.join(" ")
				.replace(/\s+/g, " ")
				.trim();

			const images = await extractPdfPageImages(page, pageText.length);
			const imagesHtml = images
				.map(
					({ mediaId, objectUrl }, idx) =>
						`<figure style="margin: 12px 0; text-align: center;"><img data-media-id="${mediaId}" src="${objectUrl}" alt="PDF Page ${i} Diagram ${idx + 1}" style="max-width: 100%; max-height: 220px; height: auto; border-radius: 4px; display: inline-block;" /></figure>`
				)
				.join("");

			const combinedPage = [pageText ? `<p>${pageText}</p>` : "", imagesHtml]
				.filter(Boolean)
				.join("");

			if (combinedPage) pages.push(combinedPage);
		}

		return pages.join("<br/>").trim();
	}

	if (ext === "epub") {
		const arrayBuffer = await file.arrayBuffer();
		const zip = await JSZip.loadAsync(arrayBuffer);
		const htmlFiles = Object.keys(zip.files).filter((name) =>
			/\.(xhtml|html|htm)$/i.test(name)
		);
		const sections: string[] = [];

		for (const filename of htmlFiles.sort()) {
			const rawHtml = await zip.files[filename].async("string");
			const plainText = rawHtml
				.replace(/<style[\s\S]*?<\/style>/gi, "")
				.replace(/<[^>]+>/g, " ")
				.replace(/\s+/g, " ")
				.trim();

			if (plainText) sections.push(plainText);
		}
		return sections.join("\n\n").trim();
	}

	return (await file.text()).trim();
}

export function splitIntoChapters(rawText: string, fallbackTitle: string): Chapter[] {
	const headingRegex =
		/(?:<h[1-3][^>]*>|<p[^>]*>|^)\s*(?:#{1,2}\s*)?(?:chapter|ch\.|part)\s+(?:\d+|[ivxlcdm]+)(?:\s*[:\-–—.]\s*[^<\r\n]*)?(?:<\/h[1-3]>|<\/p>|$)/gim;
	const matches = Array.from(rawText.matchAll(headingRegex));

	if (matches.length < 2) {
		return [
			{
				id: `ch-${Date.now()}-1`,
				title: fallbackTitle,
				subtitle: "Full Manuscript",
				pageStart: 1,
				content: rawText.trim(),
			},
		];
	}

	const chapters: Chapter[] = [];
	let runningPage = 1;

	const firstHeadingIndex = matches[0].index ?? 0;
	const frontMatter = rawText.slice(0, firstHeadingIndex).trim();
	const frontMatterPlain = frontMatter.replace(/<[^>]+>/g, " ").trim();

	if (frontMatterPlain.length > 60) {
		const wordCount = frontMatterPlain.split(/\s+/).filter(Boolean).length;
		chapters.push({
			id: `ch-${Date.now()}-0`,
			title: "Front Matter / Prologue",
			subtitle: "Opening Section",
			pageStart: runningPage,
			content: frontMatter,
		});
		runningPage += Math.max(1, Math.ceil(wordCount / 250));
	}

	for (let i = 0; i < matches.length; i++) {
		const currentMatch = matches[i];
		const headingLine = currentMatch[0]
			.replace(/<[^>]+>/g, "")
			.replace(/^#+\s*/, "")
			.trim();
		const startIdx = (currentMatch.index ?? 0) + currentMatch[0].length;
		const endIdx = i + 1 < matches.length ? matches[i + 1].index : rawText.length;

		const body = rawText.slice(startIdx, endIdx).trim();
		const bodyPlain = body.replace(/<[^>]+>/g, " ").trim();
		const wordCount = bodyPlain.split(/\s+/).filter(Boolean).length;

		chapters.push({
			id: `ch-${Date.now()}-${i + 1}`,
			title: headingLine,
			subtitle: `Section ${i + 1}`,
			pageStart: runningPage,
			content: body || " ",
		});

		runningPage += Math.max(1, Math.ceil(wordCount / 250));
	}

	return chapters;
}
