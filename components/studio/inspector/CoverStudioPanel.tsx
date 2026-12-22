"use client";

import React from "react";
import { Check, Image as ImageIcon, Layers, Palette } from "lucide-react";
import {
	COVER_BACKGROUND_PRESETS,
	CoverBackgroundKey,
	CoverThemeKey,
	SPINE_DESIGN_PRESETS,
	SpineDesignKey,
} from "../types";

interface CoverStudioPanelProps {
	coverTheme: CoverThemeKey;
	onCoverThemeChange: (theme: CoverThemeKey) => void;
	coverBackground?: CoverBackgroundKey;
	onCoverBackgroundChange?: (bg: CoverBackgroundKey) => void;
	spineDesign?: SpineDesignKey;
	onSpineDesignChange?: (spine: SpineDesignKey) => void;
	subtitle: string;
	onSubtitleChange: (val: string) => void;
	backBlurb: string;
	onBackBlurbChange: (val: string) => void;
	authorName: string;
	onAuthorNameChange: (val: string) => void;
	authorBio: string;
	onAuthorBioChange: (val: string) => void;
}

const COLOR_SWATCHES: { key: CoverThemeKey; label: string; dot: string }[] = [
	{ key: "navy-amber", label: "Navy & Gold", dot: "bg-[#0a3d62] ring-amber-400" },
	{ key: "emerald-gold", label: "Emerald", dot: "bg-emerald-900 ring-amber-400" },
	{ key: "obsidian", label: "Obsidian", dot: "bg-slate-900 ring-sky-400" },
	{ key: "royal-burgundy", label: "Burgundy", dot: "bg-[#581324] ring-amber-300" },
	{ key: "terracotta-sand", label: "Terracotta", dot: "bg-[#c94624] ring-amber-300" },
];

export default function CoverStudioPanel({
	                                         coverTheme,
	                                         onCoverThemeChange,
	                                         coverBackground = "royal-navy",
	                                         onCoverBackgroundChange,
	                                         spineDesign = "classic-solid",
	                                         onSpineDesignChange,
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
		<div className="p-4 flex flex-col gap-5 overflow-y-auto">
			{/* SECTION 1: BACKGROUND (Company Image Plates) */}
			<div className="flex flex-col gap-2">
				<span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
					<ImageIcon className="w-3.5 h-3.5 text-[#0a3d62]" />
					1. Background Artwork
				</span>
				<div className="grid grid-cols-2 gap-2">
					{COVER_BACKGROUND_PRESETS.map((bg) => {
						const isSelected = coverBackground === bg.key;
						return (
							<button
								key={bg.key}
								type="button"
								onClick={() => onCoverBackgroundChange?.(bg.key)}
								className={`p-2 rounded-lg border text-left transition flex items-center gap-2 ${
									isSelected
										? "border-[#0a3d62] bg-[#f4fafe] ring-1 ring-[#0a3d62]"
										: "border-slate-200 bg-white hover:bg-slate-50"
								}`}
							>
								<div
									style={{
										background:
											bg.fallbackGradient !== "none"
												? bg.fallbackGradient
												: "#e2e8f0",
									}}
									className="w-8 h-10 rounded-xs shrink-0 overflow-hidden border border-slate-300 relative"
								>
									{bg.frontImageUrl && (
										<img
											src={bg.frontImageUrl}
											alt={bg.name}
											onError={(e) => {
												e.currentTarget.style.display = "none";
											}}
											className="w-full h-full object-cover"
										/>
									)}
								</div>
								<div className="min-w-0 flex-1">
									<p className="text-[11px] font-bold text-slate-800 truncate">
										{bg.name}
									</p>
									<p className="text-[9px] text-slate-500 truncate">{bg.category}</p>
								</div>
							</button>
						);
					})}
				</div>
			</div>

			{/* SECTION 2: COLOR SCHEME */}
			<div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
				<span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
					<Palette className="w-3.5 h-3.5 text-[#0a3d62]" />
					2. Jacket Color
				</span>
				<div className="grid grid-cols-2 gap-1.5">
					{COLOR_SWATCHES.map((swatch) => {
						const isSelected = coverTheme === swatch.key;
						return (
							<button
								key={swatch.key}
								type="button"
								onClick={() => onCoverThemeChange(swatch.key)}
								className={`px-2.5 py-2 rounded-md border text-xs font-medium transition flex items-center gap-2 ${
									isSelected
										? "border-[#0a3d62] bg-[#f4fafe] text-[#0a3d62] font-semibold"
										: "border-slate-200 text-slate-700 hover:bg-slate-50"
								}`}
							>
								<span className={`w-3.5 h-3.5 rounded-full ring-2 shrink-0 ${swatch.dot}`} />
								<span className="truncate">{swatch.label}</span>
							</button>
						);
					})}
				</div>
			</div>

			{/* SECTION 3: SPINE DESIGN */}
			<div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
				<span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
					<Layers className="w-3.5 h-3.5 text-[#0a3d62]" />
					3. Spine Design
				</span>
				<div className="flex flex-col gap-1.5">
					{SPINE_DESIGN_PRESETS.map((sp) => {
						const isSelected = spineDesign === sp.key;
						return (
							<button
								key={sp.key}
								type="button"
								onClick={() => onSpineDesignChange?.(sp.key)}
								className={`w-full px-3 py-2 rounded-md border text-left transition flex items-center justify-between gap-2 ${
									isSelected
										? "border-[#0a3d62] bg-[#f4fafe] text-[#0a3d62]"
										: "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
								}`}
							>
								<div className="min-w-0">
									<p className="text-xs font-semibold truncate">{sp.name}</p>
									<p className="text-[10px] text-slate-500 truncate">{sp.description}</p>
								</div>
								{isSelected && <Check className="w-3.5 h-3.5 text-[#0a3d62] shrink-0" />}
							</button>
						);
					})}
				</div>
			</div>

			{/* Cover Copy Fields */}
			<div className="flex flex-col gap-1.5 pt-3 border-t border-slate-100">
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
