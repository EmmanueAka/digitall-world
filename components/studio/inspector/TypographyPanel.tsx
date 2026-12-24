"use client";

import React, {useState} from "react";
import { BookOpen, LayoutTemplate, ListOrdered, Sparkles } from "lucide-react";
import {
	BOOK_INTERIOR_TEMPLATES,
	BookTemplateKey,
	BindingType,
	Chapter,
	HeadingStyleKey,
	PaperStock,
	TrimSize,
	TRIM_SIZE_OPTIONS, BINDING_OPTIONS,
} from "../types";
import {FrontMatterDesignKey, FRONT_MATTER_DESIGN_PRESETS, FrontMatterSectionType} from "@/utils/frontMatterStyle";

interface TypographyPanelProps {
	chapters: Chapter[];
	trimSize: TrimSize;
	onTrimSizeChange: (size: TrimSize) => void;
	paperStock: PaperStock;
	bindingType?: BindingType;
	onBindingTypeChange?: (type: BindingType) => void;
	onPaperStockChange: (stock: PaperStock) => void;
	headingStyle: HeadingStyleKey;
	onHeadingStyleChange: (style: HeadingStyleKey) => void;
	onApplyTemplate: (key: BookTemplateKey) => void;
	onGenerateTOC: () => void;
	onBeautifyFrontMatter?: (design: FrontMatterDesignKey) => void;
	onInsertFrontMatter?: (
		type: FrontMatterSectionType,
		design: FrontMatterDesignKey
	) => void;
	onInsertBlock?: (
		blockType: "chapter" | "act-scene" | "article-lead" | "ornament-divider" | "pull-quote"
	) => void;
}

const HEADING_DESIGNS: {
	key: HeadingStyleKey;
	name: string;
	previewClass: string;
}[] = [
	{
		key: "classic-serif",
		name: "Classic Editorial",
		previewClass: "text-left border-b border-slate-200 pb-1 font-serif",
	},
	{
		key: "modern-editorial",
		name: "Bold Left Accent",
		previewClass: "text-left border-l-4 border-[#0a3d62] pl-2.5 font-sans",
	},
	{
		key: "dramatic-act-scene",
		name: "Act I • Scene 1",
		previewClass: "text-center uppercase tracking-widest bg-slate-50 border border-slate-200 py-1 text-[10px]",
	},
	{
		key: "minimal-centered",
		name: "Centered Formal",
		previewClass: "text-center uppercase tracking-wider font-serif",
	},
	{
		key: "ornamental-chapter",
		name: "Ornamental Double Rule",
		previewClass: "text-center border-y border-amber-700/30 py-1.5 italic font-serif",
	},
];

const CATEGORIES = [
	"Fiction",
	"Trade & Non-Fiction",
	"Workbook & Academic",
	"International",
] as const;

export default function TypographyPanel({
	                                        chapters = [],
	                                        trimSize,
	                                        onTrimSizeChange,
	                                        paperStock,
	                                        onPaperStockChange,
											bindingType = "perfect-bound",
											onBindingTypeChange,
	                                        headingStyle,
	                                        onHeadingStyleChange,
	                                        onApplyTemplate,
	                                        onGenerateTOC,
	                                        onBeautifyFrontMatter,
											onInsertFrontMatter,
											onInsertBlock
                                        }: TypographyPanelProps) {
	const hasTOC = chapters.some((c) => c.id === "toc-front-matter");

	const [frontMatterDesign, setFrontMatterDesign] = React.useState<FrontMatterDesignKey>("classic-literary")

	return (
		<div className="p-4 flex flex-col gap-6 text-sm">
			{/* 1. One-Click Book Interior Templates */}
			<section className="flex flex-col gap-2.5">
				<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
					<LayoutTemplate className="w-3.5 h-3.5 text-[#0a3d62]" />
					<span>Book Interior Templates</span>
				</div>
				<div className="grid grid-cols-1 gap-2">
					{BOOK_INTERIOR_TEMPLATES.map((tpl) => (
						<button
							key={tpl.key}
							type="button"
							onClick={() => onApplyTemplate(tpl.key)}
							className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 transition group"
						>
							<div className="flex items-center justify-between">
								<span className="text-xs font-semibold text-slate-800 group-hover:text-[#0a3d62]">
									{tpl.name}
								</span>
								<Sparkles className="w-3 h-3 text-amber-600 opacity-75" />
							</div>
							<p className="text-[11px] text-slate-500 mt-0.5">{tpl.tagline}</p>
						</button>
					))}
				</div>
			</section>

			{/* 2. Chapter Heading Designs */}
			<section className="flex flex-col gap-2.5 pt-4 border-t border-slate-200">
				<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
					<BookOpen className="w-3.5 h-3.5 text-[#0a3d62]" />
					<span>Chapter Heading Design</span>
				</div>
				<div className="grid grid-cols-2 gap-2">
					{HEADING_DESIGNS.map((design) => {
						const active = headingStyle === design.key;
						return (
							<button
								key={design.key}
								type="button"
								onClick={() => onHeadingStyleChange(design.key)}
								className={`p-2.5 rounded-lg border text-left transition flex flex-col gap-1.5 ${
									active
										? "bg-[#f4fafe] border-[#0a3d62] text-[#0a3d62]"
										: "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
								}`}
							>
								<div className={`text-[11px] font-bold text-slate-800 ${design.previewClass}`}>
									Chapter I
								</div>
								<span className="text-[10px] font-medium text-slate-500">
									{design.name}
								</span>
							</button>
						);
					})}
				</div>
			</section>
			<section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
				<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
					<Sparkles className="w-3.5 h-3.5 text-amber-600" />
					<span>Insert Page &amp; Scene Blocks</span>
				</div>
				<div className="grid grid-cols-2 gap-1.5 text-xs">
					<button
						type="button"
						onClick={() => onInsertBlock?.("chapter")}
						className="p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
					>
						+ New Chapter
					</button>
					<button
						type="button"
						onClick={() => onInsertBlock?.("act-scene")}
						className="p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
					>
						+ Act / Scene
					</button>
					<button
						type="button"
						onClick={() => onInsertBlock?.("article-lead")}
						className="p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
					>
						+ Article Lead
					</button>
					<button
						type="button"
						onClick={() => onInsertBlock?.("ornament-divider")}
						className="p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
					>
						+ Scene Break (✦)
					</button>
					<button
						type="button"
						onClick={() => onInsertBlock?.("pull-quote")}
						className="col-span-2 p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
					>
						+ Editorial Pull-Quote / Callout
					</button>
				</div>
			</section>

			{/* Front Matter & Preliminaries */}
			<section className="flex flex-col gap-2.5 pt-4 border-t border-slate-200">
				<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
					<BookOpen className="w-3.5 h-3.5 text-[#0a3d62]" />
					<span>Front Matter &amp; Preliminaries</span>
				</div>

				<div className="grid grid-cols-2 gap-1.5">
					{FRONT_MATTER_DESIGN_PRESETS.map((preset) => (
						<button
							key={preset.key}
							type="button"
							onClick={() => {
								setFrontMatterDesign(preset.key);
								onBeautifyFrontMatter?.(preset.key);
							}}
							className={`p-2 rounded-lg border text-left transition ${
								frontMatterDesign === preset.key
									? "bg-[#f4fafe] border-[#0a3d62] text-[#0a3d62]"
									: "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
							}`}
						>
							<div className="text-[11px] font-semibold">{preset.name}</div>
							<div className="text-[10px] text-slate-500 line-clamp-1">
								{preset.tagline}
							</div>
						</button>
					))}
				</div>

				<button
					type="button"
					onClick={() => onBeautifyFrontMatter?.(frontMatterDesign)}
					className="w-full py-1.5 px-3 rounded-lg bg-[#f4fafe] hover:bg-sky-100/80 text-[#0a3d62] border border-sky-200 text-xs font-semibold transition flex items-center justify-center gap-1.5"
				>
					<Sparkles className="w-3.5 h-3.5 text-amber-500" />
					Auto-Detect &amp; Beautify Front Pages
				</button>

				<div className="grid grid-cols-2 gap-1.5 text-xs">
					{(
						[
							["title-page", "+ Title Page"],
							["copyright", "+ Copyright"],
							["dedication", "+ Dedication"],
							["acknowledgments", "+ Acknowledgments"],
							["foreword", "+ Foreword"],
							["preface", "+ Preface"],
						] as const
					).map(([type, label]) => (
						<button
							key={type}
							type="button"
							onClick={() => onInsertFrontMatter?.(type, frontMatterDesign)}
							className="p-2 rounded border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/60 text-left font-medium text-slate-700 transition"
						>
							{label}
						</button>
					))}
				</div>
			</section>
			{/* 3. Table of Contents Generator */}
			<section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
						<ListOrdered className="w-3.5 h-3.5 text-[#0a3d62]" />
						<span>Table of Contents</span>
					</div>
					<span className="text-[11px] text-slate-400">
						{chapters.length} sections
					</span>
				</div>
				<button
					type="button"
					onClick={onGenerateTOC}
					className="w-full py-2 px-3 rounded-lg bg-[#0a3d62] hover:bg-[#082f4c] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-2xs"
				>
					<ListOrdered className="w-3.5 h-3.5" />
					{hasTOC ? "Refresh Table of Contents" : "Generate Table of Contents"}
				</button>
				<p className="text-[11px] text-slate-500 leading-relaxed">
					Builds an auto-numbered front-matter contents page from your current chapter outline.
				</p>
			</section>

			<section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
				<h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
					Binding &amp; Booklet Type
				</h3>
				<div className="grid grid-cols-1 gap-1.5">
					{BINDING_OPTIONS.map((opt) => {
						const active = bindingType === opt.key;
						return (
							<button
								key={opt.key}
								type="button"
								onClick={() => onBindingTypeChange?.(opt.key)}
								className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center justify-between ${
									active
										? "bg-[#f4fafe] border-[#0a3d62] text-[#0a3d62]"
										: "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
								}`}
							>
								<div className="flex flex-col">
									<span className="text-xs font-semibold">{opt.name}</span>
									<span className="text-[11px] text-slate-500">{opt.tagline}</span>
								</div>
								{active && <span className="w-2 h-2 rounded-full bg-[#0a3d62] shrink-0" />}
							</button>
						);
					})}
				</div>
			</section>


			{/* 4. Book Trim Size Selector */}
			<section className="flex flex-col gap-2.5 pt-4 border-t border-slate-200">
				<div className="flex items-center justify-between">
					<h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
						Book Trim Size
					</h3>
					<span className="text-[11px] font-medium text-[#0a3d62] bg-[#f4fafe] px-2 py-0.5 rounded">
						{trimSize}
					</span>
				</div>

				{CATEGORIES.map((category) => {
					const items = TRIM_SIZE_OPTIONS.filter((opt) => opt.category === category);
					return (
						<div key={category} className="flex flex-col gap-1.5">
							<p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mt-1">
								{category}
							</p>
							<div className="grid grid-cols-1 gap-1.5">
								{items.map((opt) => {
									const isSelected = trimSize === opt.value;
									return (
										<button
											key={opt.value}
											type="button"
											onClick={() => onTrimSizeChange(opt.value)}
											className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center justify-between ${
												isSelected
													? "bg-[#f4fafe] border-[#0a3d62] text-[#0a3d62]"
													: "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
											}`}
										>
											<div className="flex flex-col">
												<span className="text-xs font-semibold">{opt.label}</span>
												<span className="text-[11px] text-slate-500">
													{opt.description}
												</span>
											</div>
											{isSelected && (
												<span className="w-2 h-2 rounded-full bg-[#0a3d62] shrink-0" />
											)}
										</button>
									);
								})}
							</div>
						</div>
					);
				})}
			</section>

			{/* 5. Paper Stock */}
			<section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
				<h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
					Interior Paper Stock
				</h3>
				<div className="grid grid-cols-2 gap-2">
					{(["60# Cream", "50# White"] as PaperStock[]).map((stock) => (
						<button
							key={stock}
							type="button"
							onClick={() => onPaperStockChange(stock)}
							className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition ${
								paperStock === stock
									? "bg-[#f4fafe] border-[#0a3d62] text-[#0a3d62]"
									: "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
							}`}
						>
							{stock}
						</button>
					))}
				</div>
			</section>

		</div>
	);
}
