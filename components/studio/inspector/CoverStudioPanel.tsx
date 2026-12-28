"use client";

import React, { useRef, useState } from "react";
import { Check, ChevronDown, Eraser, Image as ImageIcon, Layers, Palette, RotateCcw, Trash2 } from "lucide-react";
import {
	COVER_BACKGROUND_PRESETS,
	CoverBackgroundKey,
	CoverThemeKey,
	SPINE_DESIGN_PRESETS,
	SpineDesignKey,
	CoverDesignState,
	CoverOverlayImage,
} from "../types";
import { BOOK_COVER_TEMPLATES, CoverTemplateKey, CoverTextZoneConfig } from "@/utils/coverTemplates";
import { fetchAllGoogleFonts, loadGoogleFont, BookFontOption } from "@/utils/googleFonts";
import { removeImageBackground } from "@/utils/CoverImageTools";
import {storeMediaAsset} from "@/utils/mediaStore";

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
	bookTitle: string;
	coverDesign?: CoverDesignState;
	onUpdateCoverDesign?: (updates: Partial<CoverDesignState>) => void;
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
	                                         bookTitle,
	                                         coverDesign,
	                                         onUpdateCoverDesign,
                                         }: CoverStudioPanelProps) {
	const [fontOptions, setFontOptions] = useState<BookFontOption[]>([]);
	const [fontSearch, setFontSearch] = useState("");
	const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
	const fontDropdownRef = useRef<HTMLDivElement>(null);
	const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
	const [isIsbnEditorOpen, setIsIsbnEditorOpen] = useState(false);
	const [isbnSearch, setIsbnSearch] = useState("");
	const [isbnDraft, setIsbnDraft] = useState(coverDesign?.isbnCode || "978-1-958412-04-6");
	const [backgroundSide, setBackgroundSide] = useState<"front" | "back">("front");
	const frontBackgroundInputRef = useRef<HTMLInputElement>(null);
	const authorPhotoInputRef = useRef<HTMLInputElement>(null);
	const backBackgroundInputRef = useRef<HTMLInputElement>(null);
	const [isRemovingBackground, setIsRemovingBackground] = useState(false);
	const overlayInputRef = useRef<HTMLInputElement>(null);
	const replaceOverlayInputRef = useRef<HTMLInputElement>(null);
	const overlayImages = coverDesign?.overlayImages || [];
	const zonesOverrides = coverDesign?.zonesOverrides || {};
	const selectedOverlay = overlayImages.find((item) => item.id === selectedOverlayId) || null;
	const editableTitle = coverDesign?.titleOverride ?? bookTitle;
	const editableSubtitle = coverDesign?.subtitleOverride ?? subtitle;
	const editableAuthor = coverDesign?.authorOverride ?? authorName;

	const updateZones = (updates: Partial<CoverTextZoneConfig>) => {
		onUpdateCoverDesign?.({ zonesOverrides: { ...zonesOverrides, ...updates } });
	};

	const updateOverlay = (id: string, updates: Partial<CoverOverlayImage>) => {
		onUpdateCoverDesign?.({
			overlayImages: overlayImages.map((item) => item.id === id ? { ...item, ...updates } : item),
		});
	};

	const uploadCoverAsset = async (file: File) => {
		const { objectUrl } = await storeMediaAsset(file, "cover-assets");
		const newItem: CoverOverlayImage = {
			id: `cov-img-${Date.now()}`,
			src: objectUrl,
			originalSrc: objectUrl,
			xPercent: 50,
			yPercent: 48,
			widthPx: 150,
			opacity: 1,
			edgeBlur: 0,
			bgTolerance: 42,
			targetSide: "front",
		};
		onUpdateCoverDesign?.({ overlayImages: [...overlayImages, newItem] });
		setSelectedOverlayId(newItem.id);
	};


	const replaceSelectedOverlayImage = async (file: File) => {
		if(!selectedOverlay) return;
		const { objectUrl } = await storeMediaAsset(file, "cover-assets");
		updateOverlay(selectedOverlay.id, {
			src: objectUrl,
			originalSrc: objectUrl,
		});
	};

	const removeSelectedOverlayBackground = async (tolerance = selectedOverlay?.bgTolerance) => {
		if (!selectedOverlay) return;
		setIsRemovingBackground(true);
		try {
			const cleanUrl = await removeImageBackground(
				selectedOverlay.originalSrc || selectedOverlay.src,
				tolerance
			);
			updateOverlay(selectedOverlay.id, {
				src: cleanUrl,
				bgTolerance: tolerance,
			});
		} finally {
			setIsRemovingBackground(false);
		}
	};

	React.useEffect(() => {
		fetchAllGoogleFonts().then((fonts) => setFontOptions(fonts));
	}, []);

	React.useEffect(() => {
		const handleOutsideClick = (event: MouseEvent) => {
			if (fontDropdownRef.current && !fontDropdownRef.current.contains(event.target as Node)) {
				setIsFontMenuOpen(false);
			}
		};
		document.addEventListener("mousedown", handleOutsideClick);
		return () => document.removeEventListener("mousedown", handleOutsideClick);
	}, []);

	const resetSelectedOverlayBackground = () => {
		if (!selectedOverlay) return;
		updateOverlay(selectedOverlay.id, {
			src: selectedOverlay.originalSrc || selectedOverlay.src,
		});
	};
	return (
		<div className="p-4 flex flex-col gap-3 overflow-y-auto">
			<details open className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Cover Text</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-2">
					<textarea rows={2} value={editableTitle} onChange={(e) => onUpdateCoverDesign?.({ titleOverride: e.target.value })} placeholder="Book title" className="resize-y rounded-md border border-slate-200 px-2.5 py-2 text-xs font-semibold whitespace-pre-wrap text-slate-900 focus:border-[#0a3d62] focus:outline-none" />
					<textarea rows={2} value={editableSubtitle} onChange={(e) => onUpdateCoverDesign?.({ subtitleOverride: e.target.value })} placeholder="Subtitle" className="resize-y rounded-md border border-slate-200 px-2.5 py-2 text-xs whitespace-pre-wrap text-slate-700 focus:border-[#0a3d62] focus:outline-none" />
					<input value={editableAuthor} onChange={(e) => onUpdateCoverDesign?.({ authorOverride: e.target.value })} placeholder="Author name" className="rounded-md border border-slate-200 px-2.5 py-2 text-xs text-slate-700 focus:border-[#0a3d62] focus:outline-none" />
				</div>
			</details>

			<details className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Typography &amp; Position</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-3">
					<div ref={fontDropdownRef} className="relative flex flex-col gap-1.5">
						<span className="text-[11px] font-semibold text-slate-600">Title Google Font</span>
						<button
							type="button"
							onClick={() => setIsFontMenuOpen((open) => !open)}
							style={{ fontFamily: `'${zonesOverrides.frontTitleFont || "Cinzel"}', serif` }}
							className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-50 focus:border-[#0a3d62] focus:outline-none"
						>
							<span className="truncate">{zonesOverrides.frontTitleFont || "Cinzel"}</span>
							<span className="text-[10px] font-sans text-slate-400">▼</span>
						</button>
						{isFontMenuOpen && (
							<div className="absolute left-0 top-full z-40 mt-1 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
								<div className="border-b border-slate-100 bg-slate-50 p-1.5">
									<input
										type="text"
										autoFocus
										value={fontSearch}
										onChange={(e) => setFontSearch(e.target.value)}
										placeholder="Search Google Fonts..."
										className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:border-[#0a3d62] focus:outline-none"
									/>
								</div>
								<div className="max-h-64 overflow-y-auto py-1">
									{(["Book Serif", "Modern Sans", "Classic Display", "Monospace"] as const).map((category) => {
										const group = fontOptions.filter((font) => font.category === category && font.name.toLowerCase().includes(fontSearch.trim().toLowerCase())).slice(0, 50);
										if (group.length === 0) return null;
										return (
											<div key={category} className="mb-1">
												<div className="bg-slate-50/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{category}</div>
												{group.map((font) => {
													const isSelected = font.name === (zonesOverrides.frontTitleFont || "Cinzel");
													return (
														<button
															key={font.name}
															type="button"
															onMouseEnter={() => loadGoogleFont(font.name)}
															onMouseDown={(event) => {
																event.preventDefault();
																loadGoogleFont(font.name);
																updateZones({ frontTitleFont: font.name });
																setIsFontMenuOpen(false);
																setFontSearch("");
															}}
															style={{ fontFamily: font.cssFamily }}
															className={`flex w-full items-center justify-between px-3 py-1.5 text-sm hover:bg-[#f4fafe] ${isSelected ? "bg-[#f4fafe] font-semibold text-[#0a3d62]" : "text-slate-700"}`}
														>
															<span className="truncate">{font.name}</span>
															<span className="ml-2 shrink-0 font-sans text-[9px] text-slate-400">{font.category}</span>
														</button>
													);
												})}
											</div>
										);
									})}
								</div>
							</div>
						)}
					</div>
					<div className="grid grid-cols-2 gap-2">
						<label className="flex flex-col gap-1">
							<span className="flex justify-between text-[11px] font-semibold text-slate-600"><span>Title size</span><span>{zonesOverrides.frontTitleSizePx || 30}px</span></span>
							<input type="range" min={18} max={54} value={zonesOverrides.frontTitleSizePx || 30} onChange={(e) => updateZones({ frontTitleSizePx: Number(e.target.value) })} className="accent-[#0a3d62]" />
						</label>
						<label className="flex flex-col gap-1">
							<span className="flex justify-between text-[11px] font-semibold text-slate-600"><span>Subtitle size</span><span>{zonesOverrides.frontSubtitleSizePx || 14}px</span></span>
							<input type="range" min={8} max={32} value={zonesOverrides.frontSubtitleSizePx || 14} onChange={(e) => updateZones({ frontSubtitleSizePx: Number(e.target.value) })} className="accent-[#0a3d62]" />
						</label>
					</div>
					<div className="grid grid-cols-3 gap-1.5">
						{([['frontTitleColor','Title'],['frontSubtitleColor','Subtitle'],['frontAuthorColor','Author']] as const).map(([key,label]) => (
							<label key={key} className="flex items-center justify-between rounded-md border border-slate-200 px-2 py-1.5"><span className="text-[10px]">{label}</span><input type="color" value={(zonesOverrides[key] as string) || '#ffffff'} onChange={(e) => updateZones({ [key]: e.target.value } as Partial<CoverTextZoneConfig>)} className="h-5 w-5 border-0" /></label>
						))}
					</div>
					<div className="flex flex-col gap-1.5">
						<span className="text-[11px] font-semibold text-slate-600">Text shadow</span>
						<select value={zonesOverrides.frontTextShadowPreset || "none"} onChange={(e) => updateZones({ frontTextShadowPreset: e.target.value as "none" | "soft" | "hard" | "outline" | "glow" })} className="rounded-md border border-slate-200 px-2 py-1.5 text-xs">
							<option value="none">None</option>
							<option value="soft">Soft shadow</option>
							<option value="hard">Hard shadow</option>
							<option value="outline">Outline</option>
							<option value="glow">Glow</option>
						</select>
						{zonesOverrides.frontTextShadowPreset && zonesOverrides.frontTextShadowPreset !== "none" && (
							<div className="grid grid-cols-2 gap-2 pt-1">
								<label className="flex items-center justify-between rounded-md border border-slate-200 px-2 py-1.5 text-[10px]">Color<input type="color" value={zonesOverrides.frontTextShadowColor || "#000000"} onChange={(e) => updateZones({ frontTextShadowColor: e.target.value })} className="h-5 w-5 border-0" /></label>
								<label className="flex flex-col gap-1 text-[10px]"><span className="flex justify-between"><span>Blur</span><span>{zonesOverrides.frontTextShadowBlur ?? 6}px</span></span><input type="range" min={0} max={24} value={zonesOverrides.frontTextShadowBlur ?? 6} onChange={(e) => updateZones({ frontTextShadowBlur: Number(e.target.value) })} className="accent-[#0a3d62]" /></label>
								<label className="flex flex-col gap-1 text-[10px]"><span className="flex justify-between"><span>X offset</span><span>{zonesOverrides.frontTextShadowOffsetX ?? 0}px</span></span><input type="range" min={-12} max={12} value={zonesOverrides.frontTextShadowOffsetX ?? 0} onChange={(e) => updateZones({ frontTextShadowOffsetX: Number(e.target.value) })} className="accent-[#0a3d62]" /></label>
								<label className="flex flex-col gap-1 text-[10px]"><span className="flex justify-between"><span>Y offset</span><span>{zonesOverrides.frontTextShadowOffsetY ?? 3}px</span></span><input type="range" min={-12} max={12} value={zonesOverrides.frontTextShadowOffsetY ?? 3} onChange={(e) => updateZones({ frontTextShadowOffsetY: Number(e.target.value) })} className="accent-[#0a3d62]" /></label>
							</div>
						)}
					</div>
					<div className="grid grid-cols-2 gap-1">
						{(["top", "bottom"] as const).map((position) => (
							<button
								key={`author-${position}`} type="button"
								onClick={() => updateZones({ frontAuthorAlign: position })}
								className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold capitalize 
								${zonesOverrides.frontAuthorAlign === position ? 'border-[#0a3d62] bg-[#0a3d62] text-white' : 'border-slate-200 text-slate-600'}`}>Author {position}</button>
						))}
					</div>
					<div className="grid grid-cols-3 gap-1">
						{(['top','center','bottom'] as const).map((position) => (
							<button key={position} type="button" onClick={() => updateZones({ frontTitleAlign: position })} className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold capitalize ${zonesOverrides.frontTitleAlign === position ? 'border-[#0a3d62] bg-[#0a3d62] text-white' : 'border-slate-200 text-slate-600'}`}>{position}</button>
						))}
					</div>
				</div>
			</details>

			<details className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Background Treatment</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-3">
					<div className="grid grid-cols-2 gap-1.5">
						{(["front", "back"] as const).map((side) => (
							<button key={side} type="button" onClick={() => setBackgroundSide(side)} className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold capitalize ${backgroundSide === side ? "border-[#0a3d62] bg-[#0a3d62] text-white" : "border-slate-200 text-slate-600"}`}>{side} cover</button>
						))}
					</div>
					{(["Opacity", "Scale", "X Position", "Y Position", "Blur", "Brightness", "Contrast", "Grayscale"] as const).map((label) => {
						const keyMap = {
							Opacity: backgroundSide === "front" ? "frontBackgroundOpacity" : "backBackgroundOpacity",
							Scale: backgroundSide === "front" ? "frontBackgroundScale" : "backBackgroundScale",
							"X Position": backgroundSide === "front" ? "frontBackgroundPositionX" : "backBackgroundPositionX",
							"Y Position": backgroundSide === "front" ? "frontBackgroundPositionY" : "backBackgroundPositionY",
							Blur: backgroundSide === "front" ? "frontBackgroundBlur" : "backBackgroundBlur",
							Brightness: backgroundSide === "front" ? "frontBackgroundBrightness" : "backBackgroundBrightness",
							Contrast: backgroundSide === "front" ? "frontBackgroundContrast" : "backBackgroundContrast",
							Grayscale: backgroundSide === "front" ? "frontBackgroundGrayscale" : "backBackgroundGrayscale",
						} as const;
						const key = keyMap[label];
						const defaults = { Opacity: 100, Scale: 100, "X Position": 50, "Y Position": 50, Blur: 0, Brightness: 100, Contrast: 100, Grayscale: 0 };
						const minMax = label === "Opacity" || label === "Scale" || label === "Brightness" || label === "Contrast" || label === "Grayscale"
							? { min: label === "Opacity" || label === "Scale" || label === "Brightness" || label === "Contrast" ? 0 : 0, max: label === "Opacity" ? 100 : label === "Scale" ? 200 : label === "Brightness" || label === "Contrast" ? 200 : 100 }
							: label === "Blur" ? { min: 0, max: 20 } : { min: 0, max: 100 };
						const value = (zonesOverrides[key as keyof typeof zonesOverrides] as number | undefined) ?? defaults[label];
						return (
							<label key={key} className="flex flex-col gap-1 text-[10px]">
								<span className="flex justify-between"><span>{label}</span><span>{value}{label === "Blur" ? "px" : "%"}</span></span>
								<input type="range" min={minMax.min} max={minMax.max} value={value} onChange={(e) => updateZones({ [key]: Number(e.target.value) } as Partial<CoverTextZoneConfig>)} className="accent-[#0a3d62]" />
							</label>
						);
					})}
					<button type="button" onClick={() => updateZones(backgroundSide === "front" ? { frontBackgroundOpacity: 100, frontBackgroundScale: 100, frontBackgroundPositionX: 50, frontBackgroundPositionY: 50, frontBackgroundBlur: 0, frontBackgroundBrightness: 100, frontBackgroundContrast: 100, frontBackgroundGrayscale: 0 } : { backBackgroundOpacity: 100, backBackgroundScale: 100, backBackgroundPositionX: 50, backBackgroundPositionY: 50, backBackgroundBlur: 0, backBackgroundBrightness: 100, backBackgroundContrast: 100, backBackgroundGrayscale: 0 })} className="rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-600">Reset {backgroundSide} background</button>
				</div>
			</details>

			<details className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Back Cover</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-3">
					<label className="flex flex-col gap-1 text-[11px]">
						<span className="flex justify-between font-semibold text-slate-600"><span>Back hook</span></span>
						<input value={coverDesign?.hookHeadline || ""} onChange={(e) => onUpdateCoverDesign?.({ hookHeadline: e.target.value })} placeholder="A gripping story..." className="rounded-md border border-slate-200 px-2 py-1.5 text-xs" />
					</label>
					<div className="relative flex flex-col gap-1.5">
						<span className="text-[11px] font-semibold text-slate-600">ISBN-13 Barcode Editor</span>
						<button
							type="button"
							onClick={() => {
								setIsbnDraft(coverDesign?.isbnCode || "978-1-958412-04-6");
								setIsbnSearch("");
								setIsIsbnEditorOpen((open) => !open);
							}}
							className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left font-mono text-xs text-slate-800 hover:bg-slate-50 focus:border-[#0a3d62] focus:outline-none"
						>
							<span className="truncate">{coverDesign?.isbnCode || "978-1-958412-04-6"}</span>
							<span className="text-[10px] font-sans text-slate-400">▼</span>
						</button>
						{isIsbnEditorOpen && (
							<div className="absolute left-0 top-full z-40 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
								<div className="border-b border-slate-100 bg-slate-50 p-1.5">
									<input
										autoFocus
										type="text"
										value={isbnSearch}
										onChange={(e) => setIsbnSearch(e.target.value)}
										placeholder="Search or enter ISBN-13..."
										className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs focus:border-[#0a3d62] focus:outline-none"
									/>
								</div>
								<div className="max-h-44 overflow-y-auto p-1">
									{["978-1-958412-04-6", "978-0-316-01840-9", "978-1-4028-9462-6", "978-3-16-148410-0"]
										.filter((isbn) => isbn.toLowerCase().includes(isbnSearch.trim().toLowerCase()) || isbnSearch.trim() === "")
										.map((isbn) => (
											<button
												key={isbn}
												type="button"
												onMouseEnter={() => setIsbnDraft(isbn)}
												onClick={() => {
													onUpdateCoverDesign?.({ isbnCode: isbn });
													setIsbnDraft(isbn);
													setIsIsbnEditorOpen(false);
												}}
												className="flex w-full items-center justify-between rounded px-2 py-1.5 font-mono text-xs text-slate-700 hover:bg-[#f4fafe]"
											>
												<span>{isbn}</span>
												<span className="text-[9px] text-slate-400">Apply</span>
											</button>
										))}
								</div>
								<div className="border-t border-slate-100 p-1.5">
									<input
										type="text"
										value={isbnDraft}
										onChange={(e) => setIsbnDraft(e.target.value)}
										placeholder="978-..."
										className="mb-1.5 w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs focus:border-[#0a3d62] focus:outline-none"
									/>
									<button
										type="button"
										onClick={() => {
											const cleanDraft = isbnDraft.trim();
											if (cleanDraft) {
												onUpdateCoverDesign?.({ isbnCode: cleanDraft });
												setIsIsbnEditorOpen(false);
											}
										}}
										className="w-full rounded-md bg-[#0a3d62] px-2 py-1.5 text-xs font-semibold text-white"
									>
										Apply ISBN
									</button>
								</div>
							</div>
						)}
						<div className="rounded-md border border-slate-200 bg-white p-2 flex flex-col items-center">
							<span className="text-[8px] font-bold text-slate-800">ISBN {coverDesign?.isbnCode || "978-1-958412-04-6"}</span>
							<div className="mt-1 flex h-5 items-stretch gap-px" aria-label="ISBN barcode preview">
								{[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 2, 3].map((width, index) => (
									<span key={index} style={{ width }} className="inline-block bg-slate-950" />
								))}
							</div>
							<span className="mt-1 text-[7px] font-mono tracking-widest text-slate-700">
								{(coverDesign?.isbnCode || "978-1-958412-04-6").replace(/[^0-9]/g, "").slice(0, 13)}
							</span>
						</div>
					</div>
					<label className="flex flex-col gap-1 text-[10px]">
						<span className="flex justify-between font-semibold text-slate-600"><span>Blurb top offset</span><span>{zonesOverrides.backBlurbTopPaddingPx ?? 24}px</span></span>
						<input type="range" min={0} max={220} step={4} value={zonesOverrides.backBlurbTopPaddingPx ?? 24} onChange={(e) => updateZones({ backBlurbTopPaddingPx: Number(e.target.value) })} className="accent-[#0a3d62]" />
					</label>
					<div className="grid grid-cols-2 gap-1.5">
						<button type="button" onClick={() => updateZones({ backTextColor: "#f8fafc" })} className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold ${zonesOverrides.backTextColor === "#0f172a" ? "border-slate-200 text-slate-600" : "border-[#0a3d62] bg-[#0a3d62] text-white"}`}>Light text</button>
						<button type="button" onClick={() => updateZones({ backTextColor: "#0f172a" })} className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold ${zonesOverrides.backTextColor === "#0f172a" ? "border-[#0a3d62] bg-[#0a3d62] text-white" : "border-slate-200 text-slate-600"}`}>Dark text</button>
					</div>
					<label className="flex items-center gap-2 text-[11px] text-slate-700">
						<input type="checkbox" checked={Boolean(zonesOverrides.backTextBackdrop)} onChange={(e) => updateZones({ backTextBackdrop: e.target.checked })} className="rounded border-slate-300 text-[#0a3d62]" />
						Frosted back card
					</label>
					<div className="flex flex-col gap-1.5">
						<span className="text-[11px] font-semibold text-slate-600">Author portrait</span>
						<input
							ref={authorPhotoInputRef}
							type="file" accept="image/*"
							className="hidden"
							onChange={ async (e) => { const file = e.target.files?.[0];
								if (!file) return;
								const {objectUrl} = await storeMediaAsset(file, "author-portrait")
								onUpdateCoverDesign?.({ authorPhotoUrl: objectUrl});
								e.target.value = "";
								}} />
						<button type="button" onClick={() => authorPhotoInputRef.current?.click()} className="rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700">{coverDesign?.authorPhotoUrl ? "Change Photo" : "Upload Photo"}</button>
					</div>
				</div>
			</details>

			<details className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Designer Templates</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-2 max-h-72 overflow-y-auto">
					{BOOK_COVER_TEMPLATES.map((template) => (
						<button
							key={template.key}
							type="button"
							onClick={() =>
								onUpdateCoverDesign?.({
									selectedTemplateKey: template.key as CoverTemplateKey,
									customFrontBgUrl: null,
									customBackBgUrl: null,
									zonesOverrides: {
										...zonesOverrides,
										...template.zones,
										hideTemplateArt: false,
										frontTextShadowPreset: zonesOverrides.frontTextShadowPreset,
										frontTextShadowColor: zonesOverrides.frontTextShadowColor,
										frontTextShadowBlur: zonesOverrides.frontTextShadowBlur,
										frontTextShadowOffsetX: zonesOverrides.frontTextShadowOffsetX,
										frontTextShadowOffsetY: zonesOverrides.frontTextShadowOffsetY,
									},
								})
							}
							className={`mb-1.5 flex w-full items-center gap-2 rounded-md border p-2 text-left ${
								coverDesign?.selectedTemplateKey === template.key
									? "border-[#0a3d62] bg-[#f4fafe]"
									: "border-slate-200 hover:bg-slate-50"
							}`}
						>


							<div className="h-12 w-8 shrink-0 border border-slate-300 bg-cover bg-center" style={{ backgroundImage: `url(${template.frontBgImageUrl})` }} />
							<div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold text-slate-800">{template.name}</p><p className="text-[9px] text-slate-500">{template.genreCategory}</p></div>
						</button>
					))}
				</div>
			</details>

			<details open className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Cover Artwork</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-2">
					<input ref={overlayInputRef}
						   type="file"
						   accept="image/*"
						   className="hidden"
						   onChange={(e) => {
							   const file = e.target.files?.[0];
							   if (file)void uploadCoverAsset(file);
							   e.target.value = "";
								   }}
					/>
					<input ref={replaceOverlayInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) replaceSelectedOverlayImage(file); e.target.value = ''; }} />
					<button type="button" onClick={() => overlayInputRef.current?.click()} className="rounded-md bg-[#0a3d62] px-3 py-2 text-xs font-semibold text-white">Add Image / Emblem</button>
					{overlayImages.length > 0 && <div className="flex gap-2 overflow-x-auto">{overlayImages.map((item) => <button key={item.id} type="button" onClick={() => setSelectedOverlayId(item.id)} className={`h-12 w-12 shrink-0 overflow-hidden rounded border-2 bg-white ${selectedOverlayId === item.id ? 'border-amber-400' : 'border-slate-200'}`}><img src={item.src} alt="Cover artwork" className="h-full w-full object-contain" /></button>)}</div>}
					{selectedOverlay && <div className="flex flex-col gap-2">
						<div className="flex flex-wrap items-center gap-1.5">
							<button type="button" onClick={() => replaceOverlayInputRef.current?.click()} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700"><ImageIcon className="h-3.5 w-3.5" />Replace</button>
							<button type="button" disabled={isRemovingBackground} onClick={() => void removeSelectedOverlayBackground()} className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-900 disabled:opacity-50"><Eraser className="h-3.5 w-3.5" />{isRemovingBackground ? 'Removing...' : 'Remove BG'}</button>
							{selectedOverlay.src !== selectedOverlay.originalSrc && <button type="button" onClick={resetSelectedOverlayBackground} title="Restore original image" className="rounded-md border border-slate-200 p-1.5 text-slate-600"><RotateCcw className="h-3.5 w-3.5" /></button>}
						</div>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>BG tolerance</span><span>{selectedOverlay.bgTolerance}</span></span><input type="range" min={5} max={120} value={selectedOverlay.bgTolerance} onChange={(e) => updateOverlay(selectedOverlay.id, { bgTolerance: Number(e.target.value) })} onPointerUp={(e) => { void removeSelectedOverlayBackground(Number((e.target as HTMLInputElement).value)); }} /></label>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>Size</span><span>{selectedOverlay.widthPx}px</span></span><input type="range" min={40} max={340} value={selectedOverlay.widthPx} onChange={(e) => updateOverlay(selectedOverlay.id, { widthPx: Number(e.target.value) })} /></label>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>Horizontal</span><span>{Math.round(selectedOverlay.xPercent)}%</span></span><input type="range" min={5} max={95} value={selectedOverlay.xPercent} onChange={(e) => updateOverlay(selectedOverlay.id, { xPercent: Number(e.target.value) })} /></label>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>Vertical</span><span>{Math.round(selectedOverlay.yPercent)}%</span></span><input type="range" min={5} max={95} value={selectedOverlay.yPercent} onChange={(e) => updateOverlay(selectedOverlay.id, { yPercent: Number(e.target.value) })} /></label>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>Opacity</span><span>{Math.round(selectedOverlay.opacity * 100)}%</span></span><input type="range" min={10} max={100} value={Math.round(selectedOverlay.opacity * 100)} onChange={(e) => updateOverlay(selectedOverlay.id, { opacity: Number(e.target.value) / 100 })} /></label>
						<label className="flex flex-col gap-1 text-[11px]"><span className="flex justify-between"><span>Edge feather</span><span>{selectedOverlay.edgeBlur}px</span></span><input type="range" min={0} max={40} value={selectedOverlay.edgeBlur} onChange={(e) => updateOverlay(selectedOverlay.id, { edgeBlur: Number(e.target.value) })} /></label>
						<div className="grid grid-cols-2 gap-1.5">{(["front", "back"] as const).map((side) => <button key={side} type="button" onClick={() => updateOverlay(selectedOverlay.id, { targetSide: side })} className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold capitalize ${selectedOverlay.targetSide === side ? 'border-[#0a3d62] bg-[#0a3d62] text-white' : 'border-slate-200 text-slate-600'}`}>{side} cover</button>)}</div>
						<button type="button" onClick={() => { onUpdateCoverDesign?.({ overlayImages: overlayImages.filter((item) => item.id !== selectedOverlay.id) }); setSelectedOverlayId(null); }} className="inline-flex items-center justify-center gap-1 rounded-md border border-rose-200 px-2 py-1.5 text-[11px] font-semibold text-rose-600"><Trash2 className="h-3.5 w-3.5" />Delete artwork</button>
					</div>}
				</div>
			</details>

			<details className="rounded-lg border border-slate-200">
				<summary className="cursor-pointer list-none px-3 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
					<span>Custom Front / Back Plates</span>
					<ChevronDown className="w-3.5 h-3.5 text-slate-400" />
				</summary>
				<div className="border-t border-slate-200 p-3 flex flex-col gap-2">
					<input
						ref={frontBackgroundInputRef}
						type="file"
						accept="image/*"
						className="hidden"
						onChange={async (e) => {
							const file = e.target.files?.[0];
							if (!file) return;
							const {objectUrl} = await storeMediaAsset(file, "cover-plates")
							onUpdateCoverDesign?.({
								customFrontBgUrl: objectUrl,
								zonesOverrides: { ...zonesOverrides, hideTemplateArt: false}
							})
							e.target.value = "";
						}}
					/>
					<input
						ref={backBackgroundInputRef}
						type="file"
						accept="image/*"
						className="hidden"
						onChange={ async (e) => {
							const file = e.target.files?.[0];
							if (!file) return;
							const { objectUrl } = await storeMediaAsset(file, "cover-plates");
							onUpdateCoverDesign?.({
								customBackBgUrl: objectUrl,
								zonesOverrides: { ...zonesOverrides, hideTemplateArt: false},
							});
							e.target.value = "";
						}}
					/>
					<div className="grid grid-cols-2 gap-2">
						<button type="button" onClick={() => frontBackgroundInputRef.current?.click()} className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
							<ImageIcon className="h-3.5 w-3.5 text-[#0a3d62]" />
							{coverDesign?.customFrontBgUrl ? "Change Front Art" : "Front Plate"}
						</button>
						<button type="button" onClick={() => backBackgroundInputRef.current?.click()} className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
							<ImageIcon className="h-3.5 w-3.5 text-[#0a3d62]" />
							{coverDesign?.customBackBgUrl ? "Change Back Art" : "Back Plate"}
						</button>
					</div>
					{(coverDesign?.customFrontBgUrl || coverDesign?.customBackBgUrl) && (
						<button type="button" onClick={() => { onCoverBackgroundChange?.("none"); onUpdateCoverDesign?.({ customFrontBgUrl: null, customBackBgUrl: null, zonesOverrides: { ...zonesOverrides, hideTemplateArt: true } }); }} className="inline-flex items-center justify-center gap-1 self-end rounded-md border border-rose-200 px-2 py-1.5 text-[10px] font-semibold text-rose-600">
							<Trash2 className="h-3 w-3" />Remove Cover Art
						</button>
					)}
				</div>
			</details>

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
								onClick={() => {
									onCoverBackgroundChange?.(bg.key);
									onUpdateCoverDesign?.({
										customFrontBgUrl: null,
										customBackBgUrl: null,
										zonesOverrides: { ...zonesOverrides, hideTemplateArt: true },
									});
								}}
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
