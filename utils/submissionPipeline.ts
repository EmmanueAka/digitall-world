import { HeadingStyleKey } from "@/components/studio/types";
import { buildChapterOpeningHtml } from "@/utils/chapterHeadingStyles";
import { applyParagraphPresetToAllBody, ParagraphStyleKey } from "@/utils/paragraphStyles";


export interface SubmissionMetadata {
    submissionType: "co-author-branch" | "journal-paper";
    sectionTitle: string;
    contributorName: string;
    institution?: string;
    abstract?: string;
    keywords?: string;
    rawHtml: string;
}

export function buildAlignedSubmissionHtml(
    meta: SubmissionMetadata,
    hostConfig: {
        headingStyle: HeadingStyleKey;
        paragraphPreset?: ParagraphStyleKey;
        issueLabel?: string;
    }
): string {
    const safeTitle = meta.sectionTitle.trim() || "Untitled Contribution";
    const safeAuthor = meta.contributorName.trim() || "Contributor";
    const safeInstitution = (meta.institution || "").trim();

    const subtitleLabel =
        meta.submissionType === "journal-paper"
            ? `${hostConfig.issueLabel || "Peer-Reviewed Article"} • ${safeAuthor}`
            : `Co-Author Contribution • ${safeAuthor}`;

    const rawHeader = buildChapterOpeningHtml(
        hostConfig.headingStyle,
        subtitleLabel,
        safeTitle
    );

    const headerWithAuthorAttr = rawHeader.replace(
        /<h1([^>]*)>/i,
        `<h1$1 data-contributor-name="${safeAuthor.replace(/"/g, "&quot;")}">`
    );

    const bylineHtml = `
		<div data-author-byline="true" style="margin: -10px 0 16px 0; font-size: 12px; color: #475569; font-style: italic;">
			<strong>By ${safeAuthor}</strong>${safeInstitution ? ` — <span>${safeInstitution}</span>` : ""}
		</div>
	`.trim();

    const abstractHtml =
        meta.abstract && meta.abstract.trim().length > 0
            ? `<div data-article-abstract="true" style="margin: 0 0 18px 0; padding: 10px 14px; background-color: #f8fafc; border-left: 3px solid #0a3d62; font-size: 0.92em; line-height: 1.55; color: #334155;">
				<strong style="text-transform: uppercase; letter-spacing: 0.08em; font-size: 10px; color: #0a3d62; display: block; margin-bottom: 4px;">Abstract</strong>
				${meta.abstract.trim()}
			</div>`
            : "";

    let cleanedBody = meta.rawHtml.trim();
    if (typeof DOMParser !== "undefined") {
        const doc = new DOMParser().parseFromString(`<div>${cleanedBody}</div>`, "text/html");
        const root = doc.body.firstElementChild;
        if (root) {
            const firstEl = root.firstElementChild;
            if (
                firstEl &&
                (firstEl.tagName === "H1" || firstEl.getAttribute("data-chapter-heading") === "true") &&
                (firstEl.textContent || "").trim().toLowerCase() === safeTitle.toLowerCase()
            ) {
                firstEl.remove();
            }
            cleanedBody = root.innerHTML;
        }
    }

    const styledBody = applyParagraphPresetToAllBody(
        cleanedBody,
        hostConfig.paragraphPreset || "modern-block"
    );

    return `<div data-page-break="true"></div>${headerWithAuthorAttr}${bylineHtml}${abstractHtml}${styledBody}`;
}

export function mergeSubmissionIntoMasterHtml(
    masterHtml: string,
    alignedSubmissionHtml: string,
    submissionId: string
): string {
    if (masterHtml.includes(`data-merged-submission-id="${submissionId}"`)) {
        return masterHtml;
    }

    const wrappedMerge = `<section data-merged-submission-id="${submissionId}">${alignedSubmissionHtml}</section>`;
    return `${masterHtml.trim()}\n${wrappedMerge}`;
}
