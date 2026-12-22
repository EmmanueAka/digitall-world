"use client";

import React from "react";
import { Chapter, CoverThemeKey, TrimSize } from "./types";

interface ReaderPreviewProps {
	bookTitle: string;
	authorName: string;
	backBlurb: string;
	retailPrice: string;
	estimatedPages: number;
	trimSize: TrimSize;
	coverTheme: CoverThemeKey | string;
	activeChapter: Chapter;
	onReturnToEditor: () => void;
}

export default function ReaderPreview({
	                                      bookTitle,
	                                      authorName,
	                                      backBlurb,
	                                      retailPrice,
	                                      estimatedPages,
	                                      trimSize,
	                                      coverTheme,
	                                      activeChapter,
	                                      onReturnToEditor,
                                      }: ReaderPreviewProps) {
	const bgClassMap: Record<string, string> = {
		"navy-amber": "bg-[#0a3d62]",
		"emerald-gold": "bg-emerald-950",
		obsidian: "bg-slate-900",
		"royal-burgundy": "bg-[#581324]",
		"terracotta-sand": "bg-[#c94624]",
	};

	const activeBgClass = bgClassMap[coverTheme] ?? "bg-[#0a3d62]";

	return (
		<div className="flex flex-col flex-1 min-w-0">
			{/* Toolbar */}
			<div className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
				<span className="text-slate-600 font-medium">Bookstore Listing & Reader Proof Mode</span>
				<button
					type="button"
					onClick={onReturnToEditor}
					className="text-[#0a3d62] font-medium hover:underline"
				>
					Return to Editor
				</button>
			</div>

			{/* Preview Card */}
			<div className="flex-1 p-3 sm:p-6 md:p-10 overflow-y-auto flex justify-center items-start">
				<div className="w-full max-w-[740px] bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-8 flex flex-col gap-6">
					<div className="flex flex-col sm:flex-row gap-6 items-start pb-6 border-b border-slate-200">
						<div
							className={`w-40 h-56 rounded-lg shadow-md ${activeBgClass} text-white p-4 flex flex-col justify-between shrink-0`}
						>
							<p className="text-sm font-bold uppercase leading-snug">{bookTitle}</p>
							<p className="text-xs text-amber-300">{authorName}</p>
						</div>
						<div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0a3d62]">
                Bookstore Listing Preview
              </span>
							<h2 className="text-2xl font-bold text-slate-900">{bookTitle}</h2>
							<p className="text-sm text-slate-600">By {authorName}</p>
							<p className="text-sm text-slate-700 leading-relaxed mt-1">{backBlurb}</p>
							<div className="flex items-center gap-3 mt-3">
								<span className="text-lg font-bold text-[#0a3d62]">${retailPrice}</span>
								<span className="text-xs text-slate-500">
                  • {estimatedPages} pages • {trimSize} Paperback & eBook
                </span>
							</div>
						</div>
					</div>

					<div className="flex flex-col gap-3">
						<h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
							Sample Excerpt — {activeChapter.title}
						</h3>
						<p className="font-serif text-base text-slate-800 leading-relaxed whitespace-pre-line">
							{activeChapter.content}
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}
