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

export function extractHeadingsFromHtml(html: string): HeadingNode[] {
	if (typeof DOMParser === "undefined") return [];
	const doc = new DOMParser().parseFromString(html, "text/html");
	const nodes = Array.from(doc.querySelectorAll("h1, h2, h3"));

	return nodes
		.map((el) => {
			const tag = el.tagName.toLowerCase();
			const level = (tag === "h1" ? 1 : tag === "h2" ? 2 : 3) as 1 | 2 | 3;
			const title = (el.textContent || "").replace(/\s+/g, " ").trim();
			return { level, title };
		})
		.filter((item) => item.title.length > 0);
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
				transform: number[];
				hasEOL?: boolean;
			}>;

			// Detect median font height on the page to classify H1 / H2 / body paragraphs
			const heights = items
				.map((it) => Math.abs(it.transform?.[3] || 0))
				.filter((h) => h > 4)
				.sort((a, b) => a - b);
			const bodyHeight = heights[Math.floor(heights.length * 0.5)] || 11;

			let pageHtml = "";
			let currentLine = "";
			let currentLineMaxHeight = 0;

			for (const item of items) {
				const h = Math.abs(item.transform?.[3] || bodyHeight);
				currentLine += item.str + (item.hasEOL ? "" : " ");
				currentLineMaxHeight = Math.max(currentLineMaxHeight, h);

				if (item.hasEOL) {
					const clean = currentLine.replace(/\s+/g, " ").trim();
					if (clean) {
						if (currentLineMaxHeight >= bodyHeight * 1.45 && clean.length < 120) {
							pageHtml += `<h1>${clean}</h1>`;
						} else if (currentLineMaxHeight >= bodyHeight * 1.2 && clean.length < 120) {
							pageHtml += `<h2>${clean}</h2>`;
						} else {
							pageHtml += `<p>${clean}</p>`;
						}
					}
					currentLine = "";
					currentLineMaxHeight = 0;
				}
			}
			if (currentLine.trim()) pageHtml += `<p>${currentLine.trim()}</p>`;
			if (pageHtml) pages.push(pageHtml);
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
	// Split on <h1> tags first, or explicit "Chapter / Part" headings
	const h1Regex =
		/(?:<h1[^>]*>[\s\S]*?<\/h1>|(?:<h2[^>]*>|<p[^>]*>|^)\s*(?:#{1,2}\s*)?(?:chapter|ch\.|part)\s+(?:\d+|[ivxlcdm]+)(?:\s*[:\-–—.]\s*[^<\r\n]*)?(?:<\/h2>|<\/p>|$))/gim;
	const matches = Array.from(rawHtml.matchAll(h1Regex));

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
