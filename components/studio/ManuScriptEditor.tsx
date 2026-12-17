"use client";

import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {
	AlignLeft,
	AlignJustify,
	Bold,
	Italic,
	Minus,
	Plus,
	Redo2,
	Undo2,
} from "lucide-react";
import { Chapter, TrimSize, TRIM_SIZE_OPTIONS } from "./types";
import { getPageGeometry } from "@/utils/pageDimension";

import { BOOK_GOOGLE_FONTS, BookFontOption, fetchAllGoogleFonts, loadGoogleFont} from "@/utils/googleFonts";

interface ManuscriptEditorProps {
	bookTitle: string;
	chapter: Chapter;
	trimSize?: TrimSize;
	estimatedPages: number;
	dropCapsEnabled: boolean;
	onToggleDropCaps: () => void;
	onTrimSizeChange?: (size: TrimSize) => void;
	onUpdateChapter: (id: string, updates: Partial<Chapter>) => void;
}


function stripHtml(html: string): string {
	return html
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/div>|<\/p>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">");
}

function paginateRichContent(
	htmlContent: string,
	contentWidthPx: number,
	firstPageContentHeight: number,
	otherPageContentHeight: number,
	fontSizePx: number,
	lineHeightPx: number
): string[] {
	const plain = stripHtml(htmlContent);
	if (!plain.trim() && !htmlContent.includes("<")) return [htmlContent || ""];

	const avgCharWidth = fontSizePx * 0.48;
	const charsPerLine = Math.max(20, Math.floor(contentWidthPx / avgCharWidth));
	const maxLinesPage1 = Math.max(3, Math.floor(firstPageContentHeight / lineHeightPx));
	const maxLinesOther = Math.max(5, Math.floor(otherPageContentHeight / lineHeightPx));

	const tokens = htmlContent.split(/(<[^>]+>|\s+)/);
	const pages: string[] = [];
	let currentHtml = "";
	let pageLimit = maxLinesPage1;

	for (const token of tokens) {
		if (!token) continue;

		const candidateHtml = currentHtml + token;
		const candidatePlain = stripHtml(candidateHtml);
		const paragraphs = candidatePlain.split("\n");
		const totalWrappedLines = paragraphs.reduce(
			(sum, p) => sum + Math.max(1, Math.ceil(p.length / charsPerLine)),
			0
		);

		if (totalWrappedLines > pageLimit && stripHtml(currentHtml).trim().length > 0) {
			pages.push(currentHtml);
			currentHtml = token.replace(/^\n/, "");
			pageLimit = maxLinesOther;
		} else {
			currentHtml = candidateHtml;
		}
	}

	pages.push(currentHtml);
	return pages;
}

export default function ManuscriptEditor({
	                                         bookTitle,
	                                         chapter,
	                                         trimSize,
	                                         estimatedPages,
	                                         dropCapsEnabled,
	                                         onToggleDropCaps,
	                                         onTrimSizeChange,
	                                         onUpdateChapter,
                                         }: ManuscriptEditorProps) {
	const [isJustified, setIsJustified] = useState(true);
	const [zoom, setZoom] = useState(100);
	const [fontSize, setFontSize] = useState(15.5);

	const [undoStack, setUndoStack] = useState<string[]>([]);
	const [redoStack, setRedoStack] = useState<string[]>([]);
	const activePageIdxRef = useRef<number>(0);

	const [fontOptions, setFontOptions] = useState<BookFontOption[]>(BOOK_GOOGLE_FONTS)
	const [selectedFontName, setSelectedFontName] = useState<string>("Lora")

	const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
	const cardRefs = useRef<(HTMLElement | null)[]>([]);
	const deskRef = useRef<HTMLDivElement>(null);

	const lineHeightPx = Math.round(fontSize * 1.62);
	const pageGeo = useMemo(() => getPageGeometry(trimSize), [trimSize]);

	const printableWidth = pageGeo.widthPx - pageGeo.marginX * 2;
	const headerFooterReserve = 76;
	const titleBlockReserve = 72;

	const page1BodyHeight = Math.max(
		120,
		pageGeo.contentHeightPx - headerFooterReserve - titleBlockReserve
	);
	const nextPagesBodyHeight = Math.max(
		160,
		pageGeo.contentHeightPx - headerFooterReserve
	);

	const pages = useMemo(
		() =>
			paginateRichContent(
				chapter.content,
				printableWidth,
				page1BodyHeight,
				nextPagesBodyHeight,
				fontSize,
				lineHeightPx
			),
		[chapter.content, printableWidth, page1BodyHeight, nextPagesBodyHeight, fontSize, lineHeightPx]
	);

	useEffect(() => {
		loadGoogleFont("Lora")
		fetchAllGoogleFonts().then((list) => setFontOptions(list));
	}, []);

	const activeFontObje = useMemo(
		() => fontOptions.find((f) => f.name === selectedFontName) || fontOptions[0],
		[fontOptions, selectedFontName]
	);

	const handleFontChange = (fontName: string) => {
		loadGoogleFont(fontName);
		setSelectedFontName(fontName);
	}

	useLayoutEffect(() => {
		pages.forEach((pageHtml, idx) => {
			const el = pageRefs.current[idx];
			if (el && document.activeElement !== el && el.innerHTML !== pageHtml) {
				el.innerHTML = pageHtml;
			}
		});
	}, [pages]);

	const pushHistoryAndUpdate = (nextContent: string) => {
		setUndoStack((prev) => [...prev.slice(-49), chapter.content]);
		setRedoStack([]);
		onUpdateChapter(chapter.id, { content: nextContent });
	};

	const handleUndo = () => {
		if (undoStack.length === 0) return;
		const previousContent = undoStack[undoStack.length - 1];
		setUndoStack((prev) => prev.slice(0, -1));
		setRedoStack((prev) => [...prev, chapter.content]);
		onUpdateChapter(chapter.id, { content: previousContent });
	};

	const handleRedo = () => {
		if (redoStack.length === 0) return;
		const nextContent = redoStack[redoStack.length - 1];
		setRedoStack((prev) => prev.slice(0, -1));
		setUndoStack((prev) => [...prev, chapter.content]);
		onUpdateChapter(chapter.id, { content: nextContent });
	};

	const handlePageHtmlChange = (pageIndex: number, newHtml: string) => {
		activePageIdxRef.current = pageIndex;
		const updatedPages = [...pages];
		updatedPages[pageIndex] = newHtml;
		pushHistoryAndUpdate(updatedPages.join(" "));
	};

	const applyRichFormat = (command: "bold" | "italic") => {
		const pageIdx = activePageIdxRef.current;
		const el = pageRefs.current[pageIdx];
		if (!el) return;

		el.focus({ preventScroll: true });
		document.execCommand(command, false);
		handlePageHtmlChange(pageIdx, el.innerHTML);
	};

	const handlePageKeyDown = (
		e: React.KeyboardEvent<HTMLDivElement>,
		pageIndex: number
	) => {
		const mod = e.metaKey || e.ctrlKey;

		if (mod && e.key.toLowerCase() === "z") {
			e.preventDefault();
			if (e.shiftKey) handleRedo();
			else handleUndo();
			return;
		}
		if (mod && e.key.toLowerCase() === "y") {
			e.preventDefault();
			handleRedo();
			return;
		}
		if (mod && e.key.toLowerCase() === "b") {
			e.preventDefault();
			applyRichFormat("bold");
			return;
		}
		if (mod && e.key.toLowerCase() === "i") {
			e.preventDefault();
			applyRichFormat("italic");
			return;
		}

		if (e.key === "PageDown" && pageIndex < pages.length - 1) {
			e.preventDefault();
			const nextBox = pageRefs.current[pageIndex + 1];
			if (nextBox) {
				activePageIdxRef.current = pageIndex + 1;
				nextBox.focus({ preventScroll: true });
				cardRefs.current[pageIndex + 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
		} else if (e.key === "PageUp" && pageIndex > 0) {
			e.preventDefault();
			const prevBox = pageRefs.current[pageIndex - 1];
			if (prevBox) {
				activePageIdxRef.current = pageIndex - 1;
				prevBox.focus({ preventScroll: true });
				cardRefs.current[pageIndex - 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
		}
	}
	return (
		<div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
			{/* Rich Formatting & Layout Toolbar */}
			<div className="shrink-0 z-20 bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-1">
					<button
						type="button"
						onClick={handleUndo}
						disabled={undoStack.length === 0}
						title="Undo (Ctrl+Z)"
						aria-label="Undo"
						className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
					>
						<Undo2 className="w-4 h-4" />
					</button>
					<button
						type="button"
						onClick={handleRedo}
						disabled={redoStack.length === 0}
						title="Redo (Ctrl+Y)"
						aria-label="Redo"
						className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
					>
						<Redo2 className="w-4 h-4" />
					</button>

					<span className="h-4 w-px bg-slate-200 mx-1" />

					<select
						value={selectedFontName}
						onChange={(e) => handleFontChange(e.target.value)}
						aria-label="Font Family"
						className="text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0a3d62]"
					>
						{(["Book Serif", "Modern Sans", "Classic Display", "Monospace"] as const).map(
							(category) => {
								const group = fontOptions.filter((f) => f.category === category);
								if(group.length === 0) return null;
								return (
									<optgroup key={category} label={category}>
										{group.map((f) => (
											<option key={f.name} value={f.name}>
												{f.name}
											</option>
										))}
									</optgroup>
								)
							}
						)}
					</select>

					<div className="flex items-center border border-slate-200 rounded bg-slate-50">
						<button
							type="button"
							onClick={() => setFontSize((s) => Math.max(12, +(s - 0.5).toFixed(1)))}
							title="Decrease Font Size"
							aria-label="Decrease Font Size"
							className="p-1 text-slate-600 hover:bg-slate-200/60 rounded-l"
						>
							<Minus className="w-3 h-3" />
						</button>
						<span className="text-[11px] font-semibold text-slate-700 px-1.5 tabular-nums">
							{fontSize}px
						</span>
						<button
							type="button"
							onClick={() => setFontSize((s) => Math.min(22, +(s + 0.5).toFixed(1)))}
							title="Increase Font Size"
							aria-label="Increase Font Size"
							className="p-1 text-slate-600 hover:bg-slate-200/60 rounded-r"
						>
							<Plus className="w-3 h-3" />
						</button>
					</div>

					<span className="h-4 w-px bg-slate-200 mx-1" />

					<button
						type="button"
						onMouseDown={(e) => {
							e.preventDefault();
							applyRichFormat("bold");
						}}
						title="Bold (Ctrl+B)"
						aria-label="Bold"
						className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
					>
						<Bold className="w-4 h-4" />
					</button>
					<button
						type="button"
						onMouseDown={(e) => {
							e.preventDefault();
							applyRichFormat("italic");
						}}
						title="Italic (Ctrl+I)"
						aria-label="Italic"
						className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
					>
						<Italic className="w-4 h-4" />
					</button>


					<span className="h-4 w-px bg-slate-200 mx-1" />

					<button
						type="button"
						onClick={() => setIsJustified(false)}
						aria-label="Align Left"
						className={`p-1.5 rounded ${
							!isJustified
								? "bg-[#f4fafe] text-[#0a3d62]"
								: "text-slate-500 hover:bg-slate-100"
						}`}
					>
						<AlignLeft className="w-4 h-4" />
					</button>
					<button
						type="button"
						onClick={() => setIsJustified(true)}
						aria-label="Justify Text"
						className={`p-1.5 rounded ${
							isJustified
								? "bg-[#f4fafe] text-[#0a3d62]"
								: "text-slate-500 hover:bg-slate-100"
						}`}
					>
						<AlignJustify className="w-4 h-4" />
					</button>

					<span className="h-4 w-px bg-slate-200 mx-1" />

					<button
						type="button"
						onClick={onToggleDropCaps}
						className={`px-2 py-1 rounded text-xs font-medium border transition ${
							dropCapsEnabled
								? "bg-[#f4fafe] text-[#0a3d62] border-[#0a3d62]/30"
								: "bg-white text-slate-600 border-slate-200"
						}`}
					>
						Drop Cap: {dropCapsEnabled ? "On" : "Off"}
					</button>

					<select
						value={trimSize || '6" × 9"'}
						onChange={(e) => onTrimSizeChange?.(e.target.value as TrimSize)}
						aria-label="Select Book Trim Size"
						className="text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/70 border border-slate-200 px-2 py-1 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0a3d62]"
					>
						{TRIM_SIZE_OPTIONS.map((opt) => (
							<option key={opt.value} value={opt.value}>
								{opt.label}
							</option>
						))}
					</select>
				</div>

				<div className="flex items-center gap-2.5 text-xs text-slate-500">
					<span className="tabular-nums">
						{pages.length} {pages.length === 1 ? "Page" : "Pages"} (Est.{" "}
						{estimatedPages})
					</span>
					<span className="h-4 w-px bg-slate-200" />
					<div className="flex items-center gap-1">
						<button
							type="button"
							onClick={() => setZoom((z) => Math.max(70, z - 10))}
							aria-label="Zoom out"
							className="p-1 rounded hover:bg-slate-100"
						>
							<Minus className="w-3.5 h-3.5" />
						</button>
						<span className="font-medium text-slate-700 w-9 text-center tabular-nums">
							{zoom}%
						</span>
						<button
							type="button"
							onClick={() => setZoom((z) => Math.min(130, z + 10))}
							aria-label="Zoom in"
							className="p-1 rounded hover:bg-slate-100"
						>
							<Plus className="w-3.5 h-3.5" />
						</button>
					</div>
				</div>
			</div>
			{/* Isolated Scrollable Page Desk */}
			<div
				ref={deskRef}
				className="flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain p-8 bg-slate-200/75"
			>
				<div
					style={{
						transform: `scale(${zoom / 100})`,
						transformOrigin: "top center",
					}}
					className="flex flex-col items-center gap-7 pb-16"
				>
					{pages.map((pageHtml, idx) => {
						const pageNumber = idx + 1;
						const isFirstPage = idx === 0;
						const bodyHeight = isFirstPage
							? page1BodyHeight
							: nextPagesBodyHeight;

						return (
							<article
								key={pageNumber}
								ref={(el) => {
									cardRefs.current[idx] = el;
								}}
								style={{
									width: `${pageGeo.widthPx}px`,
									height: `${pageGeo.heightPx}px`,
									padding: `${pageGeo.marginY}px ${pageGeo.marginX}px`,
								}}
								className="shrink-0 bg-white border border-slate-300/90 shadow-md rounded-[3px] flex flex-col justify-between overflow-hidden"
							>
								<div className="flex flex-col">
									<div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-4 text-[11px] text-slate-400 uppercase tracking-widest">
										<span className="truncate max-w-[48%]">{chapter.title}</span>
										<span className="truncate max-w-[48%]">{bookTitle}</span>
									</div>

									{isFirstPage && (
										<header className="flex flex-col gap-0.5 mb-3">
											<p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
												{chapter.subtitle}
											</p>
											<input
												type="text"
												value={chapter.title}
												onChange={(e) =>
													onUpdateChapter(chapter.id, {
														title: e.target.value,
													})
												}
												className="text-xl font-bold text-slate-900 bg-transparent border-none p-0 focus:outline-none focus:ring-0"
											/>
										</header>
									)}

									<div
										ref={(el) => {
											pageRefs.current[idx] = el;
											if (el && !el.innerHTML && pageHtml) {
												el.innerHTML = pageHtml;
											}
										}}
										contentEditable
										suppressContentEditableWarning
										role="textbox"
										aria-multiline="true"
										aria-label={`Page ${pageNumber} Editor`}
										onFocus={() => {
											activePageIdxRef.current = idx;
										}}
										onInput={(e) =>
											handlePageHtmlChange(idx, e.currentTarget.innerHTML)
										}
										onKeyDown={(e) => handlePageKeyDown(e, idx)}
										style={{
											height: `${bodyHeight}px`,
											fontSize: `${fontSize}px`,
											lineHeight: `${lineHeightPx}px`,
											fontFamily: activeFontObje.cssFamily,
										}}
										data-placeholder={
											isFirstPage
												? "Begin typing or upload a manuscript..."
												: ""
										}
										className={`w-full overflow-hidden outline-none text-slate-800 whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 ${
											isJustified ? "text-justify" : "text-left"
										} ${
											isFirstPage && dropCapsEnabled
												? "first-letter:text-4xl first-letter:font-bold first-letter:text-[#0a3d62] first-letter:mr-1"
												: ""
										}`}
									/>
								</div>

								<footer className="pt-2 border-t border-slate-100 text-center text-xs text-slate-400 tabular-nums">
									{pageNumber}
								</footer>
							</article>
						);
					})}
				</div>
			</div>
		</div>
	);
}
