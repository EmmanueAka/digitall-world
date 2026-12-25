"use client";

import React, { useMemo } from "react";
import { ArrowLeft, BookOpen, Eye, Layers } from "lucide-react";
import {
	Chapter,
	COMPANY_IMPRINT,
	COVER_BACKGROUND_PRESETS,
	CoverDesignState,
	CoverThemeKey,
	HeadingStyleKey,
	JACKET_COLOR_PRESETS,
	PageLayoutConfig,
	PaperStock,
	TrimSize,
} from "./types";
import { getPageGeometry } from "@/utils/pageDimension";
import { formatPageNumber } from "@/utils/pageNumbering";

interface ReaderPreviewProps {
	bookTitle: string;
	subtitle?: string;
	authorName: string;
	authorBio?: string;
	backBlurb: string;
	retailPrice: string;
	estimatedPages: number;
	trimSize: TrimSize;
	paperStock?: PaperStock;
	lineSpacing?: number;
	dropCapsEnabled?: boolean;
	headingStyle?: HeadingStyleKey;
	pageLayout?: PageLayoutConfig;
	coverTheme: CoverThemeKey | string;
	coverBackground?: string;
	coverDesign?: CoverDesignState;
	activeChapter: Chapter;
	onReturnToEditor: () => void;
}

export default function ReaderPreview({
	                                      bookTitle,
	                                      subtitle = "",
	                                      authorName,
	                                      authorBio = "",
	                                      backBlurb,
	                                      retailPrice,
	                                      estimatedPages,
	                                      trimSize,
	                                      paperStock = "60# Cream",
	                                      lineSpacing = 1.62,
	                                      dropCapsEnabled = true,
	                                      headingStyle = "classic-serif",
	                                      pageLayout,
	                                      coverTheme,
	                                      coverBackground = "none",
	                                      coverDesign,
	                                      activeChapter,
	                                      onReturnToEditor,
                                      }: ReaderPreviewProps) {
	const activePreset =
		JACKET_COLOR_PRESETS.find((p) => p.key === coverTheme) || JACKET_COLOR_PRESETS[0];

	const activeBgPreset =
		COVER_BACKGROUND_PRESETS.find((b) => b.key === coverBackground) ||
		COVER_BACKGROUND_PRESETS[0];

	const displayTitle = coverDesign?.titleOverride ?? bookTitle;
	const displaySubtitle = coverDesign?.subtitleOverride ?? subtitle;
	const displayAuthor = coverDesign?.authorOverride ?? authorName;
	const frontBgImage = coverDesign?.customFrontBgUrl || activeBgPreset.frontImageUrl;
	const backBgImage = coverDesign?.customBackBgUrl || activeBgPreset.backImageUrl;
	const zones = coverDesign?.zonesOverrides || {};

	const getBackgroundTreatment = (side: "front" | "back") => {
		const isFront = side === "front";
		const opacity = (isFront ? zones.frontBackgroundOpacity : zones.backBackgroundOpacity) ?? 100;
		const scale = (isFront ? zones.frontBackgroundScale : zones.backBackgroundScale) ?? 100;
		const positionX = (isFront ? zones.frontBackgroundPositionX : zones.backBackgroundPositionX) ?? 50;
		const positionY = (isFront ? zones.frontBackgroundPositionY : zones.backBackgroundPositionY) ?? 50;
		const blur = (isFront ? zones.frontBackgroundBlur : zones.backBackgroundBlur) ?? 0;
		const brightness = (isFront ? zones.frontBackgroundBrightness : zones.backBackgroundBrightness) ?? 100;
		const contrast = (isFront ? zones.frontBackgroundContrast : zones.backBackgroundContrast) ?? 100;
		const grayscale = (isFront ? zones.frontBackgroundGrayscale : zones.backBackgroundGrayscale) ?? 0;
		return {
			opacity: opacity / 100,
			objectPosition: `${positionX}% ${positionY}%`,
			transform: `scale(${scale / 100})`,
			transformOrigin: `${positionX}% ${positionY}%`,
			filter: `blur(${blur}px) brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`,
		};
	};

	const textShadowPreset = zones.frontTextShadowPreset || "none";
	const textShadowColor = zones.frontTextShadowColor || "#000000";
	const textShadowBlur = zones.frontTextShadowBlur ?? 6;
	const textShadowX = zones.frontTextShadowOffsetX ?? 0;
	const textShadowY = zones.frontTextShadowOffsetY ?? 3;
	const textShadow = textShadowPreset === "soft"
		? `${textShadowX}px ${textShadowY}px ${textShadowBlur}px ${textShadowColor}`
		: textShadowPreset === "hard"
			? `${textShadowX}px ${textShadowY}px 0 ${textShadowColor}`
			: textShadowPreset === "glow"
				? `0 0 ${textShadowBlur}px ${textShadowColor}`
				: "none";

	const formattedChapterHtml = useMemo(() => {
		const raw = activeChapter?.content || "";
		if (!raw.trim()) return "<p>No content in this chapter yet.</p>";
		if (/<[a-z][\s\S]*>/i.test(raw)) {
			return raw;
		}
		return raw
			.split(/\n{2,}/)
			.map((para) => `<p>${para.replace(/\n/g, "<br />")}</p>`)
			.join("");
	}, [activeChapter?.content]);

	const pageGeo = getPageGeometry(trimSize);
	const previewScale = Math.min(1, 680 / pageGeo.widthPx);
	const isCreamPaper = paperStock === "60# Cream";
	const paperBgClass = isCreamPaper ? "bg-[#fbf8f1]" : "bg-white";

	const headingClassMap: Record<HeadingStyleKey, string> = {
		"classic-serif": "font-serif text-2xl font-bold tracking-tight text-slate-900 mb-4",
		"modern-editorial":
			"font-sans text-2xl font-extrabold uppercase tracking-wide border-l-4 border-[#0a3d62] pl-3 text-slate-900 mb-4",
		"minimal-centered":
			"font-serif text-xl font-semibold uppercase tracking-[0.2em] text-center text-slate-800 mb-5",
		"ornamental-chapter":
			"font-serif text-2xl font-bold text-center border-y border-amber-700/30 py-2.5 text-slate-900 mb-5",
		"dramatic-act-scene":
			"font-mono text-xl font-bold uppercase tracking-[0.24em] text-center text-slate-900 mb-5",
	};

	const headerLeftText = pageLayout?.headerLeft?.trim() || activeChapter.title;
	const headerRightText = pageLayout?.headerRight?.trim() || displayTitle;
	return (
		<div className="flex flex-col flex-1 min-w-0 bg-slate-100/80">
			{/* Top Proof Toolbar */}
			<div className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sticky top-0 z-20">
				<div className="flex items-center gap-2 text-slate-700 font-medium">
					<Eye className="w-4 h-4 text-[#0a3d62]" />
					<span>Bookstore Listing &amp; Typeset Proof Mode</span>
					<span className="hidden sm:inline text-slate-400">•</span>
					<span className="hidden sm:inline text-slate-500">
						{trimSize} • {paperStock}
					</span>
				</div>
				<button
					type="button"
					onClick={onReturnToEditor}
					className="inline-flex items-center gap-1.5 text-[#0a3d62] font-semibold hover:underline cursor-pointer"
				>
					<ArrowLeft className="w-3.5 h-3.5" />
					Return to Editor
				</button>
			</div>

			{/* Main Proof Container */}
			<div className="flex-1 p-3 sm:p-6 md:p-8 overflow-y-auto flex flex-col items-center gap-8">
				{/* 1. Exact Front & Back Cover Proof */}
				<div className="w-full max-w-245 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-8 flex flex-col gap-6">
					<div className="flex flex-col xl:flex-row gap-8 items-start">
						{/* Exact-format cover spread */}
						<div className="flex items-stretch justify-center gap-3 shrink-0 mx-auto xl:mx-0">
							{/* Front Cover */}
							<div
								style={{
									background: activePreset.frontBg,
									width: `${pageGeo.widthPx * previewScale * 0.62}px`,
									height: `${pageGeo.heightPx * previewScale * 0.62}px`,
								}}
								className="relative shrink-0 shadow-lg overflow-hidden flex flex-col justify-between p-[5%] text-center ring-1 ring-black/15"
							>
								{activeBgPreset.fallbackGradient &&
									activeBgPreset.fallbackGradient !== "none" && (
										<div
											style={{ background: activeBgPreset.fallbackGradient }}
											className="absolute inset-0 z-0 pointer-events-none"
										/>
									)}
								{coverDesign?.overlayImages?.filter((image) => image.targetSide === "front").map((image) => (
									<img
										key={image.id}
										src={image.src}
										alt="Front cover artwork"
										style={{ position: "absolute", left: `${image.xPercent}%`, top: `${image.yPercent}%`, width: `${image.widthPx * previewScale}px`, transform: "translate(-50%, -50%)", opacity: image.opacity, objectFit: "contain", zIndex: 15 }}
										className="pointer-events-none"
									/>
								))}
								{frontBgImage && (
									<img
										src={frontBgImage}
										alt={displayTitle}
										style={getBackgroundTreatment("front")}
										onError={(e) => {
											e.currentTarget.style.display = "none";
										}}
										className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
									/>
								)}
								<div className="relative z-10 my-auto">
									<p
										style={{
											color: zones.frontTitleColor || activePreset.titleHex,
											fontFamily: zones.frontTitleFont
												? `'${zones.frontTitleFont}', serif`
												: undefined,
												textShadow,
										}}
										className="text-sm font-extrabold uppercase leading-snug tracking-wide drop-shadow"
									>
										<span className="whitespace-pre-line">{displayTitle}</span>
									</p>
									{displaySubtitle && (
										<p
											style={{
												color: zones.frontSubtitleColor || activePreset.accentHex,
												textShadow,
											}}
											className="text-[10px] mt-1 line-clamp-2 drop-shadow"
										>
											<span className="whitespace-pre-line">{displaySubtitle}</span>
										</p>
									)}
								</div>
								<p
									style={{
										color: zones.frontAuthorColor || activePreset.titleHex,
									}}
									className="relative z-10 text-[10px] font-bold uppercase tracking-widest drop-shadow"
								>
									{displayAuthor}
								</p>
							</div>

							{/* Back Cover */}
							<div
								style={{
									background: activePreset.frontBg,
									color: zones.backTextColor || activePreset.backTextHex,
									width: `${pageGeo.widthPx * previewScale * 0.62}px`,
									height: `${pageGeo.heightPx * previewScale * 0.62}px`,
								}}
								className="relative shrink-0 shadow-lg overflow-hidden flex flex-col justify-between p-[5%] ring-1 ring-black/15"
							>
								{activeBgPreset.fallbackGradient &&
									activeBgPreset.fallbackGradient !== "none" && (
										<div
											style={{ background: activeBgPreset.fallbackGradient }}
											className="absolute inset-0 z-0 pointer-events-none"
										/>
									)}
								{coverDesign?.overlayImages?.filter((image) => image.targetSide === "back").map((image) => (
									<img
										key={image.id}
										src={image.src}
										alt="Back cover artwork"
										style={{ position: "absolute", left: `${image.xPercent}%`, top: `${image.yPercent}%`, width: `${image.widthPx * previewScale}px`, transform: "translate(-50%, -50%)", opacity: image.opacity, objectFit: "contain", zIndex: 15 }}
										className="pointer-events-none"
									/>
								))}
								{backBgImage && (
									<img
										src={backBgImage}
										alt="Back Cover Proof"
										style={getBackgroundTreatment("back")}
										onError={(e) => {
											e.currentTarget.style.display = "none";
										}}
										className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
									/>
								)}
								<div
									style={{ paddingTop: `${(zones.backBlurbTopPaddingPx || 24) * previewScale}px` }}
									className={`relative z-10 ${zones.backTextBackdrop ? "bg-black/45 backdrop-blur-sm rounded-lg p-3 border border-white/15" : ""}`}
								>
									{coverDesign?.hookHeadline && <h3 className="text-[8.5px] font-extrabold uppercase tracking-wide mb-1" style={{ color: zones.backAccentColor }}>{coverDesign.hookHeadline}</h3>}
									<p className="text-[8.5px] leading-relaxed font-serif">{backBlurb}</p>
								</div>
								<div className="relative z-10 pt-1.5 border-t border-current/20 flex items-center justify-between gap-1">
									<div className="flex items-center gap-1 min-w-0">
										<img
											src={coverDesign?.authorPhotoUrl || COMPANY_IMPRINT.logo}
											alt={COMPANY_IMPRINT.name}
											onError={(e) => {
												e.currentTarget.style.display = "none";
											}}
											className="w-4 h-4 object-contain bg-white rounded-2xs p-0.5 shrink-0"
										/>
										<span className="text-[6.5px] font-bold uppercase truncate">
											{COMPANY_IMPRINT.name}
										</span>
									</div>
									<div className="bg-white text-slate-900 text-[6.5px] font-mono font-bold px-1 py-0.5 rounded-2xs shrink-0 text-center">
										<div>ISBN {coverDesign?.isbnCode || "978-1-958412-04-6"}</div>
										<div>${retailPrice}</div>
									</div>
								</div>
							</div>
						</div>
						{/* Bookstore Metadata Summary */}
						<div className="flex flex-col gap-2 flex-1">
							<span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0a3d62]">
								<BookOpen className="w-3.5 h-3.5" />
								Bookstore Listing &amp; Jacket Proof
							</span>
							<h2 className="whitespace-pre-line text-2xl font-bold text-slate-900">{displayTitle}</h2>
							{displaySubtitle && (
								<p className="whitespace-pre-line text-sm font-medium text-slate-500">{displaySubtitle}</p>
							)}
							<p className="text-sm text-slate-700 font-medium">By {displayAuthor}</p>
							<p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">
								{backBlurb}
							</p>
							{authorBio && (
								<p className="text-xs text-slate-500 italic mt-1">
									About the Author: {authorBio}
								</p>
							)}
							<div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-slate-100">
								<span className="text-xl font-bold text-[#0a3d62]">${retailPrice}</span>
								<span className="text-xs text-slate-500">
									• {estimatedPages} pages • {trimSize} • {paperStock}
								</span>
							</div>
						</div>
					</div>
				</div>
				{/* 2. Exact formatted interior pages */}
				<div className="w-full max-w-245 flex flex-col items-center gap-4">
					<div className="flex items-center justify-between px-1 text-xs text-slate-500">
						<span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
							<Layers className="w-3.5 h-3.5 text-[#0a3d62]" />
							Formatted Interior Proof — {activeChapter.title}
						</span>
						<span>Line Spacing: {lineSpacing}×</span>
					</div>

					<div
						style={{
							width: `${pageGeo.widthPx}px`,
							height: `${pageGeo.heightPx}px`,
							padding: `${pageGeo.marginY}px ${pageGeo.marginX}px`,
							lineHeight,
						}}
						className={`${paperBgClass} max-w-full shrink-0 border border-slate-300/90 shadow-xl flex flex-col justify-between transition-colors`}
					>
						{/* Running Header */}
						<div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-200/70 pb-2 mb-8">
							<span className="truncate max-w-[48%]" style={{ fontFamily: pageLayout?.headerFontFamily, fontSize: pageLayout?.headerFontSize }}>{headerLeftText}</span>
							{pageLayout?.pageNumberPosition === "header-right" && pageLayout?.showPageNumbers !== false ? (
								<span className="tabular-nums font-medium text-slate-500" style={{ fontFamily: pageLayout?.pageNumberFontFamily, fontSize: pageLayout?.pageNumberFontSize }}>{formatPageNumber(activeChapter.pageStart || 1, estimatedPages, pageLayout?.pageNumberStyle || "numeric", pageLayout?.pageNumberFormat || "number-only")}</span>
							) : (
								<span className="truncate max-w-[48%]" style={{ fontFamily: pageLayout?.headerFontFamily, fontSize: pageLayout?.headerFontSize }}>{headerRightText}</span>
							)}
						</div>

						{/* Chapter Title + Rendered HTML Body */}
						<div className="flex-1">
							<h2 className={headingClassMap[headingStyle]}>{activeChapter.title}</h2>

							<div
								style={{ lineHeight: lineSpacing }}
								className={`font-serif text-[15.5px] text-slate-800 space-y-4 [&_p]:mb-3 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-400 [&_blockquote]:pl-4 [&_blockquote]:italic [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_th]:bg-slate-100 [&_img]:max-w-full [&_img]:mx-auto [&_img]:my-4 ${
									dropCapsEnabled
										? "[&>p:first-of-type::first-letter]:float-left [&>p:first-of-type::first-letter]:text-5xl [&>p:first-of-type::first-letter]:font-bold [&>p:first-of-type::first-letter]:leading-[0.82] [&>p:first-of-type::first-letter]:pr-2.5 [&>p:first-of-type::first-letter]:pt-1 [&>p:first-of-type::first-letter]:text-[#0a3d62]"
										: ""
								}`}
								dangerouslySetInnerHTML={{ __html: formattedChapterHtml }}
							/>
						</div>

						{/* Running Footer & Page Number */}
						<div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-200/70 pt-3 mt-10">
							{pageLayout?.pageNumberPosition === "footer-left" && pageLayout?.showPageNumbers !== false && (
								<span className="font-serif font-semibold text-slate-600">
									{formatPageNumber(activeChapter.pageStart || 1, estimatedPages, pageLayout?.pageNumberStyle || "numeric", pageLayout?.pageNumberFormat || "number-only")}
								</span>
							)}
							<span className={`${pageLayout?.pageNumberPosition === "footer-center" ? "text-left max-w-[35%]" : "text-left"}`}>{pageLayout?.footerText || ""}</span>
							{pageLayout?.pageNumberPosition === "footer-center" && pageLayout?.showPageNumbers !== false && (
								<span className="font-serif font-semibold text-slate-600 mx-auto">
									{formatPageNumber(activeChapter.pageStart || 1, estimatedPages, pageLayout?.pageNumberStyle || "numeric", pageLayout?.pageNumberFormat || "number-only")}
								</span>
							)}
							{pageLayout?.pageNumberPosition === "footer-right" && pageLayout?.showPageNumbers !== false && (
								<span className="font-serif font-semibold text-slate-600">
									{formatPageNumber(activeChapter.pageStart || 1, estimatedPages, pageLayout?.pageNumberStyle || "numeric", pageLayout?.pageNumberFormat || "number-only")}
								</span>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
