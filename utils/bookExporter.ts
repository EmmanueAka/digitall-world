import {
	Chapter,
	CoverDesignState,
	PageLayoutConfig,
	TrimSize,
} from "@/components/studio/types";
import { getPageGeometry } from "./pageDimension";
import { resolveMediaUrlsInHtml } from "./mediaStore";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } from "docx";

export interface ExportBookPayload {
	bookTitle: string;
	subtitle: string;
	authorName: string;
	backBlurb: string;
	trimSize: TrimSize;
	lineSpacing: number;
	dropCapsEnabled: boolean;
	pageLayout: PageLayoutConfig;
	coverDesign?: CoverDesignState;
	chapters: Chapter[];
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

	const withBlobUrls = await resolveMediaUrlsInHtml(html);
	const doc = new DOMParser().parseFromString(`<div>${withBlobUrls}</div>`, "text/html");
	const root = doc.body.firstElementChild;
	if (!root) return withBlobUrls;

	const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img"));
	for (const img of imgs) {
		const src = img.getAttribute("src") || "";
		if (src.startsWith("blob:")) {
			try {
				const res = await fetch(src);
				const blob = await res.blob();
				const dataUrl = await blobToDataUrl(blob);
				if (dataUrl) img.setAttribute("src", dataUrl);
			} catch {
				// Skip expired blob URL
			}
		}
	}

	return root.innerHTML;
}

function sanitizeFilename(value: string): string {
	return (value || "Manuscript")
		.replace(/[<>:"/\\|?*]+/g, "")
		.replace(/\s+/g, "_")
		.replace(/\.+$/g, "")
		.slice(0, 120) || "Manuscript";
}

function htmlToPlainText(html: string): string {
	if (typeof DOMParser !== "undefined") {
		const doc = new DOMParser().parseFromString(html, "text/html");
		return doc.body.textContent?.replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim() || "";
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

function createVisualExportFallback(payload: ExportBookPayload, includeCover: boolean, includeManuscript: boolean): HTMLElement[] {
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
			const opacity = (zones[`${prefix}BackgroundOpacity` as keyof typeof zones] as number | undefined) ?? 100;
			const scale = (zones[`${prefix}BackgroundScale` as keyof typeof zones] as number | undefined) ?? 100;
			const positionX = (zones[`${prefix}BackgroundPositionX` as keyof typeof zones] as number | undefined) ?? 50;
			const positionY = (zones[`${prefix}BackgroundPositionY` as keyof typeof zones] as number | undefined) ?? 50;
			const blur = (zones[`${prefix}BackgroundBlur` as keyof typeof zones] as number | undefined) ?? 0;
			const brightness = (zones[`${prefix}BackgroundBrightness` as keyof typeof zones] as number | undefined) ?? 100;
			const contrast = (zones[`${prefix}BackgroundContrast` as keyof typeof zones] as number | undefined) ?? 100;
			const grayscale = (zones[`${prefix}BackgroundGrayscale` as keyof typeof zones] as number | undefined) ?? 0;
			background.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${positionX}% ${positionY}%;transform:scale(${scale / 100});transform-origin:${positionX}% ${positionY}%;opacity:${opacity / 100};filter:blur(${blur}px) brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%);pointer-events:none;`;
			cover.appendChild(background);
		}

		const overlayImages = payload.coverDesign?.overlayImages?.filter((image) => image.targetSide === side) || [];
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
			const textShadow = titleTextShadowPreset === "soft"
				? `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowColor}`
				: titleTextShadowPreset === "hard"
					? `${shadowX}px ${shadowY}px 0 ${shadowColor}`
					: titleTextShadowPreset === "glow"
						? `0 0 ${shadowBlur}px ${shadowColor}`
						: "none";

			const titleBlock = document.createElement("div");
			titleBlock.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;top:${zones.frontTitleAlign === "top" ? geo.marginY : zones.frontTitleAlign === "center" ? "44%" : "auto"}%;bottom:${zones.frontTitleAlign === "bottom" ? `${geo.marginY}px` : "auto"};text-align:center;transform:${zones.frontTitleAlign === "center" ? "translateY(-50%)" : "none"};color:${zones.frontTitleColor || "#ffffff"};font-family:'${zones.frontTitleFont || "Cinzel"}',Georgia,serif;font-size:${zones.frontTitleSizePx || 30}px;font-weight:800;text-transform:uppercase;white-space:pre-line;text-shadow:${textShadow};`;
			titleBlock.textContent = title;
			cover.appendChild(titleBlock);

			const subtitle = document.createElement("div");
			subtitle.style.cssText = `position:absolute;z-index:20;left:${geo.marginX}px;right:${geo.marginX}px;top:${zones.frontTitleAlign === "center" ? "52%" : "auto"}%;bottom:${zones.frontTitleAlign === "bottom" ? `${geo.marginY + 48}px` : zones.frontTitleAlign === "top" ? "auto" : "44px"};text-align:center;color:${zones.frontSubtitleColor || "#fde68a"};font-size:${zones.frontSubtitleSizePx || 14}px;white-space:pre-line;text-shadow:${textShadow};`;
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
			isbn.style.cssText = "position:absolute;z-index:20;right:18px;bottom:18px;background:white;color:#0f172a;padding:8px;font-size:9px;text-align:center;";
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

	const pages: HTMLElement[] = [];
	for (const chapter of payload.chapters) {
		const page = document.createElement("article");
		page.style.cssText = `width:${geo.widthPx}px;height:${geo.heightPx}px;padding:${geo.marginY}px ${geo.marginX}px;box-sizing:border-box;background:white;color:#0f172a;font-family:Georgia,serif;font-size:11pt;line-height:${payload.lineSpacing || 1.62};overflow:hidden;`;
		if (chapter.title) {
			const heading = document.createElement("h1");
			heading.style.cssText = "font-size:18pt;margin:0 0 18px;border-bottom:1px solid #cbd5e1;padding-bottom:8px;";
			heading.textContent = chapter.title;
			page.appendChild(heading);
		}
		const body = document.createElement("div");
		body.innerHTML = chapter.content;
		page.appendChild(body);
		if (includeManuscript) {
			page.dataset.exportKind = "page";
			root.appendChild(page);
			pages.push(page);
		}
	}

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
export async function exportBookAsTxt(payload: ExportBookPayload): Promise<void> {
	const plainText = payload.chapters
		.map((chapter) => {
			const parser = typeof DOMParser !== "undefined" ? new DOMParser() : null;
			const doc = parser ? parser.parseFromString(chapter.content, "text/html") : null;
			const body = doc?.body?.textContent?.trim() || chapter.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
			return `${chapter.title || ""}\n\n${body}`.trim();
		})
		.join("\n\n---\n\n");
	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript";
	const safeName = sanitizeFilename(displayTitle);
	triggerBlobDownload(new Blob([`${displayTitle}\n${payload.authorName}\n\n${plainText}`], { type: "text/plain;charset=utf-8" }), `${safeName}.txt`);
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

	const manuscriptPages = Array.from(document.querySelectorAll<HTMLElement>("article[aria-label^='Page ']"));
	pdfElements.push(...manuscriptPages);

	const createdFallbackElements: HTMLElement[] = [];
	if (!coverFront && !coverBack) {
		const fallbackCovers = createVisualExportFallback(payload, true, manuscriptPages.length === 0);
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
		const captureWidth = Math.max(1, Math.round(element.offsetWidth || element.scrollWidth || 576));
		const captureHeight = Math.max(1, Math.round(element.offsetHeight || element.scrollHeight || 864));
		element.style.width = `${captureWidth}px`;
		element.style.height = `${captureHeight}px`;
		const liveElements = [element, ...Array.from(element.querySelectorAll<HTMLElement>("*"))];
		const originalStyles = new Map<HTMLElement, string>();
		for (const liveElement of liveElements) {
			originalStyles.set(liveElement, liveElement.style.cssText);
			const liveStyle = liveElement.style;
			const computedLiveStyle = window.getComputedStyle(liveElement);
			if (/gradient/i.test(computedLiveStyle.backgroundImage)) {
				liveStyle.setProperty("background-image", "none", "important");
				liveStyle.setProperty("background-color", "rgb(255, 255, 255)", "important");
			}
			for (const property of ["color", "background-color", "border-color", "outline-color", "text-decoration-color"] as const) {
				const value = window.getComputedStyle(liveElement).getPropertyValue(property);
				if (/\b(?:lab|lch|oklab|oklch|color-mix)\s*\(/i.test(value)) {
					liveStyle.setProperty(property, property === "color" ? "rgb(15, 23, 42)" : "rgba(0, 0, 0, 0)", "important");
				}
			}
		}

		const canvas = await html2canvas(element, {
			extraWidth: 0,
			extraHeight: 0,
			scale: 2,
			useCORS: true,
			backgroundColor: "#ffffff",
			logging: false,
			width: captureWidth,
			height: captureHeight,
			windowWidth: captureWidth,
			windowHeight: captureHeight,
			onclone: (clonedDocument) => {
				const clonedElements = Array.from(clonedDocument.querySelectorAll<HTMLElement>("*"));
				for (const clonedElement of clonedElements) {
					const inlineStyle = clonedElement.style;
					if (/gradient/i.test(inlineStyle.backgroundImage || "")) {
						inlineStyle.setProperty("background-image", "none", "important");
						inlineStyle.setProperty("background-color", "rgb(255, 255, 255)", "important");
					}
					for (const property of Array.from(inlineStyle)) {
						const value = inlineStyle.getPropertyValue(property);
						if (/\b(?:lab|lch|oklab|oklch|color-mix)\s*\(/i.test(value)) {
							const isTextProperty = property === "color";
							inlineStyle.setProperty(property, isTextProperty ? "rgb(15, 23, 42)" : "rgb(255, 255, 255)", inlineStyle.getPropertyPriority(property));
						}
					}

					const computedStyle = window.getComputedStyle(clonedElement);
					for (const property of ["color", "background-color", "border-color", "outline-color", "text-decoration-color"] as const) {
						const value = computedStyle.getPropertyValue(property);
						if (/\b(?:lab|lch|oklab|oklch|color-mix)\s*\(/i.test(value)) {
							inlineStyle.setProperty(property, property === "color" ? "rgb(15, 23, 42)" : "rgba(0, 0, 0, 0)", inlineStyle.getPropertyPriority(property));
						}
					}
				}
			},
		});
		const imageData = canvas.toDataURL("image/jpeg", 0.96);
		if (addedPage) pdf.addPage([widthPt, heightPt], widthPt > heightPt ? "landscape" : "portrait");
		const pageWidth = pdf.internal.pageSize.getWidth();
		const pageHeight = pdf.internal.pageSize.getHeight();
		pdf.addImage(imageData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
		for (const [liveElement, originalCssText] of originalStyles) {
			liveElement.style.cssText = originalCssText;
		}
		addedPage = true;
	}

	if (!addedPage) {
		pdf.text(payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript", 36, 48);
	}

	pdf.save(`${sanitizeFilename(payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript")}.pdf`);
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
		sections: [{
			properties: {},
			children: [
				new Paragraph({ children: [new TextRun({ text: displayTitle, bold: true, size: 48 })], alignment: "center", spacing: { after: 240 } }),
				new Paragraph({ children: [new TextRun({ text: `By ${displayAuthor}`, italics: true, size: 24 })], alignment: "center", pageBreakBefore: false }),
				new Paragraph({ children: [new PageBreak()] }),
				...hydratedChapters.flatMap((chapter) => [
					...(chapter.title ? [new Paragraph({ text: chapter.title, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } })] : []),
					...htmlToPlainText(chapter.content).split(/\n{2,}/).map((paragraph) => new Paragraph({ children: [new TextRun(paragraph.trim())], spacing: { after: 160 } })),
					new Paragraph({ children: [new PageBreak()] }),
				]),
			],
		}],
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
<html xmlns="http://www.w3.org/1999/xhtml">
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
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Navigation</title></head>
<body><nav epub:type="toc"><h1>Table of Contents</h1><ol>${navLinks.join("\n")}</ol></nav></body>
</html>`
	);

	zip.file(
		"OEBPS/content.opf",
		`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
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
	triggerBlobDownload(epubBlob, `${displayTitle.replace(/\s+/g, "_")}.epub`);
}

// Helper to safely render a DOM node to a clean Canvas without html2canvas gradient/oklch crashes
async function renderElementToCanvas(
	html2canvas: typeof import("html2canvas").default,
	element: HTMLElement,
	widthPx: number,
	heightPx: number
): Promise<HTMLCanvasElement> {
	return html2canvas(element, {
		scale: 2,
		useCORS: true,
		backgroundColor: "#ffffff",
		logging: false,
		width: widthPx,
		height: heightPx,
		windowWidth: widthPx,
		windowHeight: heightPx,
		onclone: (clonedDoc, clonedRoot) => {
			// Ensure the target root is visible and sized properly in the clone
			clonedRoot.style.display = "block";
			clonedRoot.style.visibility = "visible";
			clonedRoot.style.width = `${widthPx}px`;
			clonedRoot.style.height = `${heightPx}px`;
			clonedRoot.style.transform = "none";

			const allElements = [clonedRoot, ...Array.from(clonedRoot.querySelectorAll<HTMLElement>("*"))];
			for (const el of allElements) {
				const computed = clonedDoc.defaultView?.getComputedStyle(el);
				if (!computed) continue;

				// Fix CanvasGradient non-finite addColorStop error from CSS/Tailwind gradients
				if (computed.backgroundImage && /gradient/i.test(computed.backgroundImage)) {
					el.style.setProperty("background-image", "none", "important");
					if (!computed.backgroundColor || computed.backgroundColor === "rgba(0, 0, 0, 0)") {
						el.style.setProperty("background-color", "#0a3d62", "important");
					}
				}

				// Strip modern color functions (oklch, lab, color-mix) unsupported by html2canvas
				for (const prop of ["color", "background-color", "border-color", "outline-color"] as const) {
					const val = computed.getPropertyValue(prop);
					if (/\b(?:lab|lch|oklab|oklch|color-mix)\s*\(/i.test(val)) {
						el.style.setProperty(
							prop,
							prop === "color" ? "rgb(15, 23, 42)" : "rgba(0, 0, 0, 0)",
							"important"
						);
					}
				}
			}
		},
	});
}

function canvasToBlob(canvas: HTMLCanvasElement, type = "image/jpeg", quality = 0.95): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob failed"))),
			type,
			quality
		);
	});
}

export async function exportBookBundleAsZip(payload: ExportBookPayload): Promise<void> {
	const [{ jsPDF }, html2canvasModule, JSZipModule] = await Promise.all([
		import("jspdf"),
		import("html2canvas"),
		import("jszip"),
	]);
	const html2canvas = html2canvasModule.default;
	const JSZip = JSZipModule.default;
	const zip = new JSZip();

	if (document.fonts?.ready) await document.fonts.ready;

	const geo = getPageGeometry(payload.trimSize);
	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle || "Manuscript";
	const safeName = sanitizeFilename(displayTitle);

	// 1. Locate live Cover & Interior DOM elements, or build offscreen fallbacks
	let coverFront = document.querySelector<HTMLElement>("[data-cover-panel='front']");
	let coverBack = document.querySelector<HTMLElement>("[data-cover-panel='back']");
	let manuscriptPages = Array.from(document.querySelectorAll<HTMLElement>("article[aria-label^='Page ']"));

	const createdFallbacks: HTMLElement[] = [];

	// If covers aren't currently mounted (or have 0 width because Cover tab is closed), generate fallback
	if (!coverFront || !coverBack || coverFront.offsetWidth === 0 || coverBack.offsetWidth === 0) {
		const fallbackCovers = createVisualExportFallback(payload, true, false);
		createdFallbacks.push(...fallbackCovers);
		coverFront = fallbackCovers[0] || null;
		coverBack = fallbackCovers[1] || null;
	}

	// If manuscript pages aren't currently mounted (e.g. user is on Cover tab), generate fallback pages
	if (manuscriptPages.length === 0 || manuscriptPages[0].offsetWidth === 0) {
		const fallbackPages = createVisualExportFallback(payload, false, true);
		createdFallbacks.push(...fallbackPages);
		manuscriptPages = fallbackPages;
	}

	try {
		// 2. Export Front Cover & Back Cover as JPG images
		if (coverFront) {
			const frontCanvas = await renderElementToCanvas(html2canvas, coverFront, geo.widthPx, geo.heightPx);
			const frontJpg = await canvasToBlob(frontCanvas, "image/jpeg", 0.96);
			zip.file(`${safeName}_Front_Cover.jpg`, frontJpg);
		}

		if (coverBack) {
			const backCanvas = await renderElementToCanvas(html2canvas, coverBack, geo.widthPx, geo.heightPx);
			const backJpg = await canvasToBlob(backCanvas, "image/jpeg", 0.96);
			zip.file(`${safeName}_Back_Cover.jpg`, backJpg);
		}

		// 3. Export Interior Book Pages as a single PDF matching exact trim size & formatting
		const widthPt = geo.widthPx * 0.75;
		const heightPt = geo.heightPx * 0.75;
		const pdf = new jsPDF({
			orientation: widthPt > heightPt ? "landscape" : "portrait",
			unit: "pt",
			format: [widthPt, heightPt],
		});

		for (let i = 0; i < manuscriptPages.length; i++) {
			const pageEl = manuscriptPages[i];
			const pageCanvas = await renderElementToCanvas(html2canvas, pageEl, geo.widthPx, geo.heightPx);
			const imgData = pageCanvas.toDataURL("image/jpeg", 0.96);

			if (i > 0) {
				pdf.addPage([widthPt, heightPt], widthPt > heightPt ? "landscape" : "portrait");
			}
			pdf.addImage(imgData, "JPEG", 0, 0, widthPt, heightPt, undefined, "FAST");
		}

		const interiorPdfBlob = pdf.output("blob");
		zip.file(`${safeName}_Interior_${payload.trimSize}.pdf`, interiorPdfBlob);

		// 4. Download the combined ZIP archive
		const zipBlob = await zip.generateAsync({ type: "blob" });
		triggerBlobDownload(zipBlob, `${safeName}_Print_Package.zip`);
	} finally {
		const fallbackRoot = createdFallbacks[0]?.parentElement;
		fallbackRoot?.remove();
		createdFallbacks.forEach((el) => el.remove());
	}
}
