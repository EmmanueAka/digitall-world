"use client";

import React from "react";
import { CoverThemeKey, TrimSize } from "./types";

interface CoverDesignerProps {
	bookTitle: string;
	subtitle: string;
	authorName: string;
	authorBio: string;
	backBlurb: string;
	retailPrice: string;
	trimSize: TrimSize;
	spineWidth: string;
	coverTheme: CoverThemeKey;
}

export default function CoverDesigner({
	                                      bookTitle,
	                                      subtitle,
	                                      authorName,
	                                      authorBio,
	                                      backBlurb,
	                                      retailPrice,
	                                      trimSize,
	                                      spineWidth,
	                                      coverTheme,
                                      }: CoverDesignerProps) {
	const themeStyles = {
		"navy-amber": {
			bg: "bg-[#0a3d62]",
			spine: "bg-[#082f4d]",
			accent: "bg-amber-500 text-slate-950",
			border: "border-amber-500/50",
		},
		"emerald-gold": {
			bg: "bg-emerald-950",
			spine: "bg-emerald-900",
			accent: "bg-amber-400 text-emerald-950",
			border: "border-amber-400/50",
		},
		obsidian: {
			bg: "bg-slate-900",
			spine: "bg-slate-950",
			accent: "bg-sky-400 text-slate-950",
			border: "border-sky-400/50",
		},
	}[coverTheme];

	return (
		<div className="flex flex-col flex-1 min-w-0">
			{/* Toolbar */}
			<div className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs text-slate-600">
        <span className="min-w-0 break-words">
          Full Wraparound Jacket ({trimSize} Trim + {spineWidth}&quot; Spine + 0.125&quot; Bleed)
        </span>
				<span className="font-medium text-emerald-700">300 DPI CMYK Print Ready</span>
			</div>

			{/* Wraparound Jacket Preview */}
			<div className="flex-1 p-3 sm:p-6 md:p-10 overflow-y-auto overflow-x-hidden flex justify-center items-start">
				<div className="w-full max-w-[820px] bg-white border border-slate-200 rounded-xl shadow-sm p-3 sm:p-6 flex flex-col gap-3">
					<div className="flex justify-between text-xs text-slate-500 px-1">
						<span>Back Cover ({trimSize})</span>
						<span>Spine ({spineWidth}&quot;)</span>
						<span>Front Cover ({trimSize})</span>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-[1fr_44px_1fr] rounded-lg overflow-hidden border border-slate-300 shadow-md min-h-[460px]">
						{/* Back Cover */}
						<div className={`${themeStyles.bg} text-white p-7 flex flex-col justify-between gap-4`}>
							<div className="flex flex-col gap-3">
                <span className={`self-start px-2.5 py-0.5 rounded text-xs font-semibold ${themeStyles.accent}`}>
                  Signs DigitAll Edition
                </span>
								<p className="text-sm leading-relaxed text-slate-100">{backBlurb}</p>
							</div>

							<div className="pt-4 border-t border-white/15 flex flex-col gap-3">
								<div>
									<p className="text-sm font-semibold">{authorName}</p>
									<p className="text-xs text-slate-300">{authorBio}</p>
								</div>
								<div className="flex items-end justify-between">
									<span className="text-xs text-amber-300 font-medium">${retailPrice} USD</span>
									<div className="bg-white text-slate-900 px-2.5 py-1 rounded text-[11px] font-mono">
										ISBN 978-1-958420
									</div>
								</div>
							</div>
						</div>

						{/* Spine */}
						<div
							className={`${themeStyles.spine} text-white border-x ${themeStyles.border} flex flex-col items-center justify-between py-6`}
						>
							<span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
							<span
								style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
								className="text-xs font-semibold tracking-widest uppercase whitespace-nowrap"
							>
                {bookTitle} • {authorName}
              </span>
							<span className="text-[10px] font-bold text-amber-400">SDW</span>
						</div>

						{/* Front Cover */}
						<div className={`${themeStyles.bg} text-white p-8 flex flex-col justify-between relative`}>
							<div className="flex flex-col gap-2">
                <span className="text-xs uppercase tracking-widest text-amber-300 font-medium">
                  Original Release
                </span>
								<h2 className="text-3xl font-bold tracking-tight leading-tight uppercase">
									{bookTitle}
								</h2>
								<p className="text-sm text-slate-200">{subtitle}</p>
							</div>

							<div className="my-auto py-6">
								<div className={`h-1.5 w-16 rounded-full ${themeStyles.accent}`} />
							</div>

							<div className="pt-4 border-t border-white/15 flex items-center justify-between">
								<span className="text-sm font-semibold tracking-wide uppercase">{authorName}</span>
								<span className={`px-2 py-0.5 rounded text-xs font-semibold ${themeStyles.accent}`}>
                  DigitAll Press
                </span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
