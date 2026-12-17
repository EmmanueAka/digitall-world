"use client";

import React from "react";
import { CoverThemeKey } from "../types";

interface CoverStudioPanelProps {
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

export default function CoverStudioPanel({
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
                                         }: CoverStudioPanelProps) {
	return (
		<div className="p-4 flex flex-col gap-4 overflow-y-auto">
			<div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Jacket Color Palette
        </span>
				<div className="grid grid-cols-3 gap-2">
					<button
						type="button"
						onClick={() => onCoverThemeChange("navy-amber")}
						className={`p-2 rounded border text-xs font-medium transition ${
							coverTheme === "navy-amber"
								? "border-[#0a3d62] bg-[#f4fafe] text-[#0a3d62]"
								: "border-slate-200 text-slate-700 hover:bg-slate-50"
						}`}
					>
						Navy &amp; Gold
					</button>
					<button
						type="button"
						onClick={() => onCoverThemeChange("emerald-gold")}
						className={`p-2 rounded border text-xs font-medium transition ${
							coverTheme === "emerald-gold"
								? "border-emerald-700 bg-emerald-50 text-emerald-900"
								: "border-slate-200 text-slate-700 hover:bg-slate-50"
						}`}
					>
						Emerald
					</button>
					<button
						type="button"
						onClick={() => onCoverThemeChange("obsidian")}
						className={`p-2 rounded border text-xs font-medium transition ${
							coverTheme === "obsidian"
								? "border-slate-900 bg-slate-100 text-slate-900"
								: "border-slate-200 text-slate-700 hover:bg-slate-50"
						}`}
					>
						Obsidian
					</button>
				</div>
			</div>

			<div className="flex flex-col gap-1.5">
				<label
					htmlFor="inspector-subtitle"
					className="text-xs font-semibold uppercase tracking-wider text-slate-500"
				>
					Book Subtitle
				</label>
				<input
					id="inspector-subtitle"
					type="text"
					value={subtitle}
					onChange={(e) => onSubtitleChange(e.target.value)}
					className="border border-slate-200 rounded-md text-xs p-2 text-slate-800 focus:border-[#0a3d62] focus:outline-none"
				/>
			</div>

			<div className="flex flex-col gap-1.5">
				<label
					htmlFor="inspector-back-blurb"
					className="text-xs font-semibold uppercase tracking-wider text-slate-500"
				>
					Back Cover Synopsis
				</label>
				<textarea
					id="inspector-back-blurb"
					rows={4}
					value={backBlurb}
					onChange={(e) => onBackBlurbChange(e.target.value)}
					className="border border-slate-200 rounded-md text-xs p-2 text-slate-800 leading-relaxed focus:border-[#0a3d62] focus:outline-none"
				/>
			</div>

			<div className="flex flex-col gap-1.5">
				<label
					htmlFor="inspector-author-name"
					className="text-xs font-semibold uppercase tracking-wider text-slate-500"
				>
					Author Name &amp; Bio
				</label>
				<input
					id="inspector-author-name"
					type="text"
					value={authorName}
					onChange={(e) => onAuthorNameChange(e.target.value)}
					className="border border-slate-200 rounded-md text-xs p-2 text-slate-800 focus:border-[#0a3d62] focus:outline-none"
				/>
				<textarea
					id="inspector-author-bio"
					rows={2}
					aria-label="Author Bio"
					value={authorBio}
					onChange={(e) => onAuthorBioChange(e.target.value)}
					className="border border-slate-200 rounded-md text-xs p-2 text-slate-800 focus:border-[#0a3d62] focus:outline-none"
				/>
			</div>
		</div>
	);
}
