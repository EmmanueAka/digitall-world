"use client";

import React from "react";
import {
	AISuggestion,
	BindingType,
	BookTemplateKey,
	Chapter,
	CoverBackgroundKey,
	SpineDesignKey,
	CoverThemeKey,
	CoverDesignState,
	HeadingStyleKey,
	InspectorTab,
	PaperStock,
	TrimSize,
} from "./types";
import { FrontMatterSectionType, FrontMatterDesignKey} from "@/utils/frontMatterStyle";
import AIEditPanel from "./inspector/AIEditPanel";
import TypographyPanel from "./inspector/TypographyPanel";
import CoverStudioPanel from "./inspector/CoverStudioPanel";
import {ChapterEditorialInsights} from "@/components/studio/hooks/useBookProject";
import SubmissionsPanel, {StashedSubmission} from "@/components/studio/inspector/SubmissionPanel";

interface StudioInspectorProps {
	activeTab: InspectorTab;
	onSelectTab: (tab: InspectorTab) => void;
	onAcceptAllSuggestions?: () => void;
	// AI Editor props
	isScanningAI?: boolean;
	suggestions: AISuggestion[];
	onRunAIScan: () => void;
	onAcceptSuggestion: (suggestion: AISuggestion) => void;
	onDismissSuggestion: (id: string) => void;
	originalityScore?: number | null;
	// Formatting & Book Design props
	chapters: Chapter[];
	trimSize: TrimSize;
	onTrimSizeChange: (size: TrimSize) => void;
	paperStock: PaperStock;
	onPaperStockChange: (stock: PaperStock) => void;
	bindingType: BindingType;
	onBindingTypeChange: (type: BindingType) => void;
	headingStyle: HeadingStyleKey;
	onHeadingStyleChange: (style: HeadingStyleKey) => void;
	onApplyTemplate: (key: BookTemplateKey) => void;
	onGenerateTOC: () => void;
	onBeautifyFrontMatter?: (design: FrontMatterDesignKey) => void;
	onInsertFrontMatter?: (
		type: FrontMatterSectionType,
		design: FrontMatterDesignKey
	) => void;
	// Cover props
	coverTheme: CoverThemeKey;
	coverBackground?: CoverBackgroundKey;
	spineDesign?: SpineDesignKey;
	onCoverThemeChange: (theme: CoverThemeKey) => void;
	subtitle: string;
	onSubtitleChange: (val: string) => void;
	backBlurb: string;
	onBackBlurbChange: (val: string) => void;
	onCoverBackgroundChange: (val: CoverBackgroundKey) => void;
	onSpineDesignChange?: (val: SpineDesignKey) => void;
	authorName: string;
	onAuthorNameChange: (val: string) => void;
	authorBio: string;
	onAuthorBioChange: (val: string) => void;
	bookTitle: string;
	coverDesign?: CoverDesignState;
	onUpdateCoverDesign?: (updates: Partial<CoverDesignState>) => void;
	editorialInsights?: ChapterEditorialInsights | null;
	onInsertBlock?: (
		blockType: "chapter" | "act-scene" | "article-lead" | "ornament-divider" | "pull-quote"
	) => void;

	projectId: string;
	onUpdateChapter: (id: string, updates: Partial<Chapter>) => void;
	onMergeSubmissionChapter?: (sub: StashedSubmission) => void;

}

export default function StudioInspector({
	                                        activeTab,
	                                        onSelectTab,
	                                        suggestions,
	                                        onRunAIScan,
											isScanningAI = false,
											originalityScore = null,
	                                        onAcceptSuggestion,
	                                        onDismissSuggestion,
	                                        chapters,
	                                        trimSize,
	                                        onTrimSizeChange,
	                                        paperStock,
											onAcceptAllSuggestions,
	                                        onPaperStockChange,
	                                        bindingType,
	                                        onBindingTypeChange,
	                                        headingStyle,
											onMergeSubmissionChapter,
	                                        onHeadingStyleChange,
											onBeautifyFrontMatter,
											onInsertFrontMatter,
	                                        onApplyTemplate,
	                                        onGenerateTOC,
	                                        coverTheme,
	                                        onCoverThemeChange,
	                                        subtitle,
	                                        onSubtitleChange,
	                                        backBlurb,
	                                        onBackBlurbChange,
	                                        authorName,
	                                        onAuthorNameChange,
	                                        authorBio,
	                                        onAuthorBioChange,
											onInsertBlock,
											spineDesign,
											onCoverBackgroundChange,
											projectId,
											onUpdateChapter,
											onSpineDesignChange,
											coverBackground,
											coverDesign,
											bookTitle,
											onUpdateCoverDesign,
											editorialInsights
                                        }: StudioInspectorProps) {
	return (
		<aside className="bg-white border-l border-slate-200 flex flex-col">
			{/* Sticky Inspector Tab Switcher */}
			{/* Sticky Inspector Tab Switcher */}
			<div className="sticky top-0 z-10 grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
			<button
					type="button"
					onClick={() => onSelectTab("ai-edit")}
					className={`py-3 px-2 text-center border-b-2 transition ${
						activeTab === "ai-edit"
							? "border-[#0a3d62] text-[#0a3d62] bg-white"
							: "border-transparent text-slate-500 hover:text-slate-800"
					}`}
				>
					AI Editor ({suggestions.length})
				</button>
				<button
					type="button"
					onClick={() => onSelectTab("typography")}
					className={`py-3 px-2 text-center border-b-2 transition ${
						activeTab === "typography"
							? "border-[#0a3d62] text-[#0a3d62] bg-white"
							: "border-transparent text-slate-500 hover:text-slate-800"
					}`}
				>
					Formatting
				</button>
				<button
					type="button"
					onClick={() => onSelectTab("cover-studio")}
					className={`py-3 px-2 text-center border-b-2 transition ${
						activeTab === "cover-studio"
							? "border-[#0a3d62] text-[#0a3d62] bg-white"
							: "border-transparent text-slate-500 hover:text-slate-800"
					}`}
				>
					Cover
				</button>
				<button
					type="button"
					onClick={() => onSelectTab("submissions")}
					className={`py-3 px-1.5 text-center border-b-2 transition ${
						activeTab === "submissions"
							? "border-[#0a3d62] text-[#0a3d62] bg-white"
							: "border-transparent text-slate-500 hover:text-slate-800"
					}`}
				>
					Submissions
				</button>

			</div>

			{/* Active Tab Content */}
			{activeTab === "ai-edit" && (
				<AIEditPanel
					suggestions={suggestions}
					onRunAIScan={onRunAIScan}
					originalityScore={originalityScore}
					editorialInsights={editorialInsights}
					isScanning={isScanningAI}
					onAcceptAllSuggestions={onAcceptAllSuggestions}
					onAcceptSuggestion={onAcceptSuggestion}
					onDismissSuggestion={onDismissSuggestion}
				/>
			)}

			{activeTab === "typography" && (
				<TypographyPanel
					chapters={chapters}
					trimSize={trimSize}
					onTrimSizeChange={onTrimSizeChange}
					paperStock={paperStock}
					onPaperStockChange={onPaperStockChange}
					bindingType={bindingType}
					onBindingTypeChange={onBindingTypeChange}
					headingStyle={headingStyle}
					onHeadingStyleChange={onHeadingStyleChange}
					onApplyTemplate={onApplyTemplate}
					onGenerateTOC={onGenerateTOC}
					onInsertBlock={onInsertBlock}
					onBeautifyFrontMatter={onBeautifyFrontMatter}
					onInsertFrontMatter={onInsertFrontMatter}
				/>
			)}

			{activeTab === "cover-studio" && (
				<CoverStudioPanel
					coverTheme={coverTheme}
					onCoverThemeChange={onCoverThemeChange}
					coverBackground={coverBackground}
					onCoverBackgroundChange={onCoverBackgroundChange}
					spineDesign={spineDesign}
					onSpineDesignChange={onSpineDesignChange}
					subtitle={subtitle}
					onSubtitleChange={onSubtitleChange}
					backBlurb={backBlurb}
					onBackBlurbChange={onBackBlurbChange}
					authorName={authorName}
					onAuthorNameChange={onAuthorNameChange}
					authorBio={authorBio}
					onAuthorBioChange={onAuthorBioChange}
					bookTitle={bookTitle}
					coverDesign={coverDesign}
					onUpdateCoverDesign={onUpdateCoverDesign}
				/>
			)}
			{activeTab === "submissions" && (
				<SubmissionsPanel
					projectId={projectId}
					bookTitle={bookTitle}
					activeChapterContent={chapters[0]?.content || ""}
					onMergeSubmissionChapter={(sub) => {
						onMergeSubmissionChapter?.(sub)
					}}
					onMergeHtml={(nextMasterHtml) => {
						const targetChapter = chapters[0];
						if (targetChapter) {
							onUpdateChapter(targetChapter.id, { content: nextMasterHtml });
						}
					}}
					onGenerateTOC={onGenerateTOC}
				/>
			)}
		</aside>
	);
}
