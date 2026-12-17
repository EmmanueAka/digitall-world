"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlignLeft, AlignJustify, Minus, Plus } from "lucide-react";
import { Chapter, TrimSize, TRIM_SIZE_OPTIONS } from "./types";
import { getPageGeometry } from "../../utils/pageDimension";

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

const LINE_HEIGHT_PX = 25;
const AVG_CHAR_WIDTH_PX = 7.4;

function paginateContent(
	text: string,
	contentWidthPx: number,
	firstPageContentHeight: number,
	otherPageContentHeight: number
): string[] {
	if (!text) return [""];

	const charsPerLine = Math.max(25, Math.floor(contentWidthPx / AVG_CHAR_WIDTH_PX));
	const maxLinesPage1 = Math.max(4, Math.floor(firstPageContentHeight / LINE_HEIGHT_PX));
	const maxLinesOther = Math.max(6, Math.floor(otherPageContentHeight / LINE_HEIGHT_PX));

	const pages: string[] = [];
	let currentChunk = "";
	let pageLimit = maxLinesPage1;

	const tokens = text.split(/(\s+)/);

	for (const token of tokens) {
		if (!token) continue;

		const candidate = currentChunk + token;
		const paragraphs = candidate.split("\n");
		const totalWrappedLines = paragraphs.reduce(
			(sum, p) => sum + Math.max(1, Math.ceil(p.length / charsPerLine)),
			0
		);

		if (totalWrappedLines > pageLimit && currentChunk.length > 0) {
			pages.push(currentChunk);
			currentChunk = token.replace(/^\n/, "");
			pageLimit = maxLinesOther;
		} else {
			currentChunk = candidate;
		}
	}

	pages.push(currentChunk);
	return pages;
}

export default function ManuscriptEditor({
	                                         bookTitle,
	                                         chapter,
	                                         trimSize,
	                                         estimatedPages,
	                                         dropCapsEnabled,
	                                         onToggleDropCaps,
	                                         onUpdateChapter,
	                                         onTrimSizeChange
                                         }: ManuscriptEditorProps) {
	const [isJustified, setIsJustified] = useState(true);
	const [zoom, setZoom] = useState(100);
	const pageRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
	const cardRefs = useRef<(HTMLElement | null)[]>([]);
	const deskRef = useRef<HTMLDivElement>(null);
	const pendingGlobalCaretRef = useRef<number | null>(null);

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
			paginateContent(
				chapter.content,
				printableWidth,
				page1BodyHeight,
				nextPagesBodyHeight
			),
		[chapter.content, printableWidth, page1BodyHeight, nextPagesBodyHeight]
	);

	useLayoutEffect(() => {
		const targetGlobalOffset = pendingGlobalCaretRef.current;
		if (targetGlobalOffset === null) return;
		pendingGlobalCaretRef.current = null;

		let accumulated = 0;
		for (let i = 0; i < pages.length; i++) {
			const pageLen = pages[i].length;
			if (targetGlobalOffset <= accumulated + pageLen || i === pages.length - 1) {
				const localOffset = Math.max(0, Math.min(pageLen, targetGlobalOffset - accumulated));
				const box = pageRefs.current[i];
				if (box) {
					box.focus({ preventScroll: true });
					box.setSelectionRange(localOffset, localOffset);
				}
				break;
			}
			accumulated += pageLen;
		}
	}, [pages]);

	const handlePageTextChange = (
		pageIndex: number,
		newPageValue: string,
		localSelectionStart: number
	) => {
		const charsBeforePage = pages
			.slice(0, pageIndex)
			.reduce((sum, p) => sum + p.length, 0);
		pendingGlobalCaretRef.current = charsBeforePage + localSelectionStart;

		const updatedPages = [...pages];
		updatedPages[pageIndex] = newPageValue;
		onUpdateChapter(chapter.id, { content: updatedPages.join("") });
	};

	const handlePageKeyDown = (
		e: React.KeyboardEvent<HTMLTextAreaElement>,
		pageIndex: number
	) => {
		const el = e.currentTarget;
		const { selectionStart, selectionEnd, value } = el;
		const hasSelection = selectionStart !== selectionEnd;

		// Seamless Backspace from start of Page N into end of Page N-1
		if (!hasSelection && e.key === "Backspace" && selectionStart === 0 && pageIndex > 0) {
			e.preventDefault();
			const charsBeforePage = pages
				.slice(0, pageIndex)
				.reduce((sum, p) => sum + p.length, 0);
			if (charsBeforePage > 0) {
				pendingGlobalCaretRef.current = charsBeforePage - 1;
				const fullText = pages.join("");
				const nextText =
					fullText.slice(0, charsBeforePage - 1) + fullText.slice(charsBeforePage);
				onUpdateChapter(chapter.id, { content: nextText });
			}
			return;
		}

		if (
			!hasSelection &&
			(e.key === "ArrowDown" || e.key === "ArrowRight") &&
			selectionStart === value.length &&
			pageIndex < pages.length - 1
		) {
			e.preventDefault();
			const nextBox = pageRefs.current[pageIndex + 1];
			if (nextBox) {
				nextBox.focus({ preventScroll: true });
				nextBox.setSelectionRange(0, 0);
				cardRefs.current[pageIndex + 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
			return;
		}

		if (
			!hasSelection &&
			(e.key === "ArrowUp" || e.key === "ArrowLeft") &&
			selectionStart === 0 &&
			pageIndex > 0
		) {
			e.preventDefault();
			const prevBox = pageRefs.current[pageIndex - 1];
			if (prevBox) {
				prevBox.focus({ preventScroll: true });
				const endPos = prevBox.value.length;
				prevBox.setSelectionRange(endPos, endPos);
				cardRefs.current[pageIndex - 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
			return;
		}

		if (e.key === "PageDown" && pageIndex < pages.length - 1) {
			e.preventDefault();
			const nextBox = pageRefs.current[pageIndex + 1];
			if (nextBox) {
				nextBox.focus({ preventScroll: true });
				nextBox.setSelectionRange(0, 0);
				cardRefs.current[pageIndex + 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
		} else if (e.key === "PageUp" && pageIndex > 0) {
			e.preventDefault();
			const prevBox = pageRefs.current[pageIndex - 1];
			if (prevBox) {
				prevBox.focus({ preventScroll: true });
				prevBox.setSelectionRange(0, 0);
				cardRefs.current[pageIndex - 1]?.scrollIntoView({
					behavior: "smooth",
					block: "nearest",
				});
			}
		}
	};
	return (
		<div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
			{/* Contextual Editor Toolbar */}
			<div className="shrink-0 z-20 bg-white border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-1.5">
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
					<select
						value={trimSize || '6" × 9"'}
						onChange={(e) => onTrimSizeChange?.(e.target.value as TrimSize)}
						aria-label="Select Book Trim Size"
						className="text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/70 border border-slate-200 px-2.5 py-1 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0a3d62]"
					>
						{TRIM_SIZE_OPTIONS.map((opt) => (
							<option key={opt.value} value={opt.value}>
								{opt.label}
							</option>
						))}
					</select>

					<span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded">
						Trim: {trimSize || '6" × 9"'} ({pageGeo.widthPx}×{pageGeo.heightPx}px)
					</span>
				</div>

				<div className="flex items-center gap-3 text-xs text-slate-500">
					<span className="tabular-nums">
						{pages.length} {pages.length === 1 ? "Page" : "Pages"} (Book Est.{" "}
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
					{pages.map((pageText, idx) => {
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

									<textarea
										ref={(el) => {
											pageRefs.current[idx] = el;
										}}
										value={pageText}
										onChange={(e) =>
											handlePageTextChange(
												idx,
												e.target.value,
												e.target.selectionStart ?? e.target.value.length
											)
										}
										onKeyDown={(e) => handlePageKeyDown(e, idx)}
										style={{
											height: `${bodyHeight}px`,
											lineHeight: `${LINE_HEIGHT_PX}px`,
										}}
										placeholder={
											isFirstPage
												? "Begin typing or upload a manuscript..."
												: ""
										}
										aria-label={`Page ${pageNumber} Editor`}
										className={`w-full overflow-hidden resize-none border-none p-0 bg-transparent focus:outline-none focus:ring-0 text-[15.5px] text-slate-800 font-serif whitespace-pre-wrap break-words ${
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
