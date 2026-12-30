export type WorkspaceMode = "edit" | "cover" | "preview";
export type InspectorTab = "ai-edit" | "typography" | "cover-studio";
export type PaperStock = "60# Cream" | "50# White";
export type TrimSize =
	| '4.25" × 6.87"' // Pocket Mass Market Paperback
	| '5" × 8"'       // Fiction / Novella Standard
	| '5.25" × 8"'    // Literary Fiction / Poetry
	| '5.5" × 8.5"'   // Digest / Memoir / Devotional
	| '5.83" × 8.27"' // A5 International Standard
	| '6" × 9"'       // US Trade Paperback (Non-Fiction & Fiction)
	| '6.14" × 9.21"' // Royal Octavo (Academic / Hardcover)
	| '7" × 10"'      // Textbook / Technical Manual
	| '7.5" × 9.25"'  // Business / Study Guide
	| '8" × 10"'      // Illustrated / Cookbook / Children's
	| '8.27" × 11.69"'// A4 International Document / Workbook
	| '8.5" × 11"';   // US Letter Workbook / Reference
export type PageNumberStyle = "numeric" | "roman" | "roman-lower";
export type PageNumberFormat = "number-only" | "page-x" | "page-x-of-y" | "dash-x-dash";
export type PageNumberPosition = "footer-center" | "footer-right" | "footer-left" | "header-right";

export interface JacketColorPreset{
	key: string;
	name: string;
	frontBg: string;
	spineBg: string;
	spineText: string;
	accentHex: string;
	titleHex: string;
	backTextHex: string;
	tagline: string;
}



export type HeadingStyleKey =
	| "classic-serif"
	| "modern-editorial"
	| "minimal-centered"
	| "ornamental-chapter"
	| "dramatic-act-scene";

export type BookTemplateKey =
	| "literary-novel"
	| "executive-nonfiction"
	| "academic-textbook"
	| "devotional-memoir"
	| "dramatic-script"
	| "modern-nonfiction"
	| "classic-literary"
	| "editorial-article"
	| "devotional-minimal";


export interface Chapter {
	id: string;
	title: string;
	subtitle: string;
	pageStart: number;
	content: string;
}

export interface AISuggestion {
	id: string;
	category: "Grammar & Punctuation" | "Tone, Mood & Expression" | "Active Voice" | "Style & Clarity" | "Book Typography" | "Originality & Plagiarism" | "Typography" | "Pacing";
	page: number;
	original: string;
	replacement: string;
	reason: string;
	sourceUrl?: string;
}

export const INITIAL_CHAPTERS: Chapter[] = [
	{
		id: "front-matter",
		title: "Front Matter & Copyright",
		subtitle: "Preliminaries",
		pageStart: 1,
		content:
			"THE QUANTUM HORIZON\n\nCopyright © 2026 by Dr. Elena Vance. All rights reserved. Published by Signs DigitAll Press.\n\nNo part of this publication may be reproduced, distributed, or transmitted in any form without prior written permission.",
	},
	{
		id: "ch-1",
		title: "Ch. 1: Digital Foundations",
		subtitle: "Section 1.1 • Origins",
		pageStart: 7,
		content:
			"Before algorithms assisted editors in spotting passive constructions and pacing bottlenecks, manuscript preparation was a solitary marathon of red ink and printed proofs. Modern publishing platforms bridge the gap between raw creative expression and print-ready precision.",
	},
	{
		id: "ch-2",
		title: "Ch. 2: Architectural Patterns",
		subtitle: "Section 2.1 • Editorial Architecture",
		pageStart: 24,
		content:
			"Every enduring book begins long before ink meets paper. When authors transition from raw draft manuscripts to print-ready editions, structural consistency determines whether a reader glides effortlessly across pages or stumbles over uneven spacing.\n\nIn traditional typesetting, layout specialists spent weeks manually adjusting kerning pairs, chapter openings, and running headers. Today, automated formatting pipelines are able to detect and resolve typographic inconsistencies in seconds while preserving the author's distinct editorial voice.\n\nBy pairing strict grid discipline with proportional margins, each spread achieves balanced visual weight. Widow and orphan controls ensure that no solitary line is stranded at the top or bottom of a printed page.",
	},
	{
		id: "ch-3",
		title: "Ch. 3: Data Pipelines",
		subtitle: "Section 3.1 • Ingestion & Parsing",
		pageStart: 49,
		content:
			"When a manuscript enters the studio, semantic parsers separate chapter headings, block quotes, footnotes, and body copy into clean structural blocks ready for multi-channel distribution.",
	},
];

export type BindingType =
	| "perfect-bound"   // Standard paperback with glued flat spine
	| "saddle-stitch"   // Center-stapled booklet / magazine (multiples of 4 pages)
	| "spiral-coil"     // Lay-flat workbook / manual / planner
	| "casebound-hard"; // Hardcover with board overhang & spine

export interface BindingMeta {
	key: BindingType;
	name: string;
	tagline: string;
	pageMultiple?: number;
	hasPrintableSpine: boolean;
}

export const BINDING_OPTIONS: BindingMeta[] = [
	{
		key: "perfect-bound",
		name: "Perfect Bound (Paperback)",
		tagline: "Flat glued spine • Ideal for 40–600 page books",
		hasPrintableSpine: true,
	},
	{
		key: "saddle-stitch",
		name: "Center-Stitch Booklet / Magazine",
		tagline: "Folded & center-stapled • Auto-pads to 4-page sheets",
		pageMultiple: 4,
		hasPrintableSpine: false,
	},
	{
		key: "spiral-coil",
		name: "Spiral / Wire-O Workbook",
		tagline: "360° lay-flat binding • Manuals, journals & study guides",
		hasPrintableSpine: false,
	},
	{
		key: "casebound-hard",
		name: "Casebound Hardcover",
		tagline: "Rigid board cover • Executive & collector editions",
		hasPrintableSpine: true,
	},
];



export const INITIAL_SUGGESTIONS: AISuggestion[] = [
	{
		id: "sug-1",
		category: "Style & Clarity",
		page: 24,
		original: "are able to detect and resolve",
		replacement: "detect and resolve",
		reason: "Tighten wordy verb phrase for stronger active voice.",
	},
	{
		id: "sug-2",
		category: "Typography",
		page: 24,
		original: "author's",
		replacement: "author’s",
		reason: "Convert straight apostrophe to typographic curly quote.",
	},
	{
		id: "sug-3",
		category: "Pacing",
		page: 24,
		original: "weeks manually adjusting",
		replacement: "weeks fine-tuning",
		reason: "More precise editorial terminology.",
	},
];



export interface TrimSizeMeta {
	value: TrimSize;
	label: string;
	category: "Fiction" | "Trade & Non-Fiction" | "Workbook & Academic" | "International";
	description: string;
}

export const TRIM_SIZE_OPTIONS: TrimSizeMeta[] = [
	{
		value: '4.25" × 6.87"',
		label: '4.25" × 6.87" (Pocket)',
		category: "Fiction",
		description: "Mass-market pocket paperback",
	},
	{
		value: '5" × 8"',
		label: '5" × 8" (Novella)',
		category: "Fiction",
		description: "Compact fiction & short stories",
	},
	{
		value: '5.25" × 8"',
		label: '5.25" × 8" (Literary)',
		category: "Fiction",
		description: "Classic novel & poetry format",
	},
	{
		value: '5.5" × 8.5"',
		label: '5.5" × 8.5" (Digest)',
		category: "Trade & Non-Fiction",
		description: "Memoirs, devotionals & self-help",
	},
	{
		value: '6" × 9"',
		label: '6" × 9" (US Trade)',
		category: "Trade & Non-Fiction",
		description: "Industry standard for trade books",
	},
	{
		value: '6.14" × 9.21"',
		label: '6.14" × 9.21" (Royal)',
		category: "Trade & Non-Fiction",
		description: "Hardcover & executive non-fiction",
	},
	{
		value: '7" × 10"',
		label: '7" × 10" (Textbook)',
		category: "Workbook & Academic",
		description: "Technical manuals & academic texts",
	},
	{
		value: '7.5" × 9.25"',
		label: '7.5" × 9.25" (Guide)',
		category: "Workbook & Academic",
		description: "Study guides & business handbooks",
	},
	{
		value: '8" × 10"',
		label: '8" × 10" (Large Format)',
		category: "Workbook & Academic",
		description: "Illustrated books & cookbooks",
	},
	{
		value: '8.5" × 11"',
		label: '8.5" × 11" (US Letter)',
		category: "Workbook & Academic",
		description: "Workbooks, journals & reports",
	},
	{
		value: '5.83" × 8.27"',
		label: '5.83" × 8.27" (A5)',
		category: "International",
		description: "Standard ISO A5 print book",
	},
	{
		value: '8.27" × 11.69"',
		label: '8.27" × 11.69" (A4)',
		category: "International",
		description: "Standard ISO A4 manuscript & manual",
	},
];

export interface PageLayoutConfig {
	headerLeft: string;
	headerRight: string;
	footerText: string;
	headerFontFamily?: string;
	headerFontSize?: string;
	footerFontFamily?: string;
	footerFontSize?: string;
	pageNumberFontFamily?: string;
	pageNumberFontSize?: string;
	showPageNumbers: boolean;
	pageNumberStyle: PageNumberStyle;
	pageNumberFormat: PageNumberFormat;
	pageNumberPosition: PageNumberPosition;
	hideNumberOnFirstPage: boolean;
}
export interface BookInteriorTemplate {
	key: BookTemplateKey;
	name: string;
	genreBadge: string;
	description: string;
	lineSpacing: number;
	tagline: string;
	trimSize: TrimSize;
	paperStock: PaperStock;
	dropCaps: boolean;
	headingStyle: HeadingStyleKey;
	pageLayout: Partial<PageLayoutConfig>;
}

export const BOOK_INTERIOR_TEMPLATES: BookInteriorTemplate[] = [
	{
		key: "literary-novel",
		name: "Classic Literary Novel",
		genreBadge: "Fiction & Memoir",
		tagline: '5.25×8" • Drop caps • Centered page numbers',
		description: "Warm cream stock with classic serif openings, drop caps, and airy reading rhythm.",
		lineSpacing: 1.75,
		trimSize: '5.25" × 8"',
		paperStock: "60# Cream",
		dropCaps: true,
		headingStyle: "classic-serif",
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "number-only",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "executive-nonfiction",
		name: "Executive Hardback",
		genreBadge: "Economics & Strategy",
		tagline: '6×9" Trade • Modern header • Running title',
		description: "Modern economic hardback layout with accent-bar headings and clean top-right pagination.",
		lineSpacing: 1.35,
		trimSize: '6" × 9"',
		paperStock: "50# White",
		dropCaps: false,
		headingStyle: "modern-editorial",
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "page-x",
			pageNumberPosition: "header-right",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "academic-textbook",
		name: "Academic & Technical Manual",
		genreBadge: "Academic & Reference",
		tagline: '7×10" • Clean layout • Page X of Y footer',
		description: "Wide-format instructional grid with centered section headers and full page-count footers.",
		lineSpacing: 1.5,
		trimSize: '7" × 10"',
		paperStock: "50# White",
		dropCaps: false,
		headingStyle: "minimal-centered",
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "page-x-of-y",
			pageNumberPosition: "footer-right",
			hideNumberOnFirstPage: false,
		},
	},
	{
		key: "devotional-memoir",
		name: "Devotional & Memoir",
		genreBadge: "Inspirational & Life",
		tagline: '5.5×8.5" • Ornamental title • Dash numerals',
		description: "Digest trim with ornamental chapter rules, drop caps, and balanced devotional spacing.",
		lineSpacing: 1.62,
		trimSize: '5.5" × 8.5"',
		paperStock: "60# Cream",
		dropCaps: true,
		headingStyle: "ornamental-chapter",
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "dash-x-dash",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "classic-literary",
		name: "Trade Novel Standard",
		genreBadge: "Bestseller Trade",
		tagline: '6×9" Cream • Ornamental headings • Drop caps',
		description: "Cream 6×9 stock, drop caps, centered serif chapter openings & running headers.",
		trimSize: '6" × 9"',
		paperStock: "60# Cream",
		dropCaps: true,
		headingStyle: "ornamental-chapter",
		lineSpacing: 1.62,
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "number-only",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "modern-nonfiction",
		name: "Modern Business & Tech",
		genreBadge: "Business & Tech",
		tagline: '6×9" White • Accent-bar headings • Page X footer',
		description: "Crisp white stock, bold accent-bar headings, clean headers & structured spacing.",
		trimSize: '6" × 9"',
		paperStock: "50# White",
		dropCaps: false,
		headingStyle: "modern-editorial",
		lineSpacing: 1.5,
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "page-x",
			pageNumberPosition: "footer-right",
			hideNumberOnFirstPage: false,
		},
	},
	{
		key: "dramatic-script",
		name: "Stage & Screenplay",
		genreBadge: "Act I • Scene 1",
		tagline: '5.5×8.5" • Act & Scene banners • Roman numerals',
		description: "Centered Act & Scene banners, generous dialogue spacing & clean stage-ready margins.",
		trimSize: '5.5" × 8.5"',
		paperStock: "60# Cream",
		dropCaps: false,
		headingStyle: "dramatic-act-scene",
		lineSpacing: 1.45,
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "roman",
			pageNumberFormat: "dash-x-dash",
			pageNumberPosition: "header-right",
			hideNumberOnFirstPage: false,
		},
	},
	{
		key: "editorial-article",
		name: "Editorial & Essay",
		genreBadge: "Articles & Anthologies",
		tagline: '6.14×9.21" Royal • Drop caps • Upper-rule headers',
		description: "Royal octavo layout with drop caps, upper-rule headers & balanced justification.",
		trimSize: '6.14" × 9.21"',
		paperStock: "50# White",
		dropCaps: true,
		headingStyle: "classic-serif",
		lineSpacing: 1.55,
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "number-only",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: false,
		},
	},
	{
		key: "devotional-minimal",
		name: "Poetic & Devotional",
		genreBadge: "Poetry & Reflection",
		tagline: '5×8" Pocket • Airy line spacing • Minimal titles',
		description: "Compact 5×8 digest format with airy line height and centered minimal titles.",
		trimSize: '5" × 8"',
		paperStock: "60# Cream",
		dropCaps: false,
		headingStyle: "minimal-centered",
		lineSpacing: 1.75,
		pageLayout: {
			showPageNumbers: true,
			pageNumberStyle: "numeric",
			pageNumberFormat: "dash-x-dash",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
];

export const JACKET_COLOR_PRESETS: JacketColorPreset[] = [
	{
		key: "navy-amber",
		name: "Midnight & Gold",
		tagline: "Navy jacket • Gold foil spine",
		frontBg: "linear-gradient(155deg, #071e32 0%, #0a3d62 60%, #051829 100%)",
		spineBg: "#06192a",
		spineText: "#fbbf24",
		accentHex: "#f59e0b",
		titleHex: "#ffffff",
		backTextHex: "#f8fafc",
	},
	{
		key: "emerald-gold",
		name: "Forest & Brass",
		tagline: "Emerald jacket • Warm brass spine",
		frontBg: "linear-gradient(160deg, #063729 0%, #064e3b 60%, #022c22 100%)",
		spineBg: "#03261d",
		spineText: "#fde68a",
		accentHex: "#fbbf24",
		titleHex: "#ecfdf5",
		backTextHex: "#ecfdf5",
	},
	{
		key: "obsidian",
		name: "Obsidian & Mustard",
		tagline: "Vibrant gold jacket • Jet-black spine",
		frontBg: "linear-gradient(180deg, #fcc409 0%, #f5b400 100%)",
		spineBg: "#111111",
		spineText: "#fcc409",
		accentHex: "#111111",
		titleHex: "#111111",
		backTextHex: "#141414",
	},
	{
		key: "terracotta-sand",
		name: "Terracotta & Ochre",
		tagline: "Warm clay sky • Deep umber spine",
		frontBg: "linear-gradient(180deg, #c94624 0%, #c94624 62%, #f2ae2e 62%, #f2ae2e 100%)",
		spineBg: "#7c240e",
		spineText: "#fde68a",
		accentHex: "#f2ae2e",
		titleHex: "#fef3c7",
		backTextHex: "#fef3c7",
	},
	{
		key: "royal-burgundy",
		name: "Burgundy & Parchment",
		tagline: "Crimson cloth • Antique gold spine",
		frontBg: "linear-gradient(160deg, #3b0d18 0%, #581324 58%, #2a0810 100%)",
		spineBg: "#24070e",
		spineText: "#fde68a",
		accentHex: "#f59e0b",
		titleHex: "#fef3c7",
		backTextHex: "#fef3c7",
	},
	{
		key: "teal-watercolor",
		name: "Storybook Aqua",
		tagline: "Turquoise wash • Deep teal spine",
		frontBg: "radial-gradient(circle at 50% 50%, #7ce8e6 0%, #24c6c6 62%, #139e9e 100%)",
		spineBg: "#0e7474",
		spineText: "#ffffff",
		accentHex: "#fef08a",
		titleHex: "#0f292e",
		backTextHex: "#0f292e",
	},
];


export type CoverThemeKey = "navy-amber" | "emerald-gold" | "obsidian" | "royal-burgundy" | "terracotta-sand";
export type CoverBackgroundKey = "none" | "royal-navy" | "botanical-saga" | "storybook-teal" | "desert-horizon" | "gothic-cathedral";
export type SpineDesignKey = "classic-solid" | "gold-ruled" | "contrast-black" | "split-band" | "minimal-foil";

export interface CoverBackgroundPreset {
	key: CoverBackgroundKey;
	name: string;
	category: string;
	frontImageUrl: string;
	backImageUrl: string;
	fallbackGradient: string;
}

export interface SpineDesignPreset {
	key: SpineDesignKey;
	name: string;
	description: string;
}

export const COVER_BACKGROUND_PRESETS: CoverBackgroundPreset[] = [
	{
		key: "none",
		name: "Pure Color Only",
		category: "Solid / Gradient",
		frontImageUrl: "",
		backImageUrl: "",
		fallbackGradient: "none",
	},
	{
		key: "royal-navy",
		name: "Royal Executive Plate",
		category: "Business",
		frontImageUrl: "/templates/covers/royal-navy-front.png",
		backImageUrl: "/templates/covers/royal-navy-back.png",
		fallbackGradient: "linear-gradient(155deg, #071e32 0%, #0a3d62 60%, #051829 100%)",
	},
	{
		key: "botanical-saga",
		name: "Botanical Portrait",
		category: "Novel & Memoir",
		frontImageUrl: "/templates/covers/literary-botanical-front.png",
		backImageUrl: "/templates/covers/literary-botanical-back.png",
		fallbackGradient: "linear-gradient(165deg, #2d5a43 0%, #1d3544 100%)",
	},
	{
		key: "storybook-teal",
		name: "Storybook Watercolor",
		category: "Children's",
		frontImageUrl: "/templates/covers/storybook-teal-front.png",
		backImageUrl: "/templates/covers/storybook-teal-back.png",
		fallbackGradient: "radial-gradient(circle at 50% 50%, #7ce8e6 0%, #139e9e 100%)",
	},
	{
		key: "desert-horizon",
		name: "Terracotta Horizon",
		category: "Literary",
		frontImageUrl: "/templates/covers/desert-horizon-front.png",
		backImageUrl: "/templates/covers/desert-horizon-back.png",
		fallbackGradient: "linear-gradient(180deg, #c94624 0%, #c94624 62%, #f2ae2e 62%, #f2ae2e 100%)",
	},
	{
		key: "gothic-cathedral",
		name: "Crimson & Gold Plaque",
		category: "Fantasy",
		frontImageUrl: "/templates/covers/gothic-plaque-front.png",
		backImageUrl: "/templates/covers/gothic-plaque-back.png",
		fallbackGradient: "radial-gradient(circle at 50% 36%, #e5b769 0%, #581324 100%)",
	},
];

export const SPINE_DESIGN_PRESETS: SpineDesignPreset[] = [
	{ key: "classic-solid", name: "Classic Matching", description: "Matches cover color seamlessly" },
	{ key: "contrast-black", name: "Jet-Black Contrast", description: "Bold dark spine with gold text" },
	{ key: "gold-ruled", name: "Gold-Ruled Heritage", description: "Top & bottom foil bands + crest" },
	{ key: "split-band", name: "Two-Tone Split", description: "Accent color block at lower spine" },
	{ key: "minimal-foil", name: "Minimalist Line", description: "Clean vertical rule & publisher mark" },
];

export interface CoverDesignState {
	selectedTemplateKey: string;
	zonesOverrides: {
		frontTitleAlign?: "top" | "center" | "bottom";
		frontTitleFont?: string;
		frontTitleSizePx?: number;
		frontTitleColor?: string;
		frontSubtitleSizePx?: number;
		frontSubtitleColor?: string;
		frontAuthorAlign?: "top" | "bottom";
		frontAuthorColor?: string;
		backBlurbTopPaddingPx?: number;
		backTextColor?: string;
		backAccentColor?: string;
		backTextBackdrop?: boolean;
		frontTextShadowPreset?: "none" | "soft" | "hard" | "outline" | "glow";
		frontTextShadowColor?: string;
		frontTextShadowBlur?: number;
		frontTextShadowOffsetX?: number;
		frontTextShadowOffsetY?: number;
		frontBackgroundOpacity?: number;
		frontBackgroundScale?: number;
		frontBackgroundPositionX?: number;
		frontBackgroundPositionY?: number;
		frontBackgroundBlur?: number;
		frontBackgroundBrightness?: number;
		frontBackgroundContrast?: number;
		frontBackgroundGrayscale?: number;
		backBackgroundOpacity?: number;
		backBackgroundScale?: number;
		backBackgroundPositionX?: number;
		backBackgroundPositionY?: number;
		backBackgroundBlur?: number;
		backBackgroundBrightness?: number;
		backBackgroundContrast?: number;
		backBackgroundGrayscale?: number;
		hideTemplateArt?: boolean;
	};
	titleOverride: string | null;
	subtitleOverride: string | null;
	authorOverride: string | null;
	customFrontBgUrl: string | null;
	customBackBgUrl: string | null;
	authorPhotoUrl: string | null;
	hookHeadline: string;
	isbnCode: string;
	imprintName: string;
	imprintLogo: string;
	overlayImages?: CoverOverlayImage[];
}

export const DEFAULT_COVER_DESIGN_STATE: CoverDesignState = {
	selectedTemplateKey: "corel-royal-navy",
	zonesOverrides: {},
	titleOverride: null,
	subtitleOverride: null,
	authorOverride: null,
	customFrontBgUrl: null,
	customBackBgUrl: null,
	authorPhotoUrl: null,
	hookHeadline: "",
	isbnCode: "978-1-958412-04-6",
	imprintName: "SIGNS DIGITALL PRESS",
	imprintLogo: "/digitally-logo.png",
	overlayImages: []
};

export const COMPANY_IMPRINT = {
	name: "SIGNS DIGITALL PRESS",
	logo: "/digitally-logo.png",
	tagline: "KDP & Bookstreo Edition"
} as const;

export interface CoverOverlayImage {
	id: string;
	src: string;
	originalSrc: string;
	xPercent: number;
	yPercent: number;
	widthPx: number;
	opacity: number;
	edgeBlur: number;
	bgTolerance: number;
	targetSide: "front" | "back"
}
export type InspectorTab = "ai-edit" | "typography" | "cover-studio" | "submissions";
