import {HeadingStyleKey} from "@/components/studio/types";
import {ParagraphStylePreset} from "@/utils/paragraphStyles";
import {applyParagraphPresetToAllBody, ParagraphStyleKey} from "@/utils/paragraphStyles";


export interface SubmissionMetadata {
    submissionType: "co-author-branch" | "journal-paper";
    sectionTitle: string;
    contributorName: string;
    institution?: string;
    abstract?: string;
    rawHtml: string;
}

/**
 * Normalizes and aligns a co-author branch or journal paper to match the host
 * publication's exact heading design, paragraph spacing, and TOC metadata.
 */

export function buildAlignedSubmission(
    meta: SubmissionMetadata,
    hostConfig: {
        headingStyle: HeadingStyleKey;
        paragraphPreset?: ParagraphStylePreset;
        issueLabel?: string;
    }
): string {
    const safeTitle = meta.sectionTitle.trim() || "Untitled Contribution";
    const safeAuthor = meta.contributorName.trim() || "Contributor";
    const safeInstitution = (meta.institution || "").trim();

    const subtitleLabel = meta.submissionType === "journal-paper"
    ? `${hostConfig.issueLabel || "Peer-Reviewed Article"}` : `Co-Author Contribution • ${safeAuthor}`;

    // 1. Standardized Chapter / Article Opening Header with embedded contributor metadata for TOC
    const rawHeader = buildChapterOpeningHtml(
        hostConfig.headingStyle,
        subtitleLabel,
        safeTitle
    );

    // Attach data-contributor-name onto the <h1> so TOC builder can render "Title — Author Name"
    const headerWithAuthorAttr = rawHeader.replace(
        /<h1([^>]*)>/i,
        `<h1$1 data-contributor-name="${safeAuthor.replace(/"/g, "&quot;")}">`
    );


    // 2. Author Byline & Affiliation Block
    const bylineHtml = `
		<div data-author-byline="true" style="margin: -10px 0 16px 0; font-size: 12px; color: #475569; font-style: italic;">
			<strong>By ${safeAuthor}</strong>${safeInstitution ? ` — <span>${safeInstitution}</span>` : ""}
		</div>
	`.trim();

    // 3. Optional Journal Abstract Callout Box
    const abstractHtml =
        meta.abstract && meta.abstract.trim().length > 0
            ? `<div data-article-abstract="true" style="margin: 0 0 18px 0; padding: 10px 14px; background-color: #f8fafc; border-left: 3px solid #0a3d62; font-size: 0.92em; line-height: 1.55; color: #334155;">
				<strong style="text-transform: uppercase; letter-spacing: 0.08em; font-size: 10px; color: #0a3d62; display: block; margin-bottom: 4px;">Abstract</strong>
				${meta.abstract.trim()}
			</div>`
            : "";


    // 4. Strip duplicate leading <h1> if the uploaded file already started with the same title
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

    // 5. Apply the host publication's body paragraph style
    const styledBody = applyParagraphPresetToAllBody(
        cleanedBody,
        hostConfig.paragraphPreset || "modern-block"
    );

    return `<div data-page-break="true"></div>${headerWithAuthorAttr}${bylineHtml}${abstractHtml}${styledBody}`;

}

/**
 * Merges an approved stashed branch or journal paper cleanly into the master manuscript HTML
 * right before any Back Matter / References section (or at the end of the body).
 */
export function mergeSubmissionIntoMasterHtml(
    masterHtml: string,
    alignedSubmissionHtml: string,
    submissionId: string
): string {
    // Prevent duplicate merge of the same submission ID
    if (masterHtml.includes(`data-merged-submission-id="${submissionId}"`)) {
        return masterHtml;
    }

    const wrappedMerge = `<section data-merged-submission-id="${submissionId}">${alignedSubmissionHtml}</section>`;
    return `${masterHtml.trim()}\n${wrappedMerge}`;
}