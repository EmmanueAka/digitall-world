import {
	Chapter,
	CoverDesignState,
	CoverThemeKey,
	HeadingStyleKey,
	PageLayoutConfig,
	PaperStock,
	TrimSize,
} from "@/components/studio/types";
import { getPageGeometry } from "./pageDimension";
import { resolveMediaUrlsInHtml, uploadBlobToCloudflareR2 } from "./mediaStore";
import { formatPageNumber } from "@/utils/pageNumbering";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } from "docx";
import { createClient } from "@/utils/supabase/client";

export interface ExportBookPayload {
	bookTitle: string;
	subtitle: string;
	authorName: string;
	backBlurb: string;
	trimSize: TrimSize;
	lineSpacing: number;
	paperStock?: PaperStock;
	headingStyle?: HeadingStyleKey;
	coverTheme?: CoverThemeKey;
	coverBackground?: string;
	dropCapsEnabled: boolean;
	pageLayout: PageLayoutConfig;
	coverDesign?: CoverDesignState;
	chapters: Chapter[];
	projectId?: string;
}

function blobToDataUrl(blob: Blob): Promise<string> {
	return new Promise((resolve) => {
		const reader = new FileReader();
		reader.onload = () =>
			resolve(typeof reader.result === "string" ? reader.result : "");
		reader.onerror = () => resolve("");
		reader.readAsDataURL(blob);
	});
}

async function hydrateMediaInHtml(html: string): Promise<string> {
	if (typeof DOMParser === "undefined" || !html) return html;

	const withResolvedUrls = await resolveMediaUrlsInHtml(html);
	const doc = new DOMParser().parseFromString(`<div>${withResolvedUrls}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return withResolvedUrls;

	const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img"));
	for (const img of imgs) {
		const src = img.getAttribute("src") || "";
		if (src.startsWith("blob:") || src.startsWith("https://")) {
			try {
				const res = await fetch(src);
				if (res.ok) {
					const blob = await res.blob();
					const dataUrl = await blobToDataUrl(blob);
					if (dataUrl) img.setAttribute("src", dataUrl);
				}
			} catch {
				// Keep existing URL if CORS/fetch fails
			}
		}
	}

	return root.innerHTML;
}

function sanitizeFilename(value: string): string {
	return (
		(value || "Manuscript")
			.replace(/[<>:"/\\|?*]+/g, "")
			.replace(/\s+/g, "_")
			.replace(/\.+$/g, "")
			.slice(0, 120) || "Manuscript"
	);
}

function htmlToPlainText(html: string): string {
	if (typeof DOMParser !== "undefined") {
		const doc = new DOMParser().parseFromString(html, "text/html");
		return (
			doc.body.textContent?.replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim() || ""
		);
	}
	return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}
function createVisualExportFallback(
	payload: ExportBookPayload,
	includeCover: boolean,
	includeManuscript: boolean
): HTMLElement[] {
	const geo = getPageGeometry(payload.trimSize);
	const zones = payload.coverDesign?.zonesOverrides || {};
	const title = payload.coverDesign?.titleOverride ?? payload.bookTitle;
	const author = payload.coverDesign?.authorOverride ?? payload.authorName;
	const frontBackground = payload.coverDesign?.customFrontBgUrl;
	const backBackground = payload.coverDesign?.customBackBgUrl;

	const root = document.createElement("div");
	root.style.position = "fixed";
	root.style.left = "-10000px";
	root.style.top = "0";
	root.style.zIndex = "-1";
	document.body.appendChild(root);

	const createCover = (side: "front" | "back") => {
		const cover = document.createElement("div");
		cover.style.width = `${geo.widthPx}px`;
		cover.style.height = `${geo.heightPx}px`;
		cover.style.position = "relative";
		cover.style.overflow = "hidden";
		cover.style.background = "#0a3d62";
		cover.style.boxSizing = "border-box";
		cover.style.padding = `${geo.marginY}px ${geo.marginX}px`;

		const backgroundUrl = side === "front" ? frontBackground : backBackground;
		if (backgroundUrl) {
			const background = document.createElement("img");
			background.src = backgroundUrl;
			background.alt = `${side} cover background`;
			const prefix = side === "front" ? "front" : "back";
			const opacity =
				(zones[`${prefix}BackgroundOpacity` as keyof typeof zones] as number | undefined) ?? 100;
			const scale =
				(zones[`${prefix}BackgroundScale` as keyof typeof zones] as number | undefined) ?? 100;
			const positionX =
				(zones[`${prefix}BackgroundPositionX` as keyof typeof zones] as number | undefined) ?? 50;
			const positionY =
				(zones[`${prefix}BackgroundPositionY` as keyof typeof zones] as number | undefined) ?? 50;
			const blur =
				(zones[`${prefix}BackgroundBlur` as keyof typeof zones] as number | undefined) ?? 0;
			const brightness =
				(zones[`${prefix}BackgroundBrightness` as keyof typeof zones] as number | undefined) ?? 100;
			const contrast =
				(zones[`${prefix}BackgroundContrast` as keyof typeof zones] as number | undefined) ?? 100;
			const grayscale =
				(zones[`${prefix}BackgroundGrayscale` as keyof typeof zones] as number | undefined) ?? 0;
			background.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${positionX}% ${positionY}%;transform:scale(${scale / 100});transform-origin:${positionX}% ${positionY}%;opacity:${opacity / 100};filter:blur(${blur}px) brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%);pointer-events:none;`;
			cover.appendChild(background);
		}

		const overlayImages =
			payload.coverDesign?.overlayImages?.filter((image) => image.targetSide === side) || [];
		for (const image of overlayImages) {
			const overlay = document.createElement("img");
			overlay.src = image.src;
			overlay.alt = `${side} cover artwork`;
			overlay.style.cssText = `position:absolute;left:${image.xPercent}%;top:${image.yPercent}%;width:${image.widthPx}px;transform:translate(-50%,-50%);opacity:${image.opacity};object-fit:contain;pointer-events:none;`;
			cover.appendChild(overlay);
		}

		if (side === "front") {
			const titleTextShadowPreset = zones.frontTextShadowPreset || "none";
			const shadowColor = zones.frontTextShadowColor || "#000000";
			const shadowBlur = zones.frontTextShadowBlur ?? 6;
			const shadowX = zones.frontTextShadowOffsetX ?? 0;
			const shadowY = zones.frontTextShadowOffsetY ?? 3;
			const textShadow =
				titleTextShadowPreset === "soft"
					? `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowColor}`
					: titleTextShadowPreset === "hard"
						? `${shadowX}px ${shadowY}px 0 ${shadowColor}`
						: titleTextShadowPreset === "glow"
							? `0 0 ${shadowBlur}px ${shadowColor}`
							: "none";

			const titleTop =
				zones.frontTitleAlign === "top"
					? `${geo.marginY}px`
					: zones.frontTitleAlign === "center"
						? "44%"
						: "auto";
			const titleBottom =
				zones.frontTitleAlign === "bottom" ? `${geo.marginY + 64}px` : "auto";

			const titleBlock = document.createElement("div");
			titleBlock.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;top:${titleTop};bottom:${titleBottom};text-align:center;transform:${zones.frontTitleAlign === "center" ? "translateY(-50%)" : "none"};color:${zones.frontTitleColor || "#ffffff"};font-family:'${zones.frontTitleFont || "Cinzel"}',Georgia,serif;font-size:${zones.frontTitleSizePx || 30}px;font-weight:800;text-transform:uppercase;white-space:pre-line;text-shadow:${textShadow};`;
			titleBlock.textContent = title;
			cover.appendChild(titleBlock);

			const subtitleTop = zones.frontTitleAlign === "center" ? "52%" : "auto";
			const subtitleBottom =
				zones.frontTitleAlign === "bottom"
					? `${geo.marginY + 32}px`
					: zones.frontTitleAlign === "top"
						? "auto"
						: "44px";

			const subtitle = document.createElement("div");
			subtitle.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;top:${subtitleTop};bottom:${subtitleBottom};text-align:center;color:${zones.frontSubtitleColor || "#fde68a"};font-size:${zones.frontSubtitleSizePx || 14}px;white-space:pre-line;text-shadow:${textShadow};`;
			subtitle.textContent = payload.coverDesign?.subtitleOverride ?? payload.subtitle;
			cover.appendChild(subtitle);

			const authorElement = document.createElement("div");
			authorElement.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;${zones.frontAuthorAlign === "top" ? `top:${geo.marginY}px` : `bottom:${geo.marginY}px`};text-align:center;color:${zones.frontAuthorColor || "#fbbf24"};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.18em;white-space:pre-line;text-shadow:${textShadow};`;
			authorElement.textContent = author;
			cover.appendChild(authorElement);
		} else {
			const back = document.createElement("div");
			back.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;top:${zones.backBlurbTopPaddingPx || 24}px;color:${zones.backTextColor || "#f8fafc"};font-family:Georgia,serif;font-size:11px;line-height:1.6;white-space:pre-wrap;`;
			if (payload.coverDesign?.hookHeadline) {
				const hook = document.createElement("h3");
				hook.style.cssText = `margin:0 0 8px;color:${zones.backAccentColor || "#fbbf24"};font-size:13px;text-transform:uppercase;`;
				hook.textContent = payload.coverDesign.hookHeadline;
				back.appendChild(hook);
			}
			const blurb = document.createElement("p");
			blurb.textContent = payload.backBlurb;
			back.appendChild(blurb);

			const isbn = document.createElement("div");
			isbn.style.cssText =
				"position:absolute;z-index:20;right:18px;bottom:18px;background:white;color:#0f172a;padding:8px;font-size:9px;text-align:center;";
			isbn.textContent = `ISBN ${payload.coverDesign?.isbnCode || "978-1-958412-04-6"}`;
			cover.appendChild(back);
			cover.appendChild(isbn);
		}

		return cover;
	};

	const front = includeCover ? createCover("front") : null;
	const back = includeCover ? createCover("back") : null;
	if (front) {
		front.dataset.exportKind = "cover";
		root.appendChild(front);
	}
	if (back) {
		back.dataset.exportKind = "cover";
		root.appendChild(back);
	}
	const isCreamPaper = (payload.paperStock || "60# Cream") === "60# Cream";
	const paperBgHex = isCreamPaper ? "#fbf8f1" : "#ffffff";
	const headingStyleCss: Record<HeadingStyleKey, string> = {
		"classic-serif":
			"font-family:Georgia,serif;font-size:24px;font-weight:700;color:#0f172a;margin:0 0 16px;",
		"modern-editorial":
			"font-family:sans-serif;font-size:24px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;border-left:4px solid #0a3d62;padding-left:12px;color:#0f172a;margin:0 0 16px;",
		"minimal-centered":
			"font-family:Georgia,serif;font-size:20px;font-weight:600;text-transform:uppercase;letter-spacing:0.2em;text-align:center;color:#1e293b;margin:0 0 20px;",
		"ornamental-chapter":
			"font-family:Georgia,serif;font-size:24px;font-weight:700;text-align:center;border-top:1px solid rgba(180,83,9,0.3);border-bottom:1px solid rgba(180,83,9,0.3);padding:10px 0;color:#0f172a;margin:0 0 20px;",
		"dramatic-act-scene":
			"font-family:monospace;font-size:20px;font-weight:700;text-transform:uppercase;letter-spacing:0.24em;text-align:center;color:#0f172a;margin:0 0 20px;",
	};

	const pages: HTMLElement[] = [];
	const totalPages = Math.max(1, payload.chapters.length);

	payload.chapters.forEach((chapter, idx) => {
		const pageNum = chapter.pageStart || idx + 1;
		const page = document.createElement("article");
		page.style.cssText = `width:${geo.widthPx}px;height:${geo.heightPx}px;padding:${geo.marginY}px ${geo.marginX}px;box-sizing:border-box;background:${paperBgHex};color:#1e293b;font-family:Georgia,serif;font-size:15.5px;line-height:${payload.lineSpacing || 1.62};display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;`;

		const header = document.createElement("div");
		header.style.cssText =
			"display:flex;align-items:center;justify-content:space-between;font-size:10px;text-transform:uppercase;letter-spacing:0.1em;color:#94a3b8;border-bottom:1px solid rgba(226,232,240,0.7);padding-bottom:8px;margin-bottom:24px;";
		const leftSpan = document.createElement("span");
		leftSpan.textContent = payload.pageLayout?.headerLeft?.trim() || chapter.title || "";
		const rightSpan = document.createElement("span");
		if (
			payload.pageLayout?.pageNumberPosition === "header-right" &&
			payload.pageLayout?.showPageNumbers !== false
		) {
			rightSpan.style.cssText = "font-weight:600;color:#64748b;";
			rightSpan.textContent = formatPageNumber(
				pageNum,
				totalPages,
				payload.pageLayout?.pageNumberStyle || "numeric",
				payload.pageLayout?.pageNumberFormat || "number-only"
			);
		} else {
			rightSpan.textContent = payload.pageLayout?.headerRight?.trim() || title;
		}
		header.append(leftSpan, rightSpan);
		page.appendChild(header);

		const main = document.createElement("div");
		main.style.cssText = "flex:1;overflow:hidden;";
		if (chapter.title) {
			const heading = document.createElement("h2");
			heading.style.cssText = headingStyleCss[payload.headingStyle || "classic-serif"];
			heading.textContent = chapter.title;
			main.appendChild(heading);
		}
		const body = document.createElement("div");
		body.style.cssText = `line-height:${payload.lineSpacing || 1.62};`;
		const rawHtml = chapter.content || "";
		body.innerHTML = /<[a-z][\s\S]*>/i.test(rawHtml)
			? rawHtml
			: rawHtml
				.split(/\n{2,}/)
				.map((p) => `<p style="margin-bottom:12px;">${p.replace(/\n/g, "<br />")}</p>`)
				.join("");

		if (payload.dropCapsEnabled && idx === 0) {
			const firstP = body.querySelector("p");
			if (firstP && firstP.textContent?.trim()) {
				const txt = firstP.textContent.trim();
				firstP.innerHTML = `<span style="float:left;font-size:48px;font-weight:700;line-height:0.82;padding-right:10px;padding-top:4px;color:#0a3d62;">${txt[0]}</span>${firstP.innerHTML.replace(txt[0], "")}`;
			}
		}
		main.appendChild(body);
		page.appendChild(main);

		const footer = document.createElement("div");
		footer.style.cssText =
			"display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#94a3b8;border-top:1px solid rgba(226,232,240,0.7);padding-top:10px;margin-top:24px;";
		const formattedNum =
			payload.pageLayout?.showPageNumbers !== false
				? formatPageNumber(
					pageNum,
					totalPages,
					payload.pageLayout?.pageNumberStyle || "numeric",
					payload.pageLayout?.pageNumberFormat || "number-only"
				)
				: "";
		if (payload.pageLayout?.pageNumberPosition === "footer-left" && formattedNum) {
			const numEl = document.createElement("span");
			numEl.style.cssText = "font-weight:600;color:#475569;";
			numEl.textContent = formattedNum;
			footer.appendChild(numEl);
		}
		const footerTextEl = document.createElement("span");
		footerTextEl.textContent = payload.pageLayout?.footerText || "";
		footer.appendChild(footerTextEl);
		if (
			(payload.pageLayout?.pageNumberPosition === "footer-center" ||
				!payload.pageLayout?.pageNumberPosition) &&
			formattedNum
		) {
			const numEl = document.createElement("span");
			numEl.style.cssText = "font-weight:600;color:#475569;margin:0 auto;";
			numEl.textContent = formattedNum;
			footer.appendChild(numEl);
		}
		if (payload.pageLayout?.pageNumberPosition === "footer-right" && formattedNum) {
			const numEl = document.createElement("span");
			numEl.style.cssText = "font-weight:600;color:#475569;";
			numEl.textContent = formattedNum;
			footer.appendChild(numEl);
		}
		page.appendChild(footer);

		if (includeManuscript) {
			page.dataset.exportKind = "page";
			root.appendChild(page);
			pages.push(page);
		}
	});

	return [...(front ? [front] : []), ...(back ? [back] : []), ...pages];
}

function triggerBlobDownload(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}

async function archiveExportToR2(
	blob: Blob,
	filename: string,
	projectId?: string,
	column: "export_zip_url" | "export_epub_url" = "export_zip_url"
): Promise<string | null> {
	const r2Url = await uploadBlobToCloudflareR2(blob, filename, "exports");
	if (r2Url && projectId) {
		const supabase = createClient();
		const {
			data: { user },
		} = await supabase.auth.getUser();

		if (user) {
			const { error } = await supabase.from("book_projects").upsert(
				{
					id: projectId,
					user_id: user.id,
					[column]: r2Url,
					updated_at: new Date().toISOString(),
				},
				{ onConflict: "id" }
			);
			if (error) {
				console.error(`[Supabase] Failed to save ${column}:`, error.message);
			}
		}
	}
	return r2Url;
}
export async function exportBookAsTxt(payload: ExportBookPayload): Promise<void> {
	const plainText = payload.chapters
		.map((chapter) => {
			const parser = typeof DOMParser !== "undefined" ? new DOMParser() : null;
			const doc = parser ? parser.parseFromString(chapter.content, "text/html") : null;
			const body =
				doc?.body?.textContent?.trim() ||
				chapter.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
			return `${chapter.title || ""}\n\n${body}`.trim();
		})
		.join("\n\n---\n\n");
	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript";
	const safeName = sanitizeFilename(displayTitle);
	triggerBlobDownload(
		new Blob([`${displayTitle}\n${payload.authorName}\n\n${plainText}`], {
			type: "text/plain;charset=utf-8",
		}),
		`${safeName}.txt`
	);
}

export async function exportBookAsPdf(payload: ExportBookPayload): Promise<void> {
	const [{ jsPDF }, html2canvasModule] = await Promise.all([
		import("jspdf"),
		import("html2canvas"),
	]);
	const html2canvas = html2canvasModule.default;

	const pdfElements: HTMLElement[] = [];
	const coverFront = document.querySelector<HTMLElement>("[data-cover-panel='front']");
	const coverBack = document.querySelector<HTMLElement>("[data-cover-panel='back']");
	if (coverFront) pdfElements.push(coverFront);
	if (coverBack) pdfElements.push(coverBack);

	const manuscriptPages = Array.from(
		document.querySelectorAll<HTMLElement>("article[aria-label^='Page ']")
	);
	pdfElements.push(...manuscriptPages);

	const createdFallbackElements: HTMLElement[] = [];
	if (!coverFront && !coverBack) {
		const fallbackCovers = createVisualExportFallback(
			payload,
			true,
			manuscriptPages.length === 0
		);
		createdFallbackElements.push(...fallbackCovers);
		pdfElements.splice(0, 0, ...fallbackCovers);
	} else if (manuscriptPages.length === 0) {
		const fallbackPages = createVisualExportFallback(payload, false, true);
		createdFallbackElements.push(...fallbackPages);
		pdfElements.push(...fallbackPages);
	}

	if (document.fonts?.ready) await document.fonts.ready;

	const geo = getPageGeometry(payload.trimSize);
	const widthPt = geo.widthPx * 0.75;
	const heightPt = geo.heightPx * 0.75;
	const pdf = new jsPDF({
		orientation: widthPt > heightPt ? "landscape" : "portrait",
		unit: "pt",
		format: [widthPt, heightPt],
	});

	let addedPage = false;
	for (const element of pdfElements) {
		const captureWidth = Math.max(
			1,
			Math.round(element.offsetWidth || element.scrollWidth || 576)
		);
		const captureHeight = Math.max(
			1,
			Math.round(element.offsetHeight || element.scrollHeight || 864)
		);
		element.style.width = `${captureWidth}px`;
		element.style.height = `${captureHeight}px`;

		const canvas = await html2canvas(element, {
			scale: 2,
			useCORS: true,
			backgroundColor: "#ffffff",
			logging: false,
			width: captureWidth,
			height: captureHeight,
			windowWidth: captureWidth,
			windowHeight: captureHeight,
		});
		const imageData = canvas.toDataURL("image/jpeg", 0.96);
		if (addedPage) {
			pdf.addPage([widthPt, heightPt], widthPt > heightPt ? "landscape" : "portrait");
		}
		const pageWidth = pdf.internal.pageSize.getWidth();
		const pageHeight = pdf.internal.pageSize.getHeight();
		pdf.addImage(imageData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
		addedPage = true;
	}

	if (!addedPage) {
		pdf.text(payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript", 36, 48);
	}

	pdf.save(
		`${sanitizeFilename(payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript")}.pdf`
	);
	const fallbackRoot = createdFallbackElements[0]?.parentElement;
	fallbackRoot?.remove();
	createdFallbackElements.forEach((element) => element.remove());
}

export async function exportBookAsWordDoc(payload: ExportBookPayload): Promise<void> {
	const hydratedChapters = await Promise.all(
		payload.chapters.map(async (ch) => ({
			...ch,
			content: await hydrateMediaInHtml(ch.content),
		}))
	);

	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle;
	const displayAuthor = payload.coverDesign?.authorOverride || payload.authorName;

	const doc = new Document({
		sections: [
			{
				properties: {},
				children: [
					new Paragraph({
						children: [new TextRun({ text: displayTitle, bold: true, size: 48 })],
						alignment: "center",
						spacing: { after: 240 },
					}),
					new Paragraph({
						children: [new TextRun({ text: `By ${displayAuthor}`, italics: true, size: 24 })],
						alignment: "center",
						pageBreakBefore: false,
					}),
					new Paragraph({ children: [new PageBreak()] }),
					...hydratedChapters.flatMap((chapter) => [
						...(chapter.title
							? [
								new Paragraph({
									text: chapter.title,
									heading: HeadingLevel.HEADING_1,
									spacing: { before: 240, after: 120 },
								}),
							]
							: []),
						...htmlToPlainText(chapter.content)
							.split(/\n{2,}/)
							.map(
								(paragraph) =>
									new Paragraph({
										children: [new TextRun(paragraph.trim())],
										spacing: { after: 160 },
									})
							),
						new Paragraph({ children: [new PageBreak()] }),
					]),
				],
			},
		],
	});
	const blob = await Packer.toBlob(doc);
	triggerBlobDownload(blob, `${sanitizeFilename(displayTitle)}.docx`);
}
export async function exportBookAsEpub(payload: ExportBookPayload): Promise<void> {
	const JSZip = (await import("jszip")).default;
	const zip = new JSZip();

	const hydratedChapters = await Promise.all(
		payload.chapters.map(async (ch) => ({
			...ch,
			content: await hydrateMediaInHtml(ch.content),
		}))
	);

	const displayTitle =
		payload.coverDesign?.titleOverride || payload.bookTitle || "Untitled Book";
	const displayAuthor =
		payload.coverDesign?.authorOverride || payload.authorName || "Author";
	const bookUuid = `urn:uuid:${Date.now()}`;

	zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
	zip.file(
		"META-INF/container.xml",
		`<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
	);

	const manifestItems: string[] = [];
	const spineItems: string[] = [];
	const navLinks: string[] = [];

	hydratedChapters.forEach((ch, idx) => {
		const id = `chap_${idx + 1}`;
		const fileName = `${id}.xhtml`;
		const cleanXhtmlBody = ch.content
			.replace(/<br\s*>/gi, "<br />")
			.replace(/<hr\s*>/gi, "<hr />")
			.replace(/<img([^>]*?)(?<!\/)>/gi, "<img$1 />")
			.replace(/&nbsp;/g, "&#160;");

		zip.file(
			`OEBPS/${fileName}`,
			`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://w3.org">
<head><title>${ch.title || `Section ${idx + 1}`}</title></head>
<body style="font-family: Georgia, serif; line-height: 1.6; padding: 1em;">
  ${ch.title ? `<h1>${ch.title}</h1>` : ""}
  ${cleanXhtmlBody}
</body>
</html>`
		);

		manifestItems.push(
			`<item id="${id}" href="${fileName}" media-type="application/xhtml+xml"/>`
		);
		spineItems.push(`<itemref idref="${id}"/>`);
		navLinks.push(`<li><a href="${fileName}">${ch.title || `Section ${idx + 1}`}</a></li>`);
	});

	zip.file(
		"OEBPS/nav.xhtml",
		`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://w3.org" xmlns:epub="http://idpf.org">
<head><title>Navigation</title></head>
<body><nav epub:type="toc"><h1>Table of Contents</h1><ol>${navLinks.join("\n")}</ol></nav></body>
</html>`
	);

	zip.file(
		"OEBPS/content.opf",
		`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://idpf.org" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org">
    <dc:identifier id="BookId">${bookUuid}</dc:identifier>
    <dc:title>${escapeXml(displayTitle)}</dc:title>
    <dc:creator>${escapeXml(displayAuthor)}</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    ${manifestItems.join("\n    ")}
  </manifest>
  <spine>
    ${spineItems.join("\n    ")}
  </spine>
</package>`
	);

	const epubBlob = await zip.generateAsync({
		type: "blob",
		mimeType: "application/epub+zip",
	});

	const epubFilename = `${sanitizeFilename(displayTitle)}.epub`;
	triggerBlobDownload(epubBlob, epubFilename);
	void archiveExportToR2(epubBlob, epubFilename, payload.projectId, "export_epub_url");
}

async function captureLiveNodeAsJpeg(
	element: HTMLElement,
	widthPx: number,
	heightPx: number,
	pixelRatio = 2
): Promise<Blob> {
	const imgs = Array.from(element.querySelectorAll<HTMLImageElement>("img"));
	for (const img of imgs) {
		const src = img.getAttribute("src") || "";
		if (src && !src.startsWith("data:")) {
			try {
				const res = await fetch(src);
				if (res.ok) {
					const blob = await res.blob();
					const dataUrl = await blobToDataUrl(blob);
					if (dataUrl) img.setAttribute("src", dataUrl);
				}
			} catch {
				img.removeAttribute("src");
			}
		}
	}

	try {
		const { toJpeg } = await import("html-to-image");
		const dataUrl = await toJpeg(element, {
			quality: 0.94,
			width: widthPx,
			height: heightPx,
			pixelRatio,
			cacheBust: false,
			skipFonts: true,
			backgroundColor: "#ffffff",
			style: {
				transform: "none",
				margin: "0",
			},
		});
		const response = await fetch(dataUrl);
		return await response.blob();
	} catch (err) {
		console.warn("[Export] html-to-image failed, falling back to html2canvas:", err);
		const html2canvas = (await import("html2canvas")).default;
		const canvas = await html2canvas(element, {
			scale: pixelRatio,
			useCORS: true,
			backgroundColor: "#ffffff",
			logging: false,
			width: widthPx,
			height: heightPx,
			windowWidth: widthPx,
			windowHeight: heightPx,
		});
		return await new Promise<Blob>((resolve) => {
			canvas.toBlob((b) => resolve(b || new Blob()), "image/jpeg", 0.94);
		});
	}
}
export async function exportBookBundleAsZip(payload: ExportBookPayload): Promise<void> {
	const [{ jsPDF }, JSZipModule, { paginateHtmlByDom }] = await Promise.all([
		import("jspdf"),
		import("jszip"),
		import("@/utils/bookPaginator"),
	]);
	const JSZip = JSZipModule.default;
	const zip = new JSZip();

	if (document.fonts?.ready) await document.fonts.ready;

	const geo = getPageGeometry(payload.trimSize);
	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript";
	const safeName = sanitizeFilename(displayTitle);

	const stageHost = document.createElement("div");
	stageHost.style.cssText = `position:fixed;top:0;left:0;width:${geo.widthPx * 2 + 120}px;height:${geo.heightPx}px;overflow:hidden;pointer-events:none;z-index:-9999;background:#ffffff;`;
	document.body.appendChild(stageHost);

	try {
		// 1. Export Full-Wrap Cover (Back + Spine + Front) as 1 JPG
		try {
			const liveCoverSpread = document.querySelector<HTMLElement>("[data-cover-spread='true']");
			if (liveCoverSpread) {
				const clonedSpread = liveCoverSpread.cloneNode(true) as HTMLElement;
				const spreadWidth = Math.max(
					1,
					Math.round(liveCoverSpread.offsetWidth || geo.widthPx * 2 + 32)
				);
				const spreadHeight = Math.max(1, Math.round(liveCoverSpread.offsetHeight || geo.heightPx));
				clonedSpread.style.width = `${spreadWidth}px`;
				clonedSpread.style.height = `${spreadHeight}px`;
				stageHost.innerHTML = "";
				stageHost.appendChild(clonedSpread);

				const fullWrapJpg = await captureLiveNodeAsJpeg(clonedSpread, spreadWidth, spreadHeight, 2);
				if (fullWrapJpg.size > 0) {
					zip.file(`${safeName}_Full_Wrap_Cover.jpg`, fullWrapJpg);
				}
			} else {
				const fallbackCoverNodes = createVisualExportFallback(payload, true, false);
				if (fallbackCoverNodes.length >= 2) {
					const spinePx = Math.max(28, Math.round(payload.chapters.length * 0.15));
					const spreadWidth = geo.widthPx * 2 + spinePx;
					const spreadWrapper = document.createElement("div");
					spreadWrapper.style.cssText = `display:flex;align-items:stretch;width:${spreadWidth}px;height:${geo.heightPx}px;background:#0a3d62;`;

					const spineEl = document.createElement("div");
					spineEl.style.cssText = `width:${spinePx}px;height:${geo.heightPx}px;background:#071e32;color:#fbbf24;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;transform:rotate(180deg);font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;`;
					spineEl.textContent = `${displayTitle} • ${payload.coverDesign?.authorOverride || payload.authorName}`;

					spreadWrapper.append(fallbackCoverNodes[1], spineEl, fallbackCoverNodes[0]);
					stageHost.innerHTML = "";
					stageHost.appendChild(spreadWrapper);

					const fullWrapJpg = await captureLiveNodeAsJpeg(
						spreadWrapper,
						spreadWidth,
						geo.heightPx,
						2
					);
					if (fullWrapJpg.size > 0) {
						zip.file(`${safeName}_Full_Wrap_Cover.jpg`, fullWrapJpg);
					}
					fallbackCoverNodes[0].parentElement?.remove();
				}
			}
		} catch (coverErr) {
			console.error("[Export] Cover capture failed, continuing with interior PDF:", coverErr);
		}

		// 2. Hydrate media & paginate the full manuscript into exact trim-size pages
		const hydratedChapters = await Promise.all(
			payload.chapters.map(async (ch) => ({
				...ch,
				content: await hydrateMediaInHtml(ch.content || ""),
			}))
		);

		const combinedHtml = hydratedChapters.map((c) => c.content).join("");
		const printableWidth = geo.widthPx - geo.marginX * 2;
		const headerFooterReserve = 96;
		const firstPageBodyHeight = Math.max(140, geo.contentHeightPx - headerFooterReserve - 44);
		const nextPagesBodyHeight = Math.max(160, geo.contentHeightPx - headerFooterReserve);
		const computedLineHeight = Math.round(15.5 * (payload.lineSpacing || 1.62));

		const paginatedSlices = paginateHtmlByDom(
			combinedHtml,
			printableWidth,
			firstPageBodyHeight,
			nextPagesBodyHeight,
			15.5,
			computedLineHeight,
			"justify",
			payload.dropCapsEnabled
		);

		const virtualChapters: Chapter[] = paginatedSlices.map((sliceHtml, idx) => ({
			id: `export-page-${idx + 1}`,
			title: idx === 0 ? hydratedChapters[0]?.title || "" : "",
			subtitle: "",
			pageStart: idx + 1,
			content: sliceHtml,
		}));

		const pageElements = createVisualExportFallback(
			{ ...payload, chapters: virtualChapters },
			false,
			true
		);
		const fallbackRoot = pageElements[0]?.parentElement;

		const widthPt = geo.widthPx * 0.75;
		const heightPt = geo.heightPx * 0.75;
		const pdf = new jsPDF({
			orientation: widthPt > heightPt ? "landscape" : "portrait",
			unit: "pt",
			format: [widthPt, heightPt],
		});

		for (let i = 0; i < pageElements.length; i++) {
			const pageEl = pageElements[i];
			stageHost.innerHTML = "";
			stageHost.appendChild(pageEl);

			const pageJpgBlob = await captureLiveNodeAsJpeg(pageEl, geo.widthPx, geo.heightPx, 2);
			const pageDataUrl = await blobToDataUrl(pageJpgBlob);

			if (i > 0) {
				pdf.addPage([widthPt, heightPt], widthPt > heightPt ? "landscape" : "portrait");
			}
			if (pageDataUrl && pageDataUrl.startsWith("data:image/")) {
				pdf.addImage(pageDataUrl, "JPEG", 0, 0, widthPt, heightPt, undefined, "FAST");
			}
		}

		fallbackRoot?.remove();

		const interiorPdfBlob = pdf.output("blob");
		zip.file(`${safeName}_Interior_${sanitizeFilename(payload.trimSize)}.pdf`, interiorPdfBlob);

		// 3. Download ZIP immediately first, then archive to R2 in the background
		const zipBlob = await zip.generateAsync({ type: "blob" });
		const zipFilename = `${safeName}_Print_Package.zip`;
		triggerBlobDownload(zipBlob, zipFilename);
		void archiveExportToR2(zipBlob, zipFilename, payload.projectId, "export_zip_url");
	} catch (err) {
		console.error("[Export] Print package ZIP export failed:", err);
		alert("Export failed. Check console for details.");
	} finally {
		stageHost.remove();
	}
}
