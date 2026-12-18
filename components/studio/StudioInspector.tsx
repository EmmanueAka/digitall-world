"use client";

import React from "react";
import {
	AISuggestion,
	CoverThemeKey,
	InspectorTab,
	PaperStock,
	TrimSize,
} from "./types";
import AIEditPanel from "./inspector/AIEditPanel";
import TypographyPanel from "./inspector/TypographyPanel";
import CoverStudioPanel from "./inspector/CoverStudioPanel";

interface StudioInspectorProps {
	activeTab: InspectorTab;
	onSelectTab: (tab: InspectorTab) => void;
	// AI Editor props
	suggestions: AISuggestion[];
	onRunAIScan: () => void;
	onAcceptSuggestion: (suggestion: AISuggestion) => void;
	onDismissSuggestion: (id: string) => void;
	// Typography props
	trimSize: TrimSize;
	onTrimSizeChange: (size: TrimSize) => void;
	paperStock: PaperStock;
	onPaperStockChange: (stock: PaperStock) => void;
	// Cover props
	coverTheme: CoverThemeKey;
	onCoverThemeChange: (theme: CoverThemeKey) => void;
	subtitle: string;
	onSubtitleChange: (val: string) => void;
	backBlurb: string;
	onBackBlurbChange: (val: string) => void;
	authorName: string;
	onAuthorNameChange: (val: string) => void;
	authorBio: string;
	onAuthorBioChange: (val: string) => void;
}

export default function StudioInspector({
	                                        activeTab,
	                                        onSelectTab,
	                                        suggestions,
	                                        onRunAIScan,
	                                        onAcceptSuggestion,
	                                        onDismissSuggestion,
	                                        trimSize,
	                                        onTrimSizeChange,
	                                        paperStock,
	                                        onPaperStockChange,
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
                                        }: StudioInspectorProps) {
	return (
		<aside className="bg-white border-l border-slate-200 flex flex-col">
			{/* Inspector Tab Switcher */}
			<div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
				<button
					type="button"
					onClick={() => onSelectTab("ai-edit")}
					className={`py-3 px-1 sm:px-2 text-center text-[10px] sm:text-xs border-b-2 transition ${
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
					className={`py-3 px-1 sm:px-2 text-center text-[10px] sm:text-xs border-b-2 transition ${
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
					className={`py-3 px-1 sm:px-2 text-center text-[10px] sm:text-xs border-b-2 transition ${
						activeTab === "cover-studio"
							? "border-[#0a3d62] text-[#0a3d62] bg-white"
							: "border-transparent text-slate-500 hover:text-slate-800"
					}`}
				>
					Cover
				</button>
			</div>

			{/* Active Tab Content */}
			{activeTab === "ai-edit" && (
				<AIEditPanel
					suggestions={suggestions}
					onRunAIScan={onRunAIScan}
					onAcceptSuggestion={onAcceptSuggestion}
					onDismissSuggestion={onDismissSuggestion}
				/>
			)}

			{activeTab === "typography" && (
				<TypographyPanel
					trimSize={trimSize}
					onTrimSizeChange={onTrimSizeChange}
					paperStock={paperStock}
					onPaperStockChange={onPaperStockChange}
				/>
			)}

			{activeTab === "cover-studio" && (
				<CoverStudioPanel
					coverTheme={coverTheme}
					onCoverThemeChange={onCoverThemeChange}
					subtitle={subtitle}
					onSubtitleChange={onSubtitleChange}
					backBlurb={backBlurb}
					onBackBlurbChange={onBackBlurbChange}
					authorName={authorName}
					onAuthorNameChange={onAuthorNameChange}
					authorBio={authorBio}
					onAuthorBioChange={onAuthorBioChange}
				/>
			)}
		</aside>
	);
}
