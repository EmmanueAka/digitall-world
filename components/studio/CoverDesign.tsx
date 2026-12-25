"use client";

import React, { useEffect, useRef, useState } from "react";
import {
	AlignVerticalJustifyCenter,
	AlignVerticalJustifyEnd,
	AlignVerticalJustifyStart,
	Box,
	Camera,
	Check,
	ChevronDown,
	ChevronUp,
	Crown,
	Eraser,
	Eye,
	ImagePlus,
	Layers,
	Move,
	RotateCcw,
	Ruler,
	Sliders,
	Sparkles,
	Trash2,
} from "lucide-react";
import {
	COMPANY_IMPRINT,
	COVER_BACKGROUND_PRESETS, CoverBackgroundKey,
	CoverDesignState,
	CoverOverlayImage,
	CoverThemeKey,
	JACKET_COLOR_PRESETS,
	JacketColorPreset,
	TrimSize,
} from "./types";
import { removeImageBackground } from "@/utils/CoverImageTools";
import { BOOK_MOCKUP_PRESETS, BookMockupPresetKey } from "@/utils/bookMockupPresets";
import {
	BOOK_COVER_TEMPLATES,
	BookGenreCategory,
	CoverTemplateKey,
	CoverTextZoneConfig,
} from "@/utils/coverTemplates";
import {
	BOOK_GOOGLE_FONTS,
	BookFontOption,
	fetchAllGoogleFonts,
	loadGoogleFont,
} from "@/utils/googleFonts";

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
	spineDesign: string;
	coverBackground: string;
	coverDesign?: CoverDesignState;
	onUpdateCoverDesign?: (updates: Partial<CoverDesignState>) => void;
	onCoverBackgroundChange?: (background: CoverBackgroundKey) => void;
}

const GENRE_FILTERS: BookGenreCategory[] = [
	"All",
	"Novel & Literary",
	"Adventure & Travel",
	"Historical & Romance",
	"Children's Storybook",
	"Fantasy & Gothic",
	"Business & Non-Fiction",
];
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
										  spineDesign,
										  coverBackground,
										  coverDesign,
										  onUpdateCoverDesign,
					  onCoverBackgroundChange,
									  }: CoverDesignerProps) {
	const [selectedGenre, setSelectedGenre] = useState<BookGenreCategory>("All");
	const [viewMode, setViewMode] = useState<"back-focus" | "wraparound" | "3d-mockup">(
		"wraparound"
	);
	const [mockupSide, setMockupSide] = useState<"front" | "back">("front");
	const [showBleedGuides, setShowBleedGuides] = useState(false);
	const [selectedMockupKey, setSelectedMockupKey] =
		useState<BookMockupPresetKey>("studio-flatlay");

	const [isImageToolOpen, setIsImageToolOpen] = useState(true);
	const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
	const [isRemoving, setIsRemoving] = useState(false);
	const overlayInputRef = useRef<HTMLInputElement>(null);
	const replaceOverlayInputRef = useRef<HTMLInputElement>(null);
	const imageToolRef = useRef<HTMLDivElement>(null);

	const overlayImages = coverDesign?.overlayImages || [];
	const selectedOverlay =
		overlayImages.find((img) => img.id === selectedOverlayId) || null;

	const syncOverlays = (next: CoverOverlayImage[]) => {
		onUpdateCoverDesign?.({ overlayImages: next });
	};


	const activeMockup =
		BOOK_MOCKUP_PRESETS.find((m) => m.key === selectedMockupKey) ||
		BOOK_MOCKUP_PRESETS[0];

	const selectedTemplateKey =
		coverDesign?.selectedTemplateKey ||
		BOOK_COVER_TEMPLATES[0]?.key ||
		"corel-royal-navy";
	const activeTemplate =
		BOOK_COVER_TEMPLATES.find((t) => t.key === selectedTemplateKey) ||
		BOOK_COVER_TEMPLATES[0];

	const activePreset: JacketColorPreset =
		JACKET_COLOR_PRESETS.find((p) => p.key === coverTheme) || JACKET_COLOR_PRESETS[0];

	const zonesOverrides = coverDesign?.zonesOverrides || {};
	const titleOverride = coverDesign?.titleOverride ?? null;
	const subtitleOverride = coverDesign?.subtitleOverride ?? null;
	const authorOverride = coverDesign?.authorOverride ?? null;

	const editableTitle = titleOverride ?? bookTitle;
	const editableSubtitle = subtitleOverride ?? subtitle;
	const editableAuthor = authorOverride ?? authorName;

	const hideTemplateArt = Boolean(coverDesign?.zonesOverrides?.hideTemplateArt);


	const [allGoogleFonts, setAllGoogleFonts] =
		useState<BookFontOption[]>(BOOK_GOOGLE_FONTS);
	const [titleFontSearch, setTitleFontSearch] = useState("");
	const [isTitleFontOpen, setIsTitleFontOpen] = useState(false);
	const titleFontDropdownRef = useRef<HTMLDivElement>(null);

	const customFrontBgUrl = coverDesign?.customFrontBgUrl ?? null;
	const customBackBgUrl = coverDesign?.customBackBgUrl ?? null;
	const authorPhotoUrl = coverDesign?.authorPhotoUrl ?? null;
	const hookHeadline = coverDesign?.hookHeadline ?? "";
	const isbnCode = coverDesign?.isbnCode ?? "978-1-958412-04-6";

	const frontBgInputRef = useRef<HTMLInputElement>(null);
	const backBgInputRef = useRef<HTMLInputElement>(null);
	const authorPhotoInputRef = useRef<HTMLInputElement>(null);

	const readContentEditableText = (element: HTMLElement) => {
		const html = element.innerHTML
			.replace(/<div><br><\/div>/gi, "\n")
			.replace(/<div>/gi, "\n")
			.replace(/<\/div>/gi, "")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<[^>]+>/g, "")
			.replace(/&nbsp;/gi, " ")
			.replace(/&amp;/gi, "&")
			.replace(/&lt;/gi, "<")
			.replace(/&gt;/gi, ">")
			.replace(/&quot;/gi, '"');

		return html.replace(/^\n/, "").replace(/\n{3,}/g, "\n\n");
	};

	const readFileAsDataUrl = (file: File, onDone: (dataUrl: string) => void) => {
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === "string") onDone(reader.result);
		};
		reader.readAsDataURL(file);
	};
	useEffect(() => {
		fetchAllGoogleFonts().then((list) => {
			if (list.length > 0) setAllGoogleFonts(list);
		});
	}, []);

	const zones: CoverTextZoneConfig = {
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

	useEffect(() => {
		const handleOutside = (e: MouseEvent) => {
			if (
				titleFontDropdownRef.current &&
				!titleFontDropdownRef.current.contains(e.target as Node)
			) {
				setIsTitleFontOpen(false);
			}
		};
		document.addEventListener("mousedown", handleOutside);
		return () => document.removeEventListener("mousedown", handleOutside);
	}, []);

	const handleSelectTemplate = (key: CoverTemplateKey) => {
		const tpl = BOOK_COVER_TEMPLATES.find((t) => t.key === key);
		onUpdateCoverDesign?.({
			selectedTemplateKey: key,
			customBackBgUrl: null,
			customFrontBgUrl: null,
			zonesOverrides: tpl
				? {
					...zonesOverrides,
					...tpl.zones,
					frontTextShadowPreset: zonesOverrides.frontTextShadowPreset,
					frontTextShadowColor: zonesOverrides.frontTextShadowColor,
					frontTextShadowBlur: zonesOverrides.frontTextShadowBlur,
					frontTextShadowOffsetX: zonesOverrides.frontTextShadowOffsetX,
					frontTextShadowOffsetY: zonesOverrides.frontTextShadowOffsetY,
				}
				: {},
		});
	};

	const updateZones = (updates: Partial<CoverTextZoneConfig>) => {
		onUpdateCoverDesign?.({
			zonesOverrides: { ...zonesOverrides, ...updates },
		});
	};

	const updateOverlay = (id: string, updates: Partial<CoverOverlayImage>) => {
		syncOverlays(
			overlayImages.map((item) => (item.id === id ? { ...item, ...updates } : item))
		);
	};

	const handleAddOverlayImage = (
		file: File,
		targetSide: "front" | "back" = "front"
	) => {
		readFileAsDataUrl(file, (dataUrl) => {
			const newItem: CoverOverlayImage = {
				id: `cov-img-${Date.now()}`,
				src: dataUrl,
				originalSrc: dataUrl,
				xPercent: 50,
				yPercent: 48,
				widthPx: 150,
				opacity: 1,
				edgeBlur: 0,
				bgTolerance: 42,
				targetSide,
			};
			syncOverlays([...overlayImages, newItem]);
			setSelectedOverlayId(newItem.id);
			setIsImageToolOpen(true);
			requestAnimationFrame(() => {
				imageToolRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
			});
		});
	};

	const handleReplaceOverlayImage = (file: File) => {
		if (!selectedOverlay) return;
		readFileAsDataUrl(file, (dataUrl) => {
			updateOverlay(selectedOverlay.id, {
				src: dataUrl,
				originalSrc: dataUrl,
			});
		});
	};

	const handleRemoveSelectedBg = async (customTolerance?: number) => {
		if (!selectedOverlay) return;
		const tol = customTolerance ?? selectedOverlay.bgTolerance;
		setIsRemoving(true);
		try {
			const cleanUrl = await removeImageBackground(
				selectedOverlay.originalSrc || selectedOverlay.src,
				tol
			);
			updateOverlay(selectedOverlay.id, { src: cleanUrl, bgTolerance: tol });
		} finally {
			setIsRemoving(false);
		}
	};

	const handleResetOverlayBg = () => {
		if (!selectedOverlay) return;
		updateOverlay(selectedOverlay.id, {
			src: selectedOverlay.originalSrc || selectedOverlay.src,
		});
	};
	const spinePx = Math.max(28, Math.round(parseFloat(spineWidth || "0.55") * 60));
	const filteredTemplates =
		selectedGenre === "All"
			? BOOK_COVER_TEMPLATES
			: BOOK_COVER_TEMPLATES.filter((t) => t.genreCategory === selectedGenre);

	const activeBgPreset =
		COVER_BACKGROUND_PRESETS.find((b) => b.key === coverBackground) ||
		COVER_BACKGROUND_PRESETS[0];

	const resolvedFrontBg =
		customFrontBgUrl ||
		(coverBackground !== "none" ? activeBgPreset.frontImageUrl : "") ||
		(!hideTemplateArt ? activeTemplate.frontBgImageUrl : "");

	const resolvedBackBg =
		customBackBgUrl ||
		(coverBackground !== "none" ? activeBgPreset.backImageUrl : "") ||
		(!hideTemplateArt ? activeTemplate.backBgImageUrl : "");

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

	const getSpineAppearance = () => {
		switch (spineDesign) {
			case "contrast-black":
				return {
					style: {
						width: `${spinePx}px`,
						backgroundColor: "#0f172a",
						color: "#fbbf24",
					},
					className: "border-x border-amber-400/40",
					topBadge: "★",
				};
			case "gold-ruled":
				return {
					style: {
						width: `${spinePx}px`,
						background: activePreset.spineBg,
						color: activePreset.spineText,
						borderTop: "4px solid #f59e0b",
						borderBottom: "4px solid #f59e0b",
					},
					className: "border-x border-amber-400/50",
					topBadge: "❖",
				};
			case "split-band":
				return {
					style: {
						width: `${spinePx}px`,
						background: `linear-gradient(180deg, ${activePreset.spineBg} 0%, ${activePreset.spineBg} 74%, ${activePreset.accentHex} 74%, ${activePreset.accentHex} 100%)`,
						color: activePreset.spineText,
					},
					className: "border-x border-white/20",
					topBadge: "✦",
				};
			case "minimal-foil":
				return {
					style: {
						width: `${spinePx}px`,
						backgroundColor: "#ffffff",
						color: "#0f172a",
					},
					className: "border-x border-slate-300",
					topBadge: "•",
				};
			case "classic-solid":
			default:
				return {
					style: {
						width: `${spinePx}px`,
						background: activePreset.spineBg,
						color: activePreset.spineText,
					},
					className: "border-x border-white/15",
					topBadge: "★",
				};
		}
	};

	const spineAppearance = getSpineAppearance();

	const startDragOrResize = (
		e: React.PointerEvent,
		item: CoverOverlayImage,
		mode: "move" | "resize"
	) => {
		e.stopPropagation();
		e.preventDefault();
		setSelectedOverlayId(item.id);

		const container = (e.currentTarget as HTMLElement).closest(
			"[data-cover-panel]"
		) as HTMLElement | null;
		if (!container) return;

		const rect = container.getBoundingClientRect();
		const startX = e.clientX;
		const startY = e.clientY;
		const origX = item.xPercent;
		const origY = item.yPercent;
		const origW = item.widthPx;

		const onMove = (ev: PointerEvent) => {
			if (mode === "move") {
				const dxPercent = ((ev.clientX - startX) / rect.width) * 100;
				const dyPercent = ((ev.clientY - startY) / rect.height) * 100;
				updateOverlay(item.id, {
					xPercent: Math.max(
						5,
						Math.min(95, Number((origX + dxPercent).toFixed(1)))
					),
					yPercent: Math.max(
						5,
						Math.min(95, Number((origY + dyPercent).toFixed(1)))
					),
				});
			} else {
				const delta = ev.clientX - startX;
				updateOverlay(item.id, {
					widthPx: Math.max(40, Math.min(340, Math.round(origW + delta * 1.4))),
				});
			}
		};
		const onUp = () => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
		};
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
	};
	const renderOverlayLayers = (side: "front" | "back") =>
		overlayImages
			.filter((item) => item.targetSide === side)
			.map((item) => {
				const isSelected =
					item.id === selectedOverlayId && viewMode !== "3d-mockup";
				const blurRatio = Math.min(48, Math.round((item.edgeBlur / 40) * 48));
				const maskCss =
					item.edgeBlur > 0
						? `radial-gradient(ellipse at center, black ${100 - blurRatio}%, transparent 100%)`
						: undefined;

				return (
					<div
						key={item.id}
						tabIndex={isSelected ? 0 : -1}
						role="button"
						aria-label="Selected cover image. Use arrow keys to move or Delete to remove."
						onPointerDown={(e) => {
							setSelectedOverlayId(item.id);
							setIsImageToolOpen(true);
							startDragOrResize(e, item, "move");
						}}
						onDoubleClick={() => {
							setSelectedOverlayId(item.id);
							setIsImageToolOpen(true);
							imageToolRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
						}}
						onKeyDown={(e) => {
							if (!isSelected) return;
							const nudge = 1;
							if (e.key === "Delete" || e.key === "Backspace") {
								e.preventDefault();
								syncOverlays(overlayImages.filter((overlay) => overlay.id !== item.id));
								setSelectedOverlayId(null);
								return;
							}
							if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
								e.preventDefault();
								updateOverlay(item.id, {
									xPercent: Math.max(5, Math.min(95, item.xPercent + (e.key === "ArrowLeft" ? -nudge : nudge))),
								});
							}
							if (e.key === "ArrowUp" || e.key === "ArrowDown") {
								e.preventDefault();
								updateOverlay(item.id, {
									yPercent: Math.max(5, Math.min(95, item.yPercent + (e.key === "ArrowUp" ? -nudge : nudge))),
								});
							}
						}}
						style={{
							left: `${item.xPercent}%`,
							top: `${item.yPercent}%`,
							width: `${item.widthPx}px`,
							transform: "translate(-50%, -50%)",
							opacity: item.opacity,
						}}
						className={`absolute z-5 select-none cursor-move group ${
							isSelected ? "ring-2 ring-amber-400 rounded-xs" : ""
						}`}
					>
						<img
							src={item.src}
							alt="Cover artwork layer"
							draggable={false}
							style={{
								WebkitMaskImage: maskCss,
								maskImage: maskCss,
								filter:
									item.edgeBlur > 0
										? `drop-shadow(0 0 ${Math.round(item.edgeBlur * 0.25)}px rgba(0,0,0,0.25))`
										: undefined,
							}}
							className="w-full h-auto object-contain pointer-events-none"
						/>

						{isSelected && (
							<>
								<div
									onPointerDown={(e) => e.stopPropagation()}
									className="absolute left-1/2 top-[-38px] z-40 flex -translate-x-1/2 items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-white shadow-lg"
								>
									<Move className="h-3 w-3 text-amber-300" aria-hidden="true" />
									<span>Editing</span>
									<button
										type="button"
										title="Open artwork controls"
										onClick={(e) => {
											e.stopPropagation();
											setIsImageToolOpen(true);
											imageToolRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
										}}
										className="ml-0.5 rounded bg-amber-400 p-0.5 text-slate-950"
									>
										<Sliders className="h-3 w-3" />
									</button>
									<button
										type="button"
										title="Delete artwork"
										onClick={(e) => {
											e.stopPropagation();
											syncOverlays(overlayImages.filter((overlay) => overlay.id !== item.id));
											setSelectedOverlayId(null);
										}}
										className="rounded p-0.5 text-rose-300 hover:bg-white/10"
									>
										<Trash2 className="h-3 w-3" />
									</button>
								</div>
								<button
									type="button"
									aria-label="Drag to resize image"
									title="Drag to expand or compress"
									onPointerDown={(e) => startDragOrResize(e, item, "resize")}
									className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-amber-400 border-2 border-slate-900 shadow cursor-nwse-resize z-30"
								/>
							</>
						)}
					</div>
				);
			});

	const renderFrontCover = (widthClass: string, heightClass: string) => {
		const alignJustifyClass =
			zones.frontTitleAlign === "top"
				? "justify-start pt-8"
				: zones.frontTitleAlign === "center"
					? "justify-center"
					: "justify-end pb-14";

		const activeFontObj = allGoogleFonts.find(
			(f) => f.name === zones.frontTitleFont
		);
		const titleTextShadowPreset = zones.frontTextShadowPreset || "none";
		const titleTextShadowColor = zones.frontTextShadowColor || "#000000";
		const titleTextShadowBlur = zones.frontTextShadowBlur ?? 6;
		const titleTextShadowOffsetX = zones.frontTextShadowOffsetX ?? 0;
		const titleTextShadowOffsetY = zones.frontTextShadowOffsetY ?? 3;
		const titleTextShadow = (() => {
			const offsetX = titleTextShadowOffsetX;
			const offsetY = titleTextShadowPreset === "hard" ? titleTextShadowOffsetY : titleTextShadowOffsetY;
			switch (titleTextShadowPreset) {
				case "soft": return `${offsetX}px ${offsetY}px ${titleTextShadowBlur}px ${titleTextShadowColor}`;
				case "hard": return `${offsetX}px ${offsetY}px 0 ${titleTextShadowColor}`;
				case "outline": return `-${Math.max(1, titleTextShadowBlur / 3)}px -${Math.max(1, titleTextShadowBlur / 3)}px 0 ${titleTextShadowColor}, ${Math.max(1, titleTextShadowBlur / 3)}px -${Math.max(1, titleTextShadowBlur / 3)}px 0 ${titleTextShadowColor}, -${Math.max(1, titleTextShadowBlur / 3)}px ${Math.max(1, titleTextShadowBlur / 3)}px 0 ${titleTextShadowColor}, ${Math.max(1, titleTextShadowBlur / 3)}px ${Math.max(1, titleTextShadowBlur / 3)}px 0 ${titleTextShadowColor}`;
				case "glow": return `0 0 ${titleTextShadowBlur}px ${titleTextShadowColor}`;
				default: return "none";
			}
		})();

		const titleFontFamily = activeFontObj
			? activeFontObj.cssFamily
			: `'${zones.frontTitleFont || "Playfair Display"}', Georgia, serif`;

		return (
			<div
				data-cover-panel="front"
				style={{ background: activePreset.frontBg }}
				className={`relative ${widthClass} ${heightClass} overflow-hidden flex flex-col justify-between p-7`}
			>
				{activeBgPreset.fallbackGradient &&
					activeBgPreset.fallbackGradient !== "none" && (
						<div
							style={{ background: activeBgPreset.fallbackGradient }}
							className="absolute inset-0 z-0 pointer-events-none"
						/>
					)}
				{resolvedFrontBg && (
					<img
						key={resolvedFrontBg}
						src={resolvedFrontBg}
						alt={`${activePreset.name} Front Cover`}
						style={getBackgroundTreatment("front")}
						onLoad={(e) => {
							e.currentTarget.style.display = "block";
						}}
						onError={(e) => {
							e.currentTarget.style.display = "none";
						}}
						className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
					/>
				)}
				{renderOverlayLayers("front")}

				<div
					className={`relative z-20 flex-1 flex flex-col ${alignJustifyClass} text-center`}
				>
					<div
						contentEditable
						suppressContentEditableWarning
						onInput={(e) =>
							onUpdateCoverDesign?.({
								titleOverride: readContentEditableText(e.currentTarget),
							})
						}
						onBlur={(e) =>
							onUpdateCoverDesign?.({
								titleOverride: readContentEditableText(e.currentTarget),
							})
						}
						style={{
							color: zones.frontTitleColor,
							fontFamily: titleFontFamily,
							fontSize: `${zones.frontTitleSizePx}px`,
							minHeight: `${zones.frontTitleSizePx * 1.25}px`,
							whiteSpace: "pre-line",
							textShadow: titleTextShadow,
						}}
						className="w-full max-w-full break-words [overflow-wrap:anywhere] whitespace-pre-line font-extrabold uppercase tracking-wide leading-tight outline-none focus:ring-1 focus:ring-white/60 rounded px-1 cursor-text"
					>
						{editableTitle}
					</div>

					<div
						contentEditable
						suppressContentEditableWarning
						onInput={(e) =>
							onUpdateCoverDesign?.({
								subtitleOverride: readContentEditableText(e.currentTarget),
							})
						}
						onBlur={(e) =>
							onUpdateCoverDesign?.({
								subtitleOverride: readContentEditableText(e.currentTarget),
							})
						}
						style={{
							color: zones.frontSubtitleColor,
							fontSize: `${zones.frontSubtitleSizePx}px`,
							textShadow: titleTextShadow,
						}}
						className="w-full max-w-full break-words [overflow-wrap:anywhere] whitespace-preline font-medium mt-2 leading-snug outline-none focus:ring-1 focus:ring-white/60 rounded px-1 cursor-text empty:before:content-['Click_to_add_subtitle'] empty:before:opacity-50"
					>
						{editableSubtitle}
					</div>
				</div>

				<div
					className={`relative w-full min-w-0 z-20 text-center ${
						zones.frontAuthorAlign === "top" ? "order-first pb-2" : "pt-2"
					}`}
				>
					<div
						contentEditable
						suppressContentEditableWarning
						onInput={(e) =>
							onUpdateCoverDesign?.({
								authorOverride: e.currentTarget.textContent || "",
							})
						}
						onBlur={(e) =>
							onUpdateCoverDesign?.({
								authorOverride: e.currentTarget.textContent || "",
							})
						}
						style={{ color: zones.frontAuthorColor, textShadow: titleTextShadow }}
						className="w-full max-w-full break-words whitespace-preline text-xs sm:text-sm font-bold uppercase tracking-[0.22em] outline-none focus:ring-1 focus:ring-white/60 rounded px-1 cursor-text"
					>
						{editableAuthor}
					</div>
				</div>
			</div>
		);
	};
	const renderBackCover = (widthClass: string, heightClass: string) => (
		<div
			data-cover-panel="back"
			style={{
				background: activePreset.frontBg,
				color: zones.backTextColor,
			}}
			className={`relative ${widthClass} ${heightClass} shadow-2xl overflow-hidden flex flex-col justify-between p-6 select-none`}
		>
			{activeBgPreset.fallbackGradient &&
				activeBgPreset.fallbackGradient !== "none" && (
					<div
						style={{ background: activeBgPreset.fallbackGradient }}
						className="absolute inset-0 z-0 pointer-events-none"
					/>
				)}

			{resolvedBackBg && (
				<img
					key={resolvedBackBg}
					src={resolvedBackBg}
					alt={`${activeBgPreset.name} Back Cover`}
					style={getBackgroundTreatment("back")}
					onLoad={(e) => {
						e.currentTarget.style.display = "block";
					}}
					onError={(e) => {
						e.currentTarget.style.display = "none";
					}}
					className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
				/>
			)}
			{renderOverlayLayers("back")}

			{showBleedGuides && viewMode !== "3d-mockup" && (
				<div className="absolute inset-2.5 border border-dashed border-rose-500/75 pointer-events-none z-30">
					<span className="absolute -top-2 right-2 bg-rose-600 text-white text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded">
						KDP Safe Margin
					</span>
				</div>
			)}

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
					{hookHeadline.trim() && (
						<h3
							style={{ color: zones.backAccentColor }}
							className="text-xs sm:text-sm font-extrabold uppercase tracking-wide leading-snug mb-1.5"
						>
							{hookHeadline}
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
					<button
						type="button"
						onClick={() => authorPhotoInputRef.current?.click()}
						title="Click to upload author portrait"
						className="w-10 h-10 rounded-full border border-current/40 overflow-hidden shrink-0 bg-black/20 flex items-center justify-center cursor-pointer"
					>
						{authorPhotoUrl ? (
							<img
								src={authorPhotoUrl}
								alt={editableAuthor}
								className="w-full h-full object-cover"
							/>
						) : (
							<Camera className="w-4 h-4 opacity-80" />
						)}
					</button>
					<div className="min-w-0 flex-1">
						<p className="text-xs font-bold truncate">{editableAuthor}</p>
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
							className="w-7 h-7 object-contain rounded-xs bg-black/95 p-0.5 shadow-2xs shrink-0"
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
							<span>ISBN {isbnCode}</span>
							<span className="text-[#0a3d62] ml-1.5">${retailPrice}</span>
						</div>
						<div className="flex items-stretch h-5 gap-[1.5px]">
							{[
								2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 2, 3,
							].map((w, idx) => (
								<span
									key={idx}
									style={{ width: `${w}px` }}
									className="bg-slate-950 inline-block"
								/>
							))}
						</div>
						<span className="text-[6.5px] font-mono tracking-widest mt-0.5">
							9 781958 412046 52499
						</span>
					</div>
				</div>
			</div>
		</div>
	);
	return (
		<div className="w-full min-w-0 flex flex-col gap-5 p-4 shrink-0 sm:p-6 max-w-6xl mx-auto">
			<input
				ref={frontBgInputRef}
				type="file"
				accept="image/*"
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f)
						readFileAsDataUrl(f, (url) =>
							onUpdateCoverDesign?.({ customFrontBgUrl: url })
						);
					e.target.value = "";
				}}
				className="hidden"
			/>
			<input
				ref={backBgInputRef}
				type="file"
				accept="image/*"
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f)
						readFileAsDataUrl(f, (url) =>
							onUpdateCoverDesign?.({ customBackBgUrl: url })
						);
					e.target.value = "";
				}}
				className="hidden"
			/>
			<input
				ref={authorPhotoInputRef}
				type="file"
				accept="image/*"
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f)
						readFileAsDataUrl(f, (url) =>
							onUpdateCoverDesign?.({ authorPhotoUrl: url })
						);
					e.target.value = "";
				}}
				className="hidden"
			/>

			<div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
						<Sparkles className="w-4 h-4 text-amber-500" />
						Cover &amp; Back Jacket Text Positioner
					</h2>
					<p className="text-xs text-slate-500">
						Template: <strong>{activeTemplate.name}</strong> • Trim:{" "}
						<strong>{trimSize}</strong> • Spine: <strong>{spineWidth}&quot;</strong>
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
						<button
							type="button"
							onClick={() => setViewMode("back-focus")}
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition ${
								viewMode === "back-focus"
									? "bg-white text-[#0a3d62] shadow-2xs font-semibold"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							<Eye className="w-3.5 h-3.5" />
							Back Cover
						</button>
						<button
							type="button"
							onClick={() => setViewMode("wraparound")}
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition ${
								viewMode === "wraparound"
									? "bg-white text-[#0a3d62] shadow-2xs font-semibold"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							<Layers className="w-3.5 h-3.5" />
							Full Jacket
						</button>
						<button
							type="button"
							onClick={() => setViewMode("3d-mockup")}
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition ${
								viewMode === "3d-mockup"
									? "bg-white text-[#0a3d62] shadow-2xs font-semibold"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							<Box className="w-3.5 h-3.5" />
							3D Mockup
						</button>
					</div>

					{viewMode !== "3d-mockup" && (
						<button
							type="button"
							onClick={() => setShowBleedGuides((prev) => !prev)}
							className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
								showBleedGuides
									? "bg-rose-50 text-rose-700 border-rose-200"
									: "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
							}`}
						>
							<Ruler className="w-3.5 h-3.5" />
							Bleed Guides
						</button>
					)}
				</div>
			</div>

			<div className="w-full min-w-0 bg-slate-200/80 border border-slate-300/80 rounded-2xl p-5 sm:p-8 overflow-x-auto">
				<div className="w-max min-w-full flex justify-center">
					{viewMode === "back-focus" &&
						renderBackCover("w-[340px] sm:w-[390px]", "min-h-[540px] rounded-md")}

					{viewMode === "wraparound" && (
						<div className="flex flex-col gap-2 shrink-0">
							<div className="flex justify-between text-[11px] font-medium text-slate-500 px-1">
								<span>Back Cover ({trimSize})</span>
								<span>Spine ({spineWidth}&quot;)</span>
								<span>Front Cover ({trimSize})</span>
							</div>
							<div className="flex items-stretch rounded-lg overflow-hidden shadow-2xl border border-slate-400/50 shrink-0">
								{renderBackCover("w-[310px] sm:w-[340px] shrink-0", "min-h-[510px]")}

								<div
									style={spineAppearance.style}
									className={`flex flex-col items-center justify-between py-6 px-1 relative shrink-0 transition-all duration-300 ${spineAppearance.className}`}
								>
									<span className="text-[8px] font-bold">
										{spineAppearance.topBadge}
									</span>
									<div
										style={{ writingMode: "vertical-rl" }}
										className="rotate-180 text-[10px] font-extrabold tracking-[0.18em] uppercase truncate max-h-[340px]"
									>
										{editableTitle} •{" "}
										<span className="opacity-80">{editableAuthor}</span>
									</div>
									<div className="rounded-full bg-black backdrop-blur-2xl">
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

								{renderFrontCover("w-[310px] sm:w-[340px] shrink-0", "min-h-[510px]")}
							</div>
						</div>
					)}
					{viewMode === "3d-mockup" && (
						<div
							className={`w-full rounded-xl ${activeMockup.stageBgClass} py-10 px-4 sm:px-8 flex flex-col items-center justify-center gap-7 transition-colors duration-300`}
						>
							<div className="flex flex-wrap items-center justify-center gap-1.5 bg-white/85 backdrop-blur-xs p-1.5 rounded-full border border-slate-300/70 shadow-2xs">
								{BOOK_MOCKUP_PRESETS.map((preset) => {
									const isSelected = preset.key === selectedMockupKey;
									return (
										<button
											key={preset.key}
											type="button"
											onClick={() => setSelectedMockupKey(preset.key)}
											className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
												isSelected
													? "bg-[#0a3d62] text-white shadow-2xs"
													: "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
											}`}
										>
											{preset.name}
										</button>
									);
								})}
							</div>

							{activeMockup.isDuoSpread ? (
								<div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 py-2">
									<div className="relative">
										<div
											aria-hidden="true"
											className={`absolute w-full h-full pointer-events-none ${activeMockup.shadowPrimaryClass}`}
										/>
										<div className="relative z-10 shadow-[0_2px_6px_rgba(0,0,0,0.18)] ring-1 ring-black/15">
											{renderFrontCover("w-[250px] sm:w-[275px]", "min-h-[400px]")}
											<div className="absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/12 via-transparent to-black/18 pointer-events-none z-20" />
											<div className="absolute inset-y-0 left-3.5 w-[2px] bg-gradient-to-r from-black/30 to-white/35 pointer-events-none z-20" />
											<div
												className={`absolute inset-0 pointer-events-none z-20 ${activeMockup.sheenClass}`}
											/>
										</div>
									</div>

									<div className="relative">
										<div
											aria-hidden="true"
											className={`absolute w-full h-full pointer-events-none ${activeMockup.shadowPrimaryClass}`}
										/>
										<div className="relative z-10 shadow-[0_2px_6px_rgba(0,0,0,0.18)] ring-1 ring-black/15">
											{renderBackCover("w-[250px] sm:w-[275px]", "min-h-[400px]")}
											<div className="absolute inset-y-0 right-0 w-3.5 bg-gradient-to-l from-black/12 via-transparent to-black/18 pointer-events-none z-20" />
											<div className="absolute inset-y-0 right-3.5 w-[2px] bg-gradient-to-l from-black/30 to-white/35 pointer-events-none z-20" />
											<div
												className={`absolute inset-0 pointer-events-none z-20 ${activeMockup.sheenClass}`}
											/>
										</div>
									</div>
								</div>
							) : (
								<div
									style={activeMockup.tiltStyle}
									className="relative flex items-center justify-center transition-transform duration-500"
								>
									<div
										aria-hidden="true"
										className={`absolute w-full h-full pointer-events-none ${activeMockup.shadowPrimaryClass}`}
									/>
									<div
										aria-hidden="true"
										className={`absolute w-full h-full pointer-events-none ${activeMockup.shadowSecondaryClass}`}
									/>

									<div className="relative z-10 shadow-[0_2px_6px_rgba(0,0,0,0.18)] ring-1 ring-black/15">
										{mockupSide === "front" ? (
											<div className="relative">
												{renderFrontCover("w-[320px] sm:w-[355px]", "min-h-[515px]")}
												<div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/12 via-transparent to-black/18 pointer-events-none z-20" />
												<div className="absolute inset-y-0 left-4 w-[2px] bg-gradient-to-r from-black/30 to-white/35 pointer-events-none z-20" />
											</div>
										) : (
											<div className="relative">
												{renderBackCover("w-[320px] sm:w-[355px]", "min-h-[515px]")}
												<div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-black/12 via-transparent to-black/18 pointer-events-none z-20" />
												<div className="absolute inset-y-0 right-4 w-[2px] bg-gradient-to-l from-black/30 to-white/35 pointer-events-none z-20" />
											</div>
										)}

										<div
											aria-hidden="true"
											className={`absolute inset-0 pointer-events-none z-20 ${activeMockup.sheenClass}`}
										/>
										<div
											aria-hidden="true"
											className="absolute inset-0 border-t border-r border-white/40 pointer-events-none z-20"
										/>
									</div>
								</div>
							)}

							{!activeMockup.isDuoSpread && (
								<div className="flex items-center gap-2.5">
									<button
										type="button"
										onClick={() => setMockupSide("front")}
										className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
											mockupSide === "front"
												? "bg-[#0a3d62] text-white shadow-sm"
												: "bg-white/90 text-slate-700 hover:bg-white border border-slate-300"
										}`}
									>
										Front Cover Mockup
									</button>
									<button
										type="button"
										onClick={() => setMockupSide("back")}
										className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
											mockupSide === "back"
												? "bg-[#0a3d62] text-white shadow-sm"
												: "bg-white/90 text-slate-700 hover:bg-white border border-slate-300"
										}`}
									>
										Back Cover Mockup
									</button>
								</div>
							)}
						</div>
					)}
				</div>
			</div>
			<div className="hidden" aria-hidden="true">
				<div className="hidden">
					<input
						ref={overlayInputRef}
						type="file"
						accept="image/*"
						onChange={(e) => {
							const f = e.target.files?.[0];
							if (f)
								handleAddOverlayImage(
									f,
									viewMode === "back-focus" ? "back" : "front"
								);
							e.target.value = "";
						}}
						className="hidden"
					/>
					<input
						ref={replaceOverlayInputRef}
						type="file"
						accept="image/*"
						onChange={(e) => {
							const file = e.target.files?.[0];
							if (file) handleReplaceOverlayImage(file);
							e.target.value = "";
						}}
						className="hidden"
					/>

					<div className="border border-slate-200 rounded-lg bg-slate-50/80 overflow-hidden">
						<button
							type="button"
							onClick={() => setIsImageToolOpen((prev) => !prev)}
							className="w-full px-3 py-2 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-100/80 transition"
						>
							<span className="inline-flex items-center gap-1.5">
								<Sliders className="w-3.5 h-3.5 text-[#0a3d62]" />
								Cover Image &amp; Artwork Studio ({overlayImages.length})
							</span>
							{isImageToolOpen ? (
								<ChevronUp className="w-4 h-4 text-slate-500" />
							) : (
								<ChevronDown className="w-4 h-4 text-slate-500" />
							)}
						</button>

						{isImageToolOpen && (
							<div className="p-3 border-t border-slate-200 bg-white flex flex-col gap-3 text-xs">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<button
										type="button"
										onClick={() => overlayInputRef.current?.click()}
										className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0a3d62] hover:bg-[#082f4c] text-white font-semibold transition"
									>
										<ImagePlus className="w-3.5 h-3.5" />
										Add Cover Image / Emblem
									</button>

									{selectedOverlay && (
										<div className="flex items-center gap-1.5">
											<button
												type="button"
												onClick={() => replaceOverlayInputRef.current?.click()}
												className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold transition"
											>
												<ImagePlus className="w-3.5 h-3.5" />
												Replace
											</button>
											<button
												type="button"
												disabled={isRemoving}
												onClick={() => handleRemoveSelectedBg()}
												className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold disabled:opacity-50 transition"
											>
												<Eraser className="w-3.5 h-3.5 text-amber-600" />
												{isRemoving ? "Removing BG..." : "Remove BG"}
											</button>
											{selectedOverlay.src !== selectedOverlay.originalSrc && (
												<button
													type="button"
													onClick={handleResetOverlayBg}
													title="Restore Original Image"
													className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 border border-slate-200"
												>
													<RotateCcw className="w-3.5 h-3.5" />
												</button>
											)}
											<button
												type="button"
												onClick={() => {
													syncOverlays(
														overlayImages.filter((o) => o.id !== selectedOverlay.id)
													);
													setSelectedOverlayId(null);
												}}
												className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 border border-rose-200"
												title="Delete selected image"
											>
												<Trash2 className="w-3.5 h-3.5" />
											</button>
										</div>
									)}
								</div>

								{overlayImages.length > 0 && (
									<div className="flex gap-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
										{overlayImages.map((overlay) => {
											const isSelected = overlay.id === selectedOverlayId;
											return (
												<button
													key={overlay.id}
													type="button"
													onClick={() => {
														setSelectedOverlayId(overlay.id);
														setIsImageToolOpen(true);
													}}
													className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 bg-white transition ${
														isSelected
															? "border-amber-400 ring-2 ring-amber-100"
															: "border-slate-200 hover:border-[#0a3d62]"
													}`}
													title={`Edit ${overlay.targetSide} cover image`}
												>
													<img
														src={overlay.src}
														alt="Cover artwork thumbnail"
														className="h-full w-full object-contain"
														draggable={false}
													/>
													<span className="absolute bottom-0 left-0 right-0 bg-slate-900/75 px-1 py-0.5 text-[8px] font-bold uppercase text-white">
														{overlay.targetSide}
													</span>
												</button>
											);
										})}
									</div>
								)}

								{selectedOverlay ? (
									<div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">
													BG Removal Tolerance
												</span>
												<span className="tabular-nums text-slate-500">
													{selectedOverlay.bgTolerance}
												</span>
											</div>
											<input
												type="range"
												min={5}
												max={120}
												value={selectedOverlay.bgTolerance}
												onChange={(e) => {
													const nextTol = Number(e.target.value);
													updateOverlay(selectedOverlay.id, { bgTolerance: nextTol });
												}}
												onPointerUp={(e) => {
													if (selectedOverlay.src !== selectedOverlay.originalSrc) {
														handleRemoveSelectedBg(
															Number((e.target as HTMLInputElement).value)
														);
													}
												}}
												className="accent-amber-600"
											/>
										</label>

										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">Horizontal Position</span>
												<span className="tabular-nums text-slate-500">{Math.round(selectedOverlay.xPercent)}%</span>
											</div>
											<input
												type="range"
												min={5}
												max={95}
												value={selectedOverlay.xPercent}
												onChange={(e) => updateOverlay(selectedOverlay.id, { xPercent: Number(e.target.value) })}
												className="accent-[#0a3d62]"
											/>
										</label>

										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">Vertical Position</span>
												<span className="tabular-nums text-slate-500">{Math.round(selectedOverlay.yPercent)}%</span>
											</div>
											<input
												type="range"
												min={5}
												max={95}
												value={selectedOverlay.yPercent}
												onChange={(e) => updateOverlay(selectedOverlay.id, { yPercent: Number(e.target.value) })}
												className="accent-[#0a3d62]"
											/>
										</label>

										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">
													Size (Or Drag Corner)
												</span>
												<span className="tabular-nums text-slate-500">
													{selectedOverlay.widthPx}px
												</span>
											</div>
											<input
												type="range"
												min={40}
												max={340}
												value={selectedOverlay.widthPx}
												onChange={(e) =>
													updateOverlay(selectedOverlay.id, {
														widthPx: Number(e.target.value),
													})
												}
												className="accent-[#0a3d62]"
											/>
										</label>

										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">Opacity</span>
												<span className="tabular-nums text-slate-500">
													{Math.round(selectedOverlay.opacity * 100)}%
												</span>
											</div>
											<input
												type="range"
												min={10}
												max={100}
												value={Math.round(selectedOverlay.opacity * 100)}
												onChange={(e) =>
													updateOverlay(selectedOverlay.id, {
														opacity: Number(e.target.value) / 100,
													})
												}
												className="accent-[#0a3d62]"
											/>
										</label>

										<label className="flex flex-col gap-1">
											<div className="flex justify-between text-[11px]">
												<span className="font-semibold text-slate-700">
													Edge Blur (Feather)
												</span>
												<span className="tabular-nums text-slate-500">
													{selectedOverlay.edgeBlur}px
												</span>
											</div>
											<input
												type="range"
												min={0}
												max={40}
												value={selectedOverlay.edgeBlur}
												onChange={(e) =>
													updateOverlay(selectedOverlay.id, {
														edgeBlur: Number(e.target.value),
													})
												}
												className="accent-[#0a3d62]"
											/>
										</label>

										<div className="sm:col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
											<span className="text-[11px] font-semibold text-slate-700">
												Placement (Drag Directly on Cover)
											</span>
											<div className="inline-flex items-center gap-1.5">
												{(["front", "back"] as const).map((side) => (
													<button
														key={side}
														type="button"
														onClick={() =>
															updateOverlay(selectedOverlay.id, { targetSide: side })
														}
														className={`px-3 py-1 rounded text-[11px] font-semibold capitalize border ${
															selectedOverlay.targetSide === side
																? "bg-[#0a3d62] text-white border-[#0a3d62]"
																: "bg-white text-slate-600 border-slate-200"
														}`}
													>
														{side} Cover
													</button>
												))}
											</div>
										</div>
									</div>
								) : (
									<p className="text-[11px] text-slate-500 flex items-center gap-1.5">
										<Move className="w-3.5 h-3.5 text-slate-400 shrink-0" />
										Upload an image or click one on the cover to drag, resize its
										corner handle, remove background, or feather edges.
									</p>
								)}
							</div>
						)}
					</div>
					<details open className="rounded-lg border border-slate-200 bg-slate-50/60">
						<summary className="cursor-pointer list-none px-3 py-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
							<span>Designer Cover &amp; Back-Cover Templates</span>
							<span className="text-[11px] font-normal normal-case text-slate-500">
								{filteredTemplates.length} designs
							</span>
						</summary>
						<div className="border-t border-slate-200 p-2.5">

					<div className="flex flex-wrap gap-1.5">
						{GENRE_FILTERS.map((genre) => (
							<button
								key={genre}
								type="button"
								onClick={() => setSelectedGenre(genre)}
								className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
									selectedGenre === genre
										? "bg-[#0a3d62] text-white border-[#0a3d62]"
										: "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
								}`}
							>
								{genre}
							</button>
						))}
					</div>

					<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
						{filteredTemplates.map((tpl) => {
							const isSelected = tpl.key === selectedTemplateKey;
							return (
								<button
									key={tpl.key}
									type="button"
									onClick={() => handleSelectTemplate(tpl.key)}
									className={`text-left rounded-lg border p-3 transition flex items-start gap-3 ${
										isSelected
											? "border-[#0a3d62] bg-[#f4fafe]/70 ring-1 ring-[#0a3d62]"
											: "border-slate-200 hover:border-slate-300 bg-white"
									}`}
								>
									<div
										style={{ backgroundColor: tpl.spineBgColor }}
										className="w-12 h-16 rounded-xs shrink-0 relative overflow-hidden border border-slate-300 shadow-2xs"
									>
										<img
											src={tpl.backBgImageUrl}
											alt={tpl.name}
											onError={(e) => {
												e.currentTarget.style.display = "none";
											}}
											className="w-full h-full object-cover"
										/>
									</div>

									<div className="min-w-0 flex-1">
										<div className="flex items-center justify-between gap-1">
											<span className="text-xs font-bold text-slate-900 truncate">
												{tpl.name}
											</span>
											{isSelected && (
												<Check className="w-3.5 h-3.5 text-[#0a3d62] shrink-0" />
											)}
										</div>

										<div className="flex items-center gap-1.5 mt-1">
											<span
												className={`inline-flex items-center gap-0.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
													tpl.tier === "premium"
														? "bg-amber-100 text-amber-800"
														: "bg-emerald-50 text-emerald-700"
												}`}
											>
												{tpl.tier === "premium" && <Crown className="w-2.5 h-2.5" />}
												{tpl.priceLabel}
											</span>
										</div>

										<p className="text-[10px] text-slate-500 mt-1 truncate">
											{tpl.genreCategory}
										</p>
									</div>
								</button>
							);
						})}
					</div>
						</div>
					</details>
				<div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3 text-xs">
					<details open>
						<summary className="cursor-pointer list-none pb-3 text-xs font-bold uppercase tracking-wider text-slate-700">
							Cover Typography &amp; Text Placement
						</summary>

					<div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-2">
						<span className="text-[11px] font-semibold text-slate-700">
							Upload Custom Background Plates (CorelDRAW / PS)
						</span>
						<div className="grid grid-cols-2 gap-2">
							<button
								type="button"
								onClick={() => frontBgInputRef.current?.click()}
								className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-700"
							>
								<ImagePlus className="w-3.5 h-3.5 text-[#0a3d62]" />
								{customFrontBgUrl ? "Change Front Art" : "Front Plate"}
							</button>
							<button
								type="button"
								onClick={() => backBgInputRef.current?.click()}
								className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-700"
							>
								<ImagePlus className="w-3.5 h-3.5 text-[#0a3d62]" />
								{customBackBgUrl ? "Change Back Art" : "Back Plate"}
							</button>
						</div>
						{(resolvedFrontBg || resolvedBackBg || customFrontBgUrl || customBackBgUrl) && (
							<button
								type="button"
								onClick={() => {
									onCoverBackgroundChange?.("none");
									onUpdateCoverDesign?.({
										customFrontBgUrl: null,
										customBackBgUrl: null,
										zonesOverrides: {
											...zonesOverrides,
											hideTemplateArt: true,
										},
									});
								}}
								className="self-end inline-flex items-center gap-1 text-[10px] text-rose-600 hover:underline"
							>
								<Trash2 className="w-3 h-3" /> Remove Cover Art (Pure Color)
							</button>
						)}
					</div>

					<div className="flex flex-col gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
						<span className="text-[11px] font-semibold text-slate-700">
							Edit Cover Text (Or Click Directly on the Cover)
						</span>
						<textarea
							rows={2}
							value={editableTitle}
							onChange={(e) =>
								onUpdateCoverDesign?.({ titleOverride: e.target.value })
							}
							placeholder="Book Title"
							className="resize-y border border-slate-200 bg-white rounded-md px-2.5 py-1.5 text-slate-900 font-semibold whitespace-pre-wrap focus:outline-none focus:border-[#0a3d62]"
						/>
						<div className="grid grid-cols-2 gap-2">
							<textarea
								rows={2}
								value={editableSubtitle}
								onChange={(e) =>
									onUpdateCoverDesign?.({ subtitleOverride: e.target.value })
								}
								placeholder="Subtitle"
								className="resize-y border border-slate-200 bg-white rounded-md px-2 py-1 text-slate-700 whitespace-pre-wrap focus:outline-none focus:border-[#0a3d62]"
							/>
							<input
								type="text"
								value={editableAuthor}
								onChange={(e) =>
									onUpdateCoverDesign?.({ authorOverride: e.target.value })
								}
								placeholder="Author Name"
								className="border border-slate-200 bg-white rounded-md px-2 py-1 text-slate-700 focus:outline-none focus:border-[#0a3d62]"
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-2.5">
						<div ref={titleFontDropdownRef} className="relative flex flex-col gap-1">
							<span className="font-semibold text-slate-600">Title Google Font</span>
							<button
								type="button"
								onClick={() => setIsTitleFontOpen((prev) => !prev)}
								style={{ fontFamily: `'${zones.frontTitleFont}', serif` }}
								className="border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-800 text-left flex items-center justify-between gap-1 hover:bg-slate-50 focus:outline-none focus:border-[#0a3d62]"
							>
								<span className="truncate">
									{zones.frontTitleFont || "Select Font"}
								</span>
								<span className="text-[10px] font-sans text-slate-400">▼</span>
							</button>

							{isTitleFontOpen && (
								<div className="absolute left-0 top-full mt-1 w-60 bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
									<div className="p-1.5 border-b border-slate-100 bg-slate-50">
										<input
											type="text"
											autoFocus
											value={titleFontSearch}
											onChange={(e) => setTitleFontSearch(e.target.value)}
											placeholder="Search Google Fonts..."
											className="w-full text-xs px-2 py-1 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#0a3d62]"
										/>
									</div>

									<div className="max-h-56 overflow-y-auto py-1">
										{allGoogleFonts
											.filter((f) =>
												f.name
													.toLowerCase()
													.includes(titleFontSearch.trim().toLowerCase())
											)
											.slice(0, 60)
											.map((f) => {
												const isSelected = f.name === zones.frontTitleFont;
												return (
													<button
														key={f.name}
														type="button"
														onMouseEnter={() => loadGoogleFont(f.name)}
														onClick={() => {
															loadGoogleFont(f.name);
															updateZones({ frontTitleFont: f.name });
															setIsTitleFontOpen(false);
															setTitleFontSearch("");
														}}
														style={{ fontFamily: f.cssFamily }}
														className={`w-full text-left px-3 py-1.5 text-sm flex items-center justify-between hover:bg-[#f4fafe] ${
															isSelected
																? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
																: "text-slate-700"
														}`}
													>
														<span className="truncate">{f.name}</span>
														<span className="text-[9px] font-sans text-slate-400 ml-2 shrink-0">
															{f.category}
														</span>
													</button>
												);
											})}
									</div>
								</div>
							)}
						</div>

						<label className="flex flex-col gap-1">
							<div className="flex justify-between">
								<span className="font-semibold text-slate-600">Title Size</span>
								<span className="tabular-nums text-slate-500">
									{zones.frontTitleSizePx}px
								</span>
							</div>
							<input
								type="range"
								min={18}
								max={54}
								step={1}
								value={zones.frontTitleSizePx}
								onChange={(e) =>
									updateZones({ frontTitleSizePx: Number(e.target.value) })
								}
								className="accent-[#0a3d62] mt-1.5"
							/>
						</label>
					</div>
					<div className="grid grid-cols-3 gap-2">
						<label className="flex items-center justify-between border border-slate-200 rounded-md px-2 py-1 bg-slate-50 cursor-pointer">
							<span className="text-[11px] font-medium text-slate-600">Title</span>
							<input
								type="color"
								value={zones.frontTitleColor}
								onChange={(e) => updateZones({ frontTitleColor: e.target.value })}
								className="w-5 h-5 border-0 bg-transparent cursor-pointer"
							/>
						</label>

						<label className="flex items-center justify-between border border-slate-200 rounded-md px-2 py-1 bg-slate-50 cursor-pointer">
							<span className="text-[11px] font-medium text-slate-600">Subtitle</span>
							<input
								type="color"
								value={zones.frontSubtitleColor}
								onChange={(e) => updateZones({ frontSubtitleColor: e.target.value })}
								className="w-5 h-5 border-0 bg-transparent cursor-pointer"
							/>
						</label>

						<label className="flex items-center justify-between border border-slate-200 rounded-md px-2 py-1 bg-slate-50 cursor-pointer">
							<span className="text-[11px] font-medium text-slate-600">Author</span>
							<input
								type="color"
								value={zones.frontAuthorColor}
								onChange={(e) => updateZones({ frontAuthorColor: e.target.value })}
								className="w-5 h-5 border-0 bg-transparent cursor-pointer"
							/>
						</label>
					</div>

					<div className="flex items-center justify-between gap-2">
						<span className="font-semibold text-slate-600">Title Position</span>
						<div className="inline-flex rounded border border-slate-200 bg-slate-50 p-0.5">
							{(
								[
									["top", "Top", AlignVerticalJustifyStart],
									["center", "Center", AlignVerticalJustifyCenter],
									["bottom", "Bottom", AlignVerticalJustifyEnd],
								] as const
							).map(([pos, label, Icon]) => (
								<button
									key={pos}
									type="button"
									onClick={() => updateZones({ frontTitleAlign: pos })}
									className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs text-[11px] font-medium transition ${
										zones.frontTitleAlign === pos
											? "bg-[#0a3d62] text-white"
											: "text-slate-600 hover:text-slate-900"
									}`}
								>
									<Icon className="w-3 h-3" />
									{label}
								</button>
							))}
						</div>
					</div>

					<label className="flex flex-col gap-1">
						<div className="flex justify-between">
							<span className="font-semibold text-slate-600">Back Blurb Top Offset</span>
							<span className="tabular-nums text-slate-500">
								{zones.backBlurbTopPaddingPx}px
							</span>
						</div>
						<input
							type="range"
							min={0}
							max={220}
							step={4}
							value={zones.backBlurbTopPaddingPx}
							onChange={(e) =>
								updateZones({ backBlurbTopPaddingPx: Number(e.target.value) })
							}
							className="accent-[#0a3d62]"
						/>
					</label>

					<div className="flex items-center justify-between gap-2">
						<div className="inline-flex rounded border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium">
							<button
								type="button"
								onClick={() => updateZones({ backTextColor: "#f8fafc" })}
								className={`px-2.5 py-1 rounded-xs ${
									zones.backTextColor === "#f8fafc"
										? "bg-[#0a3d62] text-white"
										: "text-slate-600"
								}`}
							>
								Light Back Text
							</button>
							<button
								type="button"
								onClick={() => updateZones({ backTextColor: "#0f172a" })}
								className={`px-2.5 py-1 rounded-xs ${
									zones.backTextColor === "#0f172a"
										? "bg-[#0a3d62] text-white"
										: "text-slate-600"
								}`}
							>
								Dark Back Text
							</button>
						</div>

						<label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
							<input
								type="checkbox"
								checked={Boolean(zones.backTextBackdrop)}
								onChange={(e) =>
									updateZones({ backTextBackdrop: e.target.checked })
								}
								className="rounded border-slate-300 text-[#0a3d62]"
							/>
							Frosted Card
						</label>
					</div>

					<div className="grid grid-cols-2 gap-2">
						<label className="flex flex-col gap-1">
							<span className="font-semibold text-slate-600">Back Hook (Optional)</span>
							<input
								type="text"
								placeholder="e.g. A gripping story..."
								value={hookHeadline}
								onChange={(e) =>
									onUpdateCoverDesign?.({ hookHeadline: e.target.value })
								}
								className="border border-slate-200 rounded-md px-2 py-1.5 text-slate-800 focus:outline-none focus:border-[#0a3d62]"
							/>
						</label>
						<label className="flex flex-col gap-1">
							<span className="font-semibold text-slate-600">ISBN-13 Barcode</span>
							<input
								type="text"
								value={isbnCode}
								onChange={(e) =>
									onUpdateCoverDesign?.({ isbnCode: e.target.value })
								}
								className="border border-slate-200 rounded-md px-2 py-1.5 font-mono text-slate-800 focus:outline-none focus:border-[#0a3d62]"
							/>
						</label>
					</div>

					<div className="grid grid-cols-2 gap-2">
						<div className="flex flex-col gap-1">
							<span className="font-semibold text-slate-600">Author Portrait</span>
							<button
								type="button"
								onClick={() => authorPhotoInputRef.current?.click()}
								className="border border-slate-200 hover:bg-slate-50 rounded-md px-2 py-1.5 text-slate-700 font-medium flex items-center justify-center gap-1"
							>
								<Camera className="w-3.5 h-3.5 text-[#0a3d62]" />
								{authorPhotoUrl ? "Change Photo" : "Upload Photo"}
							</button>
						</div>
					</div>
					</details>
				</div>
			</div>
		</div>
		</div>
	);
}