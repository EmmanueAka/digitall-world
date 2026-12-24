import {
	Chapter,
	CoverDesignState,
	PageLayoutConfig,
	TrimSize,
} from "@/components/studio/types";
import { getPageGeometry } from "./pageDimension";
import { resolveMediaUrlsInHtml } from "./mediaStore";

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
export async function exportBookAsPdf(payload: ExportBookPayload): Promise<void> {
	const geo = getPageGeometry(payload.trimSize);
	const widthIn = (geo.widthPx / 96).toFixed(2);
	const heightIn = (geo.heightPx / 96).toFixed(2);
	const marginYIn = (geo.marginY / 96).toFixed(2);
	const marginXIn = (geo.marginX / 96).toFixed(2);

	const hydratedChapters = await Promise.all(
		payload.chapters.map(async (ch) => ({
			...ch,
			content: await hydrateMediaInHtml(ch.content),
		}))
	);

	const displayTitle = payload.coverDesign?.titleOverride || payload.bookTitle;
	const displaySubtitle = payload.coverDesign?.subtitleOverride ?? payload.subtitle;
	const displayAuthor = payload.coverDesign?.authorOverride || payload.authorName;

	const chaptersHtml = hydratedChapters
		.map(
			(ch) => `
			<section class="chapter-section">
				${
				ch.title
					? `<header class="chapter-header">
								${ch.subtitle ? `<p class="chapter-sub">${ch.subtitle}</p>` : ""}
								<h1 class="chapter-title">${ch.title}</h1>
						   </header>`
					: ""
			}
				<div class="chapter-body ${payload.dropCapsEnabled ? "with-dropcap" : ""}">
					${ch.content}
				</div>
			</section>
		`
		)
		.join("\n");

	const printHtml = `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8" />
	<title>${displayTitle}</title>
	<style>
		@page { size: ${widthIn}in ${heightIn}in; margin: ${marginYIn}in ${marginXIn}in; }
		* { box-sizing: border-box; }
		body { font-family: Georgia, 'Times New Roman', serif; font-size: 11.5pt; line-height: ${payload.lineSpacing || 1.62}; color: #0f172a; margin: 0; }
		.cover-page { page-break-after: always; min-height: calc(${heightIn}in - ${Number(marginYIn) * 2}in); display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 36px 24px; }
		.cover-title { font-size: 26pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 12px; }
		.cover-subtitle { font-size: 13pt; font-style: italic; color: #475569; margin-bottom: 36px; }
		.cover-author { font-size: 12pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.18em; }
		.chapter-section { page-break-before: always; }
		.chapter-header { border-bottom: 1px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 18px; }
		.chapter-sub { font-size: 9pt; text-transform: uppercase; letter-spacing: 0.12em; color: #b45309; margin: 0 0 4px 0; }
		.chapter-title { font-size: 18pt; margin: 0; }
		.chapter-body p { margin: 0 0 10px 0; text-align: justify; }
		.chapter-body.with-dropcap > p:first-of-type::first-letter { font-size: 32pt; font-weight: 700; float: left; line-height: 0.9; margin-right: 6px; }
		[data-page-break="true"] { page-break-after: always; break-after: page; }
		img { max-width: 100%; height: auto; object-fit: contain; }
		table { width: 100%; border-collapse: collapse; margin: 12px 0; }
		th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
	</style>
</head>
<body>
	<div class="cover-page">
		<div class="cover-title">${displayTitle}</div>
		${displaySubtitle ? `<div class="cover-subtitle">${displaySubtitle}</div>` : ""}
		<div class="cover-author">${displayAuthor}</div>
	</div>
	${chaptersHtml}
	<script>window.onload = function () { setTimeout(function () { window.print(); }, 300); };</script>
</body>
</html>`;

	const printWindow = window.open("", "_blank");
	if (!printWindow) {
		alert("Please allow pop-ups in your browser to generate the print-ready PDF.");
		return;
	}
	printWindow.document.open();
	printWindow.document.write(printHtml);
	printWindow.document.close();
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

	const bodyHtml = hydratedChapters
		.map(
			(ch) => `
			<div>
				${ch.title ? `<h1>${ch.title}</h1>` : ""}
				${ch.content.replace(/<div data-page-break="true"><\/div>/gi, '<br clear="all" style="page-break-before:always" />')}
			</div>
		`
		)
		.join('<br clear="all" style="page-break-before:always" />');

	const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
		xmlns:w="urn:schemas-microsoft-com:office:word"
		xmlns="http://w3.org">
		<head><meta charset="utf-8"><title>${displayTitle}</title></head>
		<body style="font-family: Georgia, serif; font-size: 12pt; line-height: ${payload.lineSpacing || 1.62};">
			<div style="text-align:center; padding: 80pt 0;">
				<h1 style="font-size:24pt;">${displayTitle}</h1>
				<p style="font-size:13pt;">By ${displayAuthor}</p>
			</div>
			<br clear="all" style="page-break-before:always" />
			${bodyHtml}
		</body></html>`;

	const safeName = (displayTitle || "manuscript").replace(/\s+/g, "_");
	const blob = new Blob(["\ufeff", wordHtml], {
		type: "application/msword;charset=utf-8",
	});
	triggerBlobDownload(blob, `${safeName}.doc`);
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
    <dc:title>${displayTitle}</dc:title>
    <dc:creator>${displayAuthor}</dc:creator>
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
