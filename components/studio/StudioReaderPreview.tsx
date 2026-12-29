"use client";

import React, { useEffect, useMemo } from "react";
import { ArrowLeft, BookOpen, Eye, Layers, Camera } from "lucide-react";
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
import { paginateHtmlByDom } from "@/utils/bookPaginator";
import { BOOK_COVER_TEMPLATES } from "@/utils/coverTemplates";
import { BOOK_GOOGLE_FONTS, loadGoogleFont } from "@/utils/googleFonts";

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
	chapters?: Chapter[];
	onReturnToEditor: () => void;
	spineWidth?: string;
	spineDesign?: string;
}

const BASE_FONT_SIZE = 15.5;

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
										  chapters,
										  spineWidth = "0.55",
										  spineDesign = "classic-solid",
									  }: ReaderPreviewProps) {
	const selectedTemplateKey =
		coverDesign?.selectedTemplateKey ||
		BOOK_COVER_TEMPLATES[0]?.key ||
		"corel-royal-navy";
	const activeTemplate =
		BOOK_COVER_TEMPLATES.find((t) => t.key === selectedTemplateKey) ||
		BOOK_COVER_TEMPLATES[0];

	const activePreset =
		JACKET_COLOR_PRESETS.find((p) => p.key === coverTheme) || JACKET_COLOR_PRESETS[0];

	const activeBgPreset =
		COVER_BACKGROUND_PRESETS.find((b) => b.key === coverBackground) ||
		COVER_BACKGROUND_PRESETS[0];

	const zonesOverrides = coverDesign?.zonesOverrides || {};
	const zones = {
		...activeTemplate.zones,
		frontTitleColor: activePreset.titleHex,
		frontSubtitleColor: activePreset.accentHex,
		frontAuthorColor: activePreset.titleHex,
		backTextColor: activePreset.backTextHex,
		backAccentColor: activePreset.accentHex,
		...zonesOverrides,
	};

	useEffect(() => {
		if (zones.frontTitleFont) loadGoogleFont(zones.frontTitleFont);
	}, [zones.frontTitleFont]);

	const displayTitle = coverDesign?.titleOverride ?? bookTitle;
	const displaySubtitle = coverDesign?.subtitleOverride ?? subtitle;
	const displayAuthor = coverDesign?.authorOverride ?? authorName;
	const hideTemplateArt = Boolean(zonesOverrides.hideTemplateArt);

	const frontBgImage =
		coverDesign?.customFrontBgUrl ||
		(!hideTemplateArt && activeTemplate.frontBgImageUrl
			? activeTemplate.frontBgImageUrl
			: coverBackground !== "none"
				? activeBgPreset.frontImageUrl
				: "");

	const backBgImage =
		coverDesign?.customBackBgUrl ||
		(!hideTemplateArt && activeTemplate.backBgImageUrl
			? activeTemplate.backBgImageUrl
			: coverBackground !== "none"
				? activeBgPreset.backImageUrl
				: "");


	const spinePx = Math.max(24, Math.round(parseFloat(spineWidth || "0.55") * 50));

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
	const textShadow = (() => {
		switch (textShadowPreset) {
			case "soft":
				return `${textShadowX}px ${textShadowY}px ${textShadowBlur}px ${textShadowColor}`;
			case "hard":
				return `${textShadowX}px ${textShadowY}px 0 ${textShadowColor}`;
			case "outline": {
				const w = Math.max(1, textShadowBlur / 3);
				return `-${w}px -${w}px 0 ${textShadowColor}, ${w}px -${w}px 0 ${textShadowColor}, -${w}px ${w}px 0 ${textShadowColor}, ${w}px ${w}px 0 ${textShadowColor}`;
			}
			case "glow":
				return `0 0 ${textShadowBlur}px ${textShadowColor}`;
			default:
				return "none";
		}
	})();

	const pageGeo = getPageGeometry(trimSize);
	const isCreamPaper = paperStock === "60# Cream";
	const paperBgClass = isCreamPaper ? "bg-[#fbf8f1]" : "bg-white";

	const paginatedBookPages = useMemo(() => {
		const targetChapters = chapters && chapters.length > 0 ? chapters : [activeChapter];
		const printableWidth = pageGeo.widthPx - pageGeo.marginX * 2;
		const headerFooterReserve = 82;
		const chapterOpeningHeaderReserve = 56;

		const firstPageBodyHeight = Math.max(
			140,
			pageGeo.contentHeightPx - headerFooterReserve - chapterOpeningHeaderReserve
		);
		const nextPagesBodyHeight = Math.max(
			160,
			pageGeo.contentHeightPx - headerFooterReserve
		);
		const computedLineHeight = Math.round(BASE_FONT_SIZE * lineSpacing);

		const allPages: Array<{
			chapterId: string;
			chapterTitle: string;
			pageNumber: number;
			isChapterFirstPage: boolean;
			html: string;
		}> = [];

		let runningPageNum = 1;

		for (const chap of targetChapters) {
			const raw = chap?.content || "";
			const normalizedHtml = !raw.trim()
				? "<p>No content in this chapter yet.</p>"
				: /<[a-z][\s\S]*>/i.test(raw)
					? raw
					: raw
						.split(/\n{2,}/)
						.map((para) => `<p>${para.replace(/\n/g, "<br />")}</p>`)
						.join("");

			const splitPages = paginateHtmlByDom(
				normalizedHtml,
				printableWidth,
				firstPageBodyHeight,
				nextPagesBodyHeight,
				BASE_FONT_SIZE,
				computedLineHeight,
				"justify",
				dropCapsEnabled
			);

			splitPages.forEach((pageHtml, idx) => {
				allPages.push({
					chapterId: chap.id,
					chapterTitle: chap.title,
					pageNumber: runningPageNum++,
					isChapterFirstPage: idx === 0,
					html: pageHtml,
				});
			});
		}

		return allPages;
	}, [
		chapters,
		activeChapter,
		pageGeo.widthPx,
		pageGeo.marginX,
		pageGeo.contentHeightPx,
		lineSpacing,
		dropCapsEnabled,
	]);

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
						{trimSize} • {paperStock} • {paginatedBookPages.length} Pages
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
				{/* 1. Mirrored Full Jacket Proof (Back + Spine + Front identical to CoverDesign.tsx) */}
				<div className="w-full max-w-245 bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-8 flex flex-col gap-6">
					<div className="flex flex-col xl:flex-row gap-8 items-start">
						{/* Scaled Full-Jacket Mirror */}
						<div className="overflow-x-auto max-w-full mx-auto xl:mx-0">
							<div
								style={{
									transform: "scale(0.66)",
									transformOrigin: "top left",
									width: `${320 + spinePx + 320}px`,
									height: "490px",
									marginBottom: `${-490 * 0.34}px`,
									marginRight: `${-(320 + spinePx + 320) * 0.34}px`,
								}}
								className="flex items-stretch rounded-lg overflow-hidden shadow-xl border border-slate-300"
							>
								{/* BACK COVER (Exact mirror of CoverDesign.tsx) */}
								<div
									style={{ background: activePreset.frontBg, color: zones.backTextColor }}
									className="relative w-[320px] h-[490px] shrink-0 overflow-hidden flex flex-col justify-between p-6"
								>
									{activeBgPreset.fallbackGradient &&
										activeBgPreset.fallbackGradient !== "none" && (
											<div
												style={{ background: activeBgPreset.fallbackGradient }}
												className="absolute inset-0 z-0 pointer-events-none"
											/>
										)}
									{backBgImage && (
										<img
											src={backBgImage}
											alt="Back Cover"
											style={getBackgroundTreatment("back")}
											onError={(e) => {
												e.currentTarget.style.display = "none";
											}}
											className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
										/>
									)}
									{coverDesign?.overlayImages
										?.filter((i) => i.targetSide === "back")
										.map((item) => {
											const blurRatio = Math.min(48, Math.round((item.edgeBlur / 40) * 48));
											const maskCss =
												item.edgeBlur > 0
													? `radial-gradient(ellipse at center, black ${100 - blurRatio}%, transparent 100%)`
													: undefined;
											return (
												<img
													key={item.id}
													src={item.src}
													alt="Back artwork"
													style={{
														position: "absolute",
														left: `${item.xPercent}%`,
														top: `${item.yPercent}%`,
														width: `${item.widthPx}px`,
														transform: "translate(-50%, -50%)",
														opacity: item.opacity,
														WebkitMaskImage: maskCss,
														maskImage: maskCss,
														zIndex: 15,
													}}
													className="object-contain pointer-events-none"
												/>
											);
										})}
									<div
										style={{ paddingTop: `${zones.backBlurbTopPaddingPx}px` }}
										className="relative z-10 flex flex-col gap-2"
									>
										<div
											className={
												zones.backTextBackdrop
													? "bg-black/45 backdrop-blur-xs rounded-lg p-3.5 border border-white/15"
													: ""
											}
										>
											{coverDesign?.hookHeadline?.trim() && (
												<h3
													style={{ color: zones.backAccentColor }}
													className="text-xs font-extrabold uppercase tracking-wide leading-snug mb-1.5"
												>
													{coverDesign.hookHeadline}
												</h3>
											)}
											<p className="text-[11px] leading-[1.6] whitespace-pre-line line-clamp-10 font-serif">
												{backBlurb}
											</p>
										</div>
									</div>
									<div
										className={`relative z-10 flex flex-col gap-2.5 pt-2.5 ${
											zones.backTextBackdrop
												? "bg-black/45 backdrop-blur-xs rounded-lg p-3 border border-white/15"
												: "border-t border-current/20"
										}`}
									>
										<div className="flex items-center gap-2.5">
											<div className="w-10 h-10 rounded-full border border-current/40 overflow-hidden shrink-0 bg-black/20 flex items-center justify-center">
												{coverDesign?.authorPhotoUrl ? (
													<img
														src={coverDesign.authorPhotoUrl}
														alt={displayAuthor}
														className="w-full h-full object-cover"
													/>
												) : (
													<Camera className="w-4 h-4 opacity-80" />
												)}
											</div>
											<div className="min-w-0 flex-1">
												<p className="text-xs font-bold truncate">{displayAuthor}</p>
												<p className="text-[9.5px] leading-snug line-clamp-2 opacity-90">
													{authorBio}
												</p>
											</div>
										</div>
										<div className="flex items-end justify-between gap-2">
											<div className="flex items-center gap-2 min-w-0">
												<img
													src={COMPANY_IMPRINT.logo}
													alt={COMPANY_IMPRINT.name}
													onError={(e) => {
														e.currentTarget.style.display = "none";
													}}
													className="w-7 h-7 object-contain rounded-xs bg-black/95 p-0.5 shrink-0"
												/>
												<div className="flex flex-col min-w-0">
													<span className="text-[8.5px] font-bold uppercase tracking-[0.2em] opacity-95 truncate">
														{COMPANY_IMPRINT.name}
													</span>
													<span className="text-[8px] opacity-75">
														{COMPANY_IMPRINT.tagline}
													</span>
												</div>
											</div>
											<div className="bg-white text-slate-900 rounded-xs px-2 py-1 shadow-md flex flex-col items-center border border-slate-300">
												<div className="flex items-center justify-between w-full text-[7.5px] font-bold tracking-tight mb-0.5">
													<span className="text-[6.5px] font-mono tracking-widest mt-0.5">
													{(coverDesign?.isbnCode || "978-1-958412-04-6")
														.replace(/[^0-9]/g, "")
														.slice(0, 13) || "9781958412046"}
												</span>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div
									style={{
										width: `${spinePx}px`,
										background:
											spineDesign === "contrast-black"
												? "#0f172a"
												: spineDesign === "minimal-foil"
													? "#ffffff"
													: spineDesign === "split-band"
														? `linear-gradient(180deg, ${activePreset.spineBg} 0%, ${activePreset.spineBg} 74%, ${activePreset.accentHex} 74%, ${activePreset.accentHex} 100%)`
														: activePreset.spineBg,
										color:
											spineDesign === "contrast-black"
												? "#fbbf24"
												: spineDesign === "minimal-foil"
													? "#0f172a"
													: activePreset.spineText,
										borderTop: spineDesign === "gold-ruled" ? "4px solid #f59e0b" : undefined,
										borderBottom: spineDesign === "gold-ruled" ? "4px solid #f59e0b" : undefined,
									}}
									className="flex flex-col items-center justify-between py-6 px-1 relative shrink-0 border-x border-white/15"
								>
									<span className="text-[8px] font-bold">
										{spineDesign === "gold-ruled"
											? "❖"
											: spineDesign === "split-band"
												? "✦"
												: spineDesign === "minimal-foil"
													? "•"
													: "★"}
									</span>
									<div
										style={{ writingMode: "vertical-rl" }}
										className="rotate-180 text-[10px] font-extrabold tracking-[0.18em] uppercase truncate max-h-[340px]"
									>
										{displayTitle} • <span className="opacity-80">{displayAuthor}</span>
									</div>
									<div className="rounded-full bg-black">
										<img
											src={COMPANY_IMPRINT.logo}
											alt={COMPANY_IMPRINT.name}
											onError={(e) => {
												e.currentTarget.style.display = "none";
											}}
											className="w-5 h-5 object-contain rounded-2xs p-0.5"
										/>
									</div>
								</div>

								{/* FRONT COVER (Exact mirror of CoverDesign.tsx) */}
								<div
									style={{ background: activePreset.frontBg }}
									className="relative w-[320px] h-[490px] shrink-0 overflow-hidden flex flex-col justify-between p-7"
								>
									{activeBgPreset.fallbackGradient &&
										activeBgPreset.fallbackGradient !== "none" && (
											<div
												style={{ background: activeBgPreset.fallbackGradient }}
												className="absolute inset-0 z-0 pointer-events-none"
											/>
										)}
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
									{coverDesign?.overlayImages
										?.filter((i) => i.targetSide === "front")
										.map((item) => {
											const blurRatio = Math.min(48, Math.round((item.edgeBlur / 40) * 48));
											const maskCss =
												item.edgeBlur > 0
													? `radial-gradient(ellipse at center, black ${100 - blurRatio}%, transparent 100%)`
													: undefined;
											return (
												<img
													key={item.id}
													src={item.src}
													alt="Front artwork"
													style={{
														position: "absolute",
														left: `${item.xPercent}%`,
														top: `${item.yPercent}%`,
														width: `${item.widthPx}px`,
														transform: "translate(-50%, -50%)",
														opacity: item.opacity,
														WebkitMaskImage: maskCss,
														maskImage: maskCss,
														zIndex: 15,
													}}
													className="object-contain pointer-events-none"
												/>
											);
										})}
									<div
										className={`relative z-20 flex-1 flex flex-col text-center ${
											zones.frontTitleAlign === "top"
												? "justify-start pt-8"
												: zones.frontTitleAlign === "center"
													? "justify-center"
													: "justify-end pb-14"
										}`}
									>
										<div
											style={{
												color: zones.frontTitleColor,
												fontFamily:
													BOOK_GOOGLE_FONTS.find((f) => f.name === zones.frontTitleFont)
														?.cssFamily ||
													`'${zones.frontTitleFont || "Playfair Display"}', Georgia, serif`,
												fontSize: `${zones.frontTitleSizePx}px`,
												whiteSpace: "pre-line",
												textShadow,
											}}
											className="w-full break-words font-extrabold uppercase tracking-wide leading-tight"
										>
											{displayTitle}
										</div>
										{displaySubtitle && (
											<div
												style={{
													color: zones.frontSubtitleColor,
													fontSize: `${zones.frontSubtitleSizePx}px`,
													textShadow,
												}}
												className="w-full break-words whitespace-pre-line font-medium mt-2 leading-snug"
											>
												{displaySubtitle}
											</div>
										)}
									</div>
									<div
										className={`relative w-full z-20 text-center ${
											zones.frontAuthorAlign === "top" ? "order-first pb-2" : "pt-2"
										}`}
									>
										<div
											style={{ color: zones.frontAuthorColor, textShadow }}
											className="text-xs font-bold uppercase tracking-[0.22em]"
										>
											{displayAuthor}
										</div>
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
							<h2 className="whitespace-pre-line text-2xl font-bold text-slate-900">
								{displayTitle}
							</h2>
							{displaySubtitle && (
								<p className="whitespace-pre-line text-sm font-medium text-slate-500">
									{displaySubtitle}
								</p>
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
									• {paginatedBookPages.length || estimatedPages} pages • {trimSize} •{" "}
									{paperStock}
								</span>
							</div>
						</div>
					</div>
				</div>

				{/* 2. Paginated Interior Pages (Exact Trim Dimensions) */}
				<div className="w-full max-w-245 flex flex-col items-center gap-4">
					<div className="w-full flex items-center justify-between px-1 text-xs text-slate-500">
						<span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
							<Layers className="w-3.5 h-3.5 text-[#0a3d62]" />
							Formatted Interior Proof — {paginatedBookPages.length} Exact {trimSize} Pages
						</span>
						<span>Line Spacing: {lineSpacing}×</span>
					</div>

					<div className="flex flex-col items-center gap-8 pb-16">
						{paginatedBookPages.map((page) => {
							const headerLeftText = pageLayout?.headerLeft?.trim() || page.chapterTitle;
							const showPageNum =
								pageLayout?.showPageNumbers !== false &&
								!(page.pageNumber === 1 && pageLayout?.hideNumberOnFirstPage);
							const formattedNum = formatPageNumber(
								page.pageNumber,
								paginatedBookPages.length,
								pageLayout?.pageNumberStyle || "numeric",
								pageLayout?.pageNumberFormat || "number-only"
							);

							return (
								<article
									key={`${page.chapterId}-p-${page.pageNumber}`}
									data-proof-page="true"
									aria-label={`Proof Page ${page.pageNumber}`}
									style={{
										width: `${pageGeo.widthPx}px`,
										height: `${pageGeo.heightPx}px`,
										padding: `${pageGeo.marginY}px ${pageGeo.marginX}px`,
										lineHeight: lineSpacing,
									}}
									className={`${paperBgClass} max-w-full shrink-0 border border-slate-300/90 shadow-xl flex flex-col justify-between overflow-hidden transition-colors`}
								>
									<div className="flex flex-col flex-1 min-h-0 overflow-hidden">
										{/* Running Header */}
										<div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-200/70 pb-2 mb-6 shrink-0">
											<span
												className="truncate max-w-[48%]"
												style={{
													fontFamily: pageLayout?.headerFontFamily,
													fontSize: pageLayout?.headerFontSize,
												}}
											>
												{headerLeftText}
											</span>
											{pageLayout?.pageNumberPosition === "header-right" && showPageNum ? (
												<span
													className="tabular-nums font-medium text-slate-500"
													style={{
														fontFamily: pageLayout?.pageNumberFontFamily,
														fontSize: pageLayout?.pageNumberFontSize,
													}}
												>
													{formattedNum}
												</span>
											) : (
												<span
													className="truncate max-w-[48%]"
													style={{
														fontFamily: pageLayout?.headerFontFamily,
														fontSize: pageLayout?.headerFontSize,
													}}
												>
													{headerRightText}
												</span>
											)}
										</div>

										{/* Chapter Heading only on first page of chapter */}
										{page.isChapterFirstPage && (
											<h2 className={`${headingClassMap[headingStyle]} shrink-0`}>
												{page.chapterTitle}
											</h2>
										)}

										{/* Paginated Slice HTML */}
										<div
											style={{
												fontSize: `${BASE_FONT_SIZE}px`,
												lineHeight: `${Math.round(BASE_FONT_SIZE * lineSpacing)}px`,
												fontFamily: "'Lora', Georgia, serif",
											}}
											className={`flex-1 overflow-hidden text-slate-800 whitespace-pre-wrap break-words text-justify [&_p]:mb-2.5 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mt-4 [&_h1]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-400 [&_blockquote]:pl-4 [&_blockquote]:italic [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2 [&_th]:bg-slate-100 [&_img]:max-w-full [&_img]:mx-auto [&_img]:my-3 ${
												page.isChapterFirstPage && dropCapsEnabled
													? "[&>p:first-of-type::first-letter]:float-left [&>p:first-of-type::first-letter]:text-5xl [&>p:first-of-type::first-letter]:font-bold [&>p:first-of-type::first-letter]:leading-[0.82] [&>p:first-of-type::first-letter]:pr-2.5 [&>p:first-of-type::first-letter]:pt-1 [&>p:first-of-type::first-letter]:text-[#0a3d62]"
													: ""
											}`}
											dangerouslySetInnerHTML={{ __html: page.html }}
										/>
									</div>

									{/* Running Footer & Page Number */}
									<div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-200/70 pt-2.5 mt-4 shrink-0">
										{pageLayout?.pageNumberPosition === "footer-left" && showPageNum && (
											<span
												style={{
													fontFamily: pageLayout?.pageNumberFontFamily,
													fontSize: pageLayout?.pageNumberFontSize,
												}}
												className="font-serif font-semibold text-slate-600 tabular-nums"
											>
												{formattedNum}
											</span>
										)}
										<span
											style={{
												fontFamily: pageLayout?.footerFontFamily,
												fontSize: pageLayout?.footerFontSize,
											}}
											className={
												pageLayout?.pageNumberPosition === "footer-center" ||
												!pageLayout?.pageNumberPosition
													? "text-left max-w-[35%] truncate"
													: "text-left truncate"
											}
										>
											{pageLayout?.footerText || ""}
										</span>
										{(pageLayout?.pageNumberPosition === "footer-center" ||
												!pageLayout?.pageNumberPosition) &&
											showPageNum && (
												<span
													style={{
														fontFamily: pageLayout?.pageNumberFontFamily,
														fontSize: pageLayout?.pageNumberFontSize,
													}}
													className="font-serif font-semibold text-slate-600 mx-auto tabular-nums"
												>
													{formattedNum}
												</span>
											)}
										{pageLayout?.pageNumberPosition === "footer-right" && showPageNum && (
											<span
												style={{
													fontFamily: pageLayout?.pageNumberFontFamily,
													fontSize: pageLayout?.pageNumberFontSize,
												}}
												className="font-serif font-semibold text-slate-600 tabular-nums"
											>
												{formattedNum}
											</span>
										)}
									</div>

								</article>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
}
