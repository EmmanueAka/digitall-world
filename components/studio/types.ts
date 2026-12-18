export type WorkspaceMode = "edit" | "cover" | "preview";
export type InspectorTab = "ai-edit" | "typography" | "cover-studio";
export type PaperStock = "60# Cream" | "50# White";
export type CoverThemeKey = "navy-amber" | "emerald-gold" | "obsidian";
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

export type HeadingStyleKey =
	| "classic-serif"
	| "modern-editorial"
	| "minimal-centered"
	| "ornamental-chapter";

export type BookTemplateKey =
	| "literary-novel"
	| "executive-nonfiction"
	| "academic-textbook"
	| "devotional-memoir";

export interface Chapter {
	id: string;
	title: string;
	subtitle: string;
	pageStart: number;
	content: string;
}

export interface AISuggestion {
	id: string;
	category: "Style & Clarity" | "Typography" | "Pacing";
	page: number;
	original: string;
	replacement: string;
	reason: string;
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
		tagline: "5.25×8\" • Drop caps • Centered page numbers",
		trimSize: '5.25" × 8"',
		paperStock: "60# Cream",
		dropCaps: true,
		headingStyle: "classic-serif",
		pageLayout: {
			pageNumberStyle: "numeric",
			pageNumberFormat: "number-only",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "executive-nonfiction",
		name: "Executive Non-Fiction",
		tagline: "6×9\" Trade • Modern header • Running title",
		trimSize: '6" × 9"',
		paperStock: "50# White",
		dropCaps: false,
		headingStyle: "modern-editorial",
		pageLayout: {
			pageNumberStyle: "numeric",
			pageNumberFormat: "page-x",
			pageNumberPosition: "header-right",
			hideNumberOnFirstPage: true,
		},
	},
	{
		key: "academic-textbook",
		name: "Academic & Technical Manual",
		tagline: "7×10\" • Clean layout • Page X of Y footer",
		trimSize: '7" × 10"',
		paperStock: "50# White",
		dropCaps: false,
		headingStyle: "minimal-centered",
		pageLayout: {
			pageNumberStyle: "numeric",
			pageNumberFormat: "page-x-of-y",
			pageNumberPosition: "footer-right",
			hideNumberOnFirstPage: false,
		},
	},
	{
		key: "devotional-memoir",
		name: "Devotional & Memoir",
		tagline: "5.5×8.5\" • Ornamental title • Roman numerals option",
		trimSize: '5.5" × 8.5"',
		paperStock: "60# Cream",
		dropCaps: true,
		headingStyle: "ornamental-chapter",
		pageLayout: {
			pageNumberStyle: "numeric",
			pageNumberFormat: "dash-x-dash",
			pageNumberPosition: "footer-center",
			hideNumberOnFirstPage: true,
		},
	},
];