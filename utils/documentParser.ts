import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import {Chapter} from "@/components/studio/types";

if (typeof window !== "undefined") {
	pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

export async function parseManuscriptFile(file: File): Promise<string> {
	const ext = file.name.split(".").pop()?.toLowerCase();

	if (ext === "docx") {
		const arrayBuffer = await file.arrayBuffer();
		const result = await mammoth.extractRawText({ arrayBuffer });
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
				.replace(/\s+/g, " ");
			pages.push(pageText);
		}
		return pages.join("\n\n").trim();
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
	// Match lines starting with "Chapter 1", "CHAPTER I", "Ch. 1", "Part 1", or Markdown "# Chapter..."
	const headingRegex = /^(?:#{1,2}\s*)?(?:chapter|ch\.|part)\s+(?:\d+|[ivxlcdm]+)(?:\s*[:\-–—.]\s*.*)?$/gim;
	const matches = Array.from(rawText.matchAll(headingRegex));

	// If fewer than 2 chapter headings exist, keep the entire file as one flat document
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

	// Check if there is front-matter (Prologue / Preface / Introduction) before Chapter 1
	const firstHeadingIndex = matches[0].index ?? 0;
	const frontMatter = rawText.slice(0, firstHeadingIndex).trim();
	if (frontMatter.length > 60) {
		const wordCount = frontMatter.split(/\s+/).filter(Boolean).length;
		chapters.push({
			id: `ch-${Date.now()}-0`,
			title: "Front Matter / Prologue",
			subtitle: "Opening Section",
			pageStart: runningPage,
			content: frontMatter,
		});
		runningPage += Math.max(1, Math.ceil(wordCount / 250));
	}

	// Slice text between each detected chapter heading
	for (let i = 0; i < matches.length; i++) {
		const currentMatch = matches[i];
		const headingLine = currentMatch[0].replace(/^#+\s*/, "").trim();
		const startIdx = (currentMatch.index ?? 0) + currentMatch[0].length;
		const endIdx = i + 1 < matches.length ? matches[i + 1].index : rawText.length;

		const body = rawText.slice(startIdx, endIdx).trim();
		const wordCount = body.split(/\s+/).filter(Boolean).length;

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