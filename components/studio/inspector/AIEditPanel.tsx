"use client";

import React, { useState } from "react";
import {
	Sparkles,
	CheckCircle2,
	Check,
	X,
	Loader2,
	CheckCheck,
	ExternalLink,
	ShieldAlert,
} from "lucide-react";
import { AISuggestion } from "../types";
import {ChapterEditorialInsights} from "@/components/studio/hooks/useBookProject";

interface AIEditPanelProps {
	suggestions: AISuggestion[];
	isScanning?: boolean;
	originalityScore?: number | null;
	onRunAIScan: () => void;
	onAcceptSuggestion: (suggestion: AISuggestion) => void;
	onAcceptAllSuggestions?: () => void;
	onDismissSuggestion: (id: string) => void;
	editorialInsights?: ChapterEditorialInsights | null
}

const CATEGORIES = [
	"All",
	"Originality & Plagiarism",
	"Grammar & Punctuation",
	"Tone, Mood & Expression",
	"Book Typography",
	"Style & Clarity",
	"Active Voice",
] as const;

export default function AIEditPanel({
	                                    suggestions,
	                                    isScanning = false,
	                                    originalityScore = null,
	                                    onRunAIScan,
	                                    onAcceptSuggestion,
	                                    onAcceptAllSuggestions,
	                                    onDismissSuggestion,
										editorialInsights
                                    }: AIEditPanelProps) {
	const [selectedCategory, setSelectedCategory] = useState<string>("All");

	const visibleSuggestions =
		selectedCategory === "All"
			? suggestions
			: suggestions.filter((s) => s.category === selectedCategory);

	const plagiarismCount = suggestions.filter(
		(s) => s.category === "Originality & Plagiarism"
	).length;

	return (
		<div className="p-4 flex flex-col gap-4 overflow-y-auto">
			{/* Top AI Copy-Editor & Originality Header Card */}
			<div className="bg-[#f4fafe] border border-sky-200/70 rounded-lg p-3.5 flex flex-col gap-2.5">
				<div className="flex items-center justify-between">
					<span className="text-xs font-semibold uppercase tracking-wider text-[#0a3d62]">
						AI Copy-Editor &amp; Originality
					</span>
					<Sparkles className="w-4 h-4 text-amber-500" />
				</div>
				<p className="text-xs text-slate-600 leading-relaxed">
					Scan your manuscript for plagiarism, duplicate passages, punctuation, and print typography before publishing.
				</p>

				{/* KDP Originality Score Meter */}
				{originalityScore !== null && originalityScore !== undefined && (
					<div className="bg-white border border-slate-200 rounded-md px-3 py-2 flex items-center justify-between gap-2">
						<div className="flex flex-col">
							<span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
								KDP Originality Score
							</span>
							<span className="text-[11px] text-slate-600">
								{plagiarismCount > 0
									? `${plagiarismCount} flagged ${plagiarismCount === 1 ? "passage" : "passages"}`
									: "Passed uniqueness check"}
							</span>
						</div>
						<span
							className={`text-sm font-bold tabular-nums px-2 py-0.5 rounded ${
								originalityScore >= 90
									? "bg-emerald-50 text-emerald-700"
									: originalityScore >= 75
										? "bg-amber-50 text-amber-700"
										: "bg-rose-50 text-rose-700"
							}`}
						>
							{originalityScore}%
						</span>
					</div>
				)}

				<button
					type="button"
					disabled={isScanning}
					onClick={onRunAIScan}
					className="w-full bg-[#0a3d62] hover:bg-[#0c4671] disabled:opacity-60 text-white text-xs font-medium py-2 rounded-md transition flex items-center justify-center gap-1.5"
				>
					{isScanning ? (
						<>
							<Loader2 className="w-3.5 h-3.5 animate-spin" />
							Scanning Manuscript...
						</>
					) : (
						"Scan Active Manuscript"
					)}
				</button>
			</div>

			{/* Filter Pills & Bulk Apply All */}
			{suggestions.length > 0 && (
				<div className="flex flex-col gap-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-[11px] font-semibold text-slate-500">
							{visibleSuggestions.length}{" "}
							{visibleSuggestions.length === 1 ? "issue" : "issues"}
						</span>
						{onAcceptAllSuggestions && (
							<button
								type="button"
								onClick={onAcceptAllSuggestions}
								className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0a3d62] hover:underline"
							>
								<CheckCheck className="w-3.5 h-3.5" /> Apply All ({suggestions.length})
							</button>
						)}
					</div>

					<div className="flex flex-wrap gap-1">
						{CATEGORIES.map((cat) => {
							const count =
								cat === "All"
									? suggestions.length
									: suggestions.filter((s) => s.category === cat).length;
							if (cat !== "All" && count === 0) return null;

							const shortLabel =
								cat === "Originality & Plagiarism"
									? "Plagiarism"
									: cat === "Grammar & Punctuation"
										? "Grammar"
										: cat === "Tone, Mood & Expression"
										? "Mood"
										: cat === "Book Typography"
											? "Typography"
											: cat === "Style & Clarity"
												? "Style"
												: cat;

							return (
								<button
									key={cat}
									type="button"
									onClick={() => setSelectedCategory(cat)}
									className={`px-2 py-0.5 rounded text-[10px] font-medium border transition ${
										selectedCategory === cat
											? "bg-[#0a3d62] text-white border-[#0a3d62]"
											: "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
									}`}
								>
									{shortLabel} ({count})
								</button>
							);
						})}
					</div>
				</div>
			)}

			{editorialInsights && (
				<div className="bg-white border border-slate-200 rounded-md p-2.5 flex flex-col gap-2">
					<div className="flex items-center justify-between gap-2">
					<span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
						Chapter Mood &amp; Reader Pull
					</span>
					<span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
				{editorialInsights.dominantMood}
						</span>
					</div>

					<div className="grid grid-cols-2 gap-2 text-[11px]">
						<div className="bg-slate-50 rounded p-1.5 border border-slate-100">
							<span className="text-slate-500 block text-[10px]">Pacing Flow</span>
							<strong className="text-slate-900 tabular-nums">{editorialInsights.pacingScore}%</strong>
						</div>
						<div className="bg-slate-50 rounded p-1.5 border border-slate-100">
							<span className="text-slate-500 block text-[10px]">Opening Hook</span>
							<strong className="text-slate-900 tabular-nums">{editorialInsights.hookScore}%</strong>
						</div>
					</div>

					{editorialInsights.authorIntent && (
						<p className="text-[11px] text-slate-700 leading-snug border-t border-slate-100 pt-1.5">
							<strong className="text-slate-900">Detected Intent:</strong> {editorialInsights.authorIntent}
						</p>
					)}

					{editorialInsights.recommendedApproach && (
						<p className="text-[11px] text-slate-600 leading-snug">
							<strong className="text-indigo-700">Editorial Approach:</strong> {editorialInsights.recommendedApproach}
						</p>
					)}

					{editorialInsights.engagementTip && (
						<p className="text-[11px] text-slate-600 leading-snug border-t border-slate-100 pt-1.5">
							<strong className="text-[#0a3d62]">Captivate Tip:</strong> {editorialInsights.engagementTip}
						</p>
					)}
				</div>
			)}

			{/* Suggestions List */}
			{visibleSuggestions.length === 0 ? (
				<div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-lg">
					<CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
					<p className="text-sm font-medium text-slate-800">
						{suggestions.length === 0
							? "All suggestions resolved!"
							: "No issues in this category"}
					</p>
					<p className="text-xs text-slate-500 mt-1">
						Your manuscript looks clean and ready for publishing.
					</p>
				</div>
			) : (
				<div className="flex flex-col gap-3">
					{visibleSuggestions.map((sug) => {
						const isPlagiarism = sug.category === "Originality & Plagiarism";

						return (
							<div
								key={sug.id}
								className={`bg-white border rounded-lg p-3.5 flex flex-col gap-2.5 shadow-2xs ${
									isPlagiarism ? "border-amber-300" : "border-slate-200"
								}`}
							>
								<div className="flex items-center justify-between gap-2">
									<span
										className={`text-[11px] font-medium px-2 py-0.5 rounded inline-flex items-center gap-1 ${
											isPlagiarism
												? "bg-amber-50 text-amber-800"
												: "bg-[#f4fafe] text-[#0a3d62]"
										}`}
									>
										{isPlagiarism && <ShieldAlert className="w-3 h-3" />}
										{sug.category}
									</span>
									<span className="text-xs text-slate-400 shrink-0">
										p. {sug.page}
									</span>
								</div>

								<p className="text-xs text-slate-500 leading-relaxed">
									{sug.reason}
								</p>

								{sug.sourceUrl && (
									<a
										href={sug.sourceUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0a3d62] hover:underline truncate"
									>
										<ExternalLink className="w-3 h-3 shrink-0" />
										<span className="truncate">{sug.sourceUrl}</span>
									</a>
								)}

								<div className="text-xs bg-slate-50 p-2 rounded border border-slate-100">
									<span className="line-through text-slate-400 block mb-1">
										{sug.original}
									</span>
									<span className="font-semibold text-[#0a3d62]">
										{sug.replacement}
									</span>
								</div>

								<div className="flex items-center gap-2 pt-1">
									<button
										type="button"
										onClick={() => onAcceptSuggestion(sug)}
										className="flex-1 inline-flex items-center justify-center gap-1 bg-[#0a3d62] hover:bg-[#0c4671] text-white text-xs font-medium py-1.5 rounded transition"
									>
										<Check className="w-3.5 h-3.5" /> Apply
									</button>
									<button
										type="button"
										onClick={() => onDismissSuggestion(sug.id)}
										className="inline-flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium px-3 py-1.5 rounded transition"
									>
										<X className="w-3.5 h-3.5" /> Ignore
									</button>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
