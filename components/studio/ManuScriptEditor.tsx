"use client";

import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {
    AlignLeft,
    AlignJustify,
    AlignCenter,
    AlignRight,
    Bold,
    ImagePlus,
    FileSpreadsheet,
    Italic,
    Minus,
    Plus,
    ChevronDown,
    Redo2,
    Undo2,
    List,
    ListOrdered,
    Strikethrough,
    Underline,
    Indent,
    Outdent,
    Table,
} from "lucide-react";
import {
    Chapter,
    TrimSize,
    TRIM_SIZE_OPTIONS,
    PageLayoutConfig,
    PageNumberFormat,
    PageNumberPosition,
    PageNumberStyle,
    HeadingStyleKey, AISuggestion
} from "./types";
import {getPageGeometry} from "@/utils/pageDimension";
import {
    BOOK_GOOGLE_FONTS,
    BookFontOption,
    fetchAllGoogleFonts,
    loadGoogleFont,
} from "@/utils/googleFonts";
import {storeMediaAsset} from "@/utils/mediaStore";
import {formatPageNumber} from "@/utils/pageNumbering";
import {paginateHtmlByDom} from "@/utils/bookPaginator";
import {
    applyParagraphPresetToAllBody,
    applyParagraphPresetToPage,
    ParagraphStyleKey,
    PARAGRAPH_STYLE_PRESETS
} from "@/utils/paragraphStyles";

import {applyHeadingStyleToAllChapters, buildChapterOpeningHtml} from "@/utils/chapterHeadingStyles";
import {
    applyDropCapToAllChapters,
    applyDropCapToSelection,
    DROP_CAP_PRESETS,
    DropCapStyleKey
} from "@/utils/dropCapStyles";
import {runInstantLiveChecks} from "@/utils/liveEditorialChecker";

export interface ManuscriptEditorProps {
    bookTitle: string;
    chapter: Chapter;
    trimSize?: TrimSize;
    estimatedPages: number;
    dropCapsEnabled: boolean;
    headingStyle?: HeadingStyleKey;
    lineSpacing?: number;
    onLineSpacingChange?: (spacing: number) => void;
    pageLayout?: PageLayoutConfig;
    onUpdatePageLayout?: (updates: Partial<PageLayoutConfig>) => void;
    onToggleDropCaps: () => void;
    onTrimSizeChange?: (size: TrimSize) => void;
    onUpdateChapter: (id: string, updates: Partial<Chapter>) => void;
    suggestions?: AISuggestion[];
    onAcceptSuggestion?: (suggestion: AISuggestion) => void;
    onDismissSuggestion?: (id: string) => void
}

export interface ManuscriptEditorHandle {
    insertDesignBlock: (
        blockType: "chapter" | "act-scene" | "article-lead" | "ornament-divider" | "pull-quote"
    ) => void;
    insertFrontMatterBlock: (htmlSnippet: string) => void
    scrollToText: (searchText: string, fallbackPage?: number) => void;
}

type RichCommand =
    | "bold"
    | "italic"
    | "underline"
    | "strikeThrough"
    | "justifyLeft"
    | "justifyCenter"
    | "justifyRight"
    | "justifyFull"
    | "insertUnorderedList"
    | "insertOrderedList"
    | "indent"
    | "outdent";

type FormatTarget = "body" | "header" | "footer" | "pageNumber";

const BASE_FONT_SIZE = 15.5;

interface CrossPageRange {
    startOffset: number;
    endOffset: number;
}

const ManuscriptEditor = React.forwardRef<ManuscriptEditorHandle, ManuscriptEditorProps>(
    function ManuscriptEditor({
                                  bookTitle,
                                  chapter,
                                  trimSize,
                                  estimatedPages,
                                  dropCapsEnabled,
                                  pageLayout,
                                  suggestions = [],
                                  onAcceptSuggestion,
                                  onDismissSuggestion,
                                  onUpdatePageLayout,
                                  onTrimSizeChange,
                                  onUpdateChapter,
                                  headingStyle = "classic-serif",
                                  lineSpacing = 1.62,
                                  onLineSpacingChange
                              }, editorRef) {
        const [zoom, setZoom] = useState(100);
        const [fontSize, setFontSize] = useState(BASE_FONT_SIZE);

        const [undoStack, setUndoStack] = useState<string[]>([]);
        const [redoStack, setRedoStack] = useState<string[]>([]);
        const activePageIdxRef = useRef<number>(0);
        const pendingCaretOffsetRef = useRef<number | null>(null);
        const pendingGlobalRangeRef = useRef<CrossPageRange | null>(null);
        const crossPageSelectionRef = useRef<CrossPageRange | null>(null);
        const pendingContentRef = useRef<string | null>(null);
        const pendingPageHtmlRef = useRef(new Map<number, string>());

        const [applyParaToAll, setApplyParaToAll] = useState(false)
        const [isParaMenuOpen, setIsParaMenuOpen] = useState(false);
        const paraDropDownRef = useRef<HTMLDivElement>(null)

        const [isDropCapMenuOpen, setIsDropCapMenuOpen] = useState(false);
        const dropCapDropDownRef = useRef<HTMLDivElement>(null);
        const [applyDropCapToAll, setApplyDropCapToAll] = useState(true);
        const [activeDropCapStyle, setActiveDropCapStyle] = useState<DropCapStyleKey>("none")

        const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
        const formatDropdownRef = useRef<HTMLDivElement>(null);
        const [activeFormats, setActiveFormats] = useState<{
            bold: boolean;
            italic: boolean;
            underline: boolean;
            strikeThrough: boolean;
            listType: "ul" | "ol" | null;
            align: "left" | "center" | "right" | "justify";
        }>({
            bold: false,
            italic: false,
            underline: false,
            strikeThrough: false,
            listType: null,
            align: "justify"
        })


        const [liveSuggestions, setLiveSuggestions] = useState<AISuggestion[]>([])
        const [ignoredLiveIds, setIgnoredLiveIds] = useState<Set<string>>(new Set())
        const activeHighlightRangesRef = useRef<Array<{ range: Range; suggestion: AISuggestion }>>([]);
        const [activeInlinePopover, setActiveInlinePopover] = useState<{
            suggestion: AISuggestion;
            top: number;
            left: number;
        } | null>(null)


        const reflowTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
        const liveCheckTimeOutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
        const reflowFromPageRef = useRef<number>(0);
        const lastUndoTimestampRef = useRef<number>(0)
        const chapterIdRef = useRef(chapter.id);

        const updateChapterRef = useRef(onUpdateChapter);
        useEffect(() => {
            chapterIdRef.current = chapter.id;
            updateChapterRef.current = onUpdateChapter;
        }, [chapter.id, onUpdateChapter]);

        const [fontOptions, setFontOptions] = useState<BookFontOption[]>(BOOK_GOOGLE_FONTS);
        const [selectedFontName, setSelectedFontName] = useState<string>("Lora");
        const [formatTarget, setFormatTarget] = useState<FormatTarget>("body");

        const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
        const cardRefs = useRef<(HTMLElement | null)[]>([]);
        const deskRef = useRef<HTMLDivElement>(null);
        const firstPageHeaderRef = useRef<HTMLElement>(null);

        const [showHeaderFooterBar, setShowHeaderFooterBar] = useState(false)

        const selectedImgElRef = useRef<HTMLImageElement | null>(null);
        const [isTableMenuOpen, setIsTableMenuOpen] = useState(false);
        const [tableHover, setTableHover] = useState<{ rows: number; cols: number }>({rows: 3, cols: 3,})
        const [selectedTable, setSelectedTable] = useState<{ pageIdx: number; top: number; left: number } | null>(null)
        const [selectedImage, setSelectedImage] = useState<{
            pageIdx: number;
            top: number;
            left: number;
        } | null>(null);


        const [isFontMenuOpen, setIsFontMenuOpen] = useState(false)
        const [fontSearch, setFontSearch] = useState("")
        const fontDropdownRef = useRef<HTMLDivElement>(null)

        const [isSizeMenuOpen, setIsSizeMenuOpen] = useState(false)
        const sizeDropdownRef = useRef<HTMLDivElement>(null)

        const replaceImageInputRef = useRef<HTMLInputElement>(null);
        const imageInputRef = useRef<HTMLInputElement>(null);
        const pageGeo = useMemo(() => getPageGeometry(trimSize), [trimSize]);
        const printableWidth = pageGeo.widthPx - pageGeo.marginX * 2;
        const headerFooterReserve = 82;
        const [firstPageHeaderHeight, setFirstPageHeaderHeight] = useState(0);

        const tableDropDownRef = useRef<HTMLDivElement>(null)
        const selectedTableCellRef = useRef<HTMLTableCellElement | null>(null)

        const computedLineHeight = Math.round(BASE_FONT_SIZE * lineSpacing);

        const getGlobalCaretOffset = (pageIdx: number): number | null => {
            const selection = window.getSelection();
            const currentEl = pageRefs.current[pageIdx];
            if (!selection || selection.rangeCount === 0 || !currentEl) return null;

            const range = selection.getRangeAt(0);
            if (!currentEl.contains(range.startContainer)) return null;

            const preCaretRange = range.cloneRange();
            preCaretRange.selectNodeContents(currentEl);
            preCaretRange.setEnd(range.startContainer, range.startOffset);
            let offset = preCaretRange.toString().length;
            for (let i = 0; i < pageIdx; i++) {
                offset += pageRefs.current[i]?.textContent?.length ?? 0;
            }
            return offset;
        };

        const getPositionWithinPage = useCallback((
            element: HTMLElement,
            targetOffset: number
        ): { node: Node; offset: number } => {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            let current = walker.nextNode();
            let remaining = targetOffset;
            let lastTextNode: Node | null = null;
            while (current) {
                lastTextNode = current;
                const length = current.textContent?.length ?? 0;
                if (remaining <= length) return {node: current, offset: remaining};
                remaining -= length;
                current = walker.nextNode();
            }
            if (lastTextNode) {
                return {
                    node: lastTextNode,
                    offset: lastTextNode.textContent?.length ?? 0,
                };
            }
            return {node: element, offset: 0};
        }, []);

        const getPositionAtGlobalOffset = useCallback((
            targetOffset: number
        ): { pageIndex: number; node: Node; offset: number } | null => {
            let remaining = Math.max(0, targetOffset);
            let lastPageIndex = -1;
            for (let i = pageRefs.current.length - 1; i >= 0; i--) {
                if (pageRefs.current[i]) {
                    lastPageIndex = i;
                    break;
                }
            }
            if (lastPageIndex < 0) return null;
            for (let i = 0; i < pageRefs.current.length; i++) {
                const element = pageRefs.current[i];
                if (!element) continue;
                const pageTextLength = element.textContent?.length ?? 0;
                if (remaining < pageTextLength || i === lastPageIndex) {
                    const position = getPositionWithinPage(element, remaining);
                    return {pageIndex: i, ...position};
                }
                remaining -= pageTextLength;
            }
            const lastPage = pageRefs.current[lastPageIndex];
            if (!lastPage) return null;
            const position = getPositionWithinPage(lastPage, lastPage.textContent?.length ?? 0);
            return {pageIndex: lastPageIndex, ...position};
        }, [getPositionWithinPage]);

        // Handle for apply paragraph
        const handleApplyParagraphPreset = (presetKey: ParagraphStyleKey) => {
            if (applyParaToAll) {
                const updatedHtml = applyParagraphPresetToAllBody(chapter.content, presetKey);
                pushHistoryAndUpdate(updatedHtml)
                return;

            }
            const pageIdx = activePageIdxRef.current;
            const el = pageRefs.current[pageIdx];
            if (!el) return;

            if (applyParagraphPresetToPage(el, presetKey)) {
                pendingContentRef.current = pageRefs.current
                    .map((page, idx) => (idx === pageIdx ? el.innerHTML : page?.innerHTML ?? ""))
                    .join("")
                commitPendingContent();
            }
        }
        const handleApplyDropCap = (styleKey: DropCapStyleKey) => {
            setActiveDropCapStyle(styleKey);

            if (applyDropCapToAll) {
                const updatedHtml = applyDropCapToAllChapters(chapter.content, styleKey)
                pushHistoryAndUpdate(updatedHtml);
                return;
            }
            const pageIdx = activePageIdxRef.current;
            const el = pageRefs.current[pageIdx];
            if (!el) return;

            if (applyDropCapToSelection(el, styleKey)) {
                pendingContentRef.current = pageRefs.current
                    .map((page, idx) => (idx === pageIdx ? el.innerHTML : page?.innerHTML ?? ""))
                    .join("");
                commitPendingContent();
            }
        }

        const restoreGlobalCaretOffset = useCallback((targetOffset: number) => {
            const position = getPositionAtGlobalOffset(targetOffset);
            if (!position) return;
            const element = pageRefs.current[position.pageIndex];
            element?.focus({preventScroll: true});
            activePageIdxRef.current = position.pageIndex;
            const range = document.createRange();
            range.setStart(position.node, position.offset);
            range.collapse(true);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            cardRefs.current[position.pageIndex]?.scrollIntoView({
                behavior: 'smooth',
                block: "nearest",
            })
        }, [getPositionAtGlobalOffset]);

        const restoreGlobalSelection = useCallback(({startOffset, endOffset}: CrossPageRange) => {
            const start = getPositionAtGlobalOffset(startOffset);
            const end = getPositionAtGlobalOffset(endOffset);
            if (!start || !end) return;
            pageRefs.current[end.pageIndex]?.focus({preventScroll: true});
            const range = document.createRange();
            range.setStart(start.node, start.offset);
            range.setEnd(end.node, end.offset);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            activePageIdxRef.current = end.pageIndex;
        }, [getPositionAtGlobalOffset]);

        const getTextLineRects = (element: HTMLElement) => {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            const lines: Array<{ top: number; bottom: number; left: number; right: number }> = [];
            let node = walker.nextNode();
            while (node) {
                const range = document.createRange();
                range.selectNodeContents(node);
                for (const rect of Array.from(range.getClientRects())) {
                    if (rect.height === 0 || rect.width === 0) continue;
                    const line = lines.find((candidate) => Math.abs(candidate.top - rect.top) < 2);
                    if (line) {
                        line.top = Math.min(line.top, rect.top);
                        line.bottom = Math.max(line.bottom, rect.bottom);
                        line.left = Math.min(line.left, rect.left);
                        line.right = Math.max(line.right, rect.right);
                    } else {
                        lines.push({
                            top: rect.top,
                            bottom: rect.bottom,
                            left: rect.left,
                            right: rect.right,
                        });
                    }
                }
                node = walker.nextNode();
            }
            return lines.sort((first, second) => first.top - second.top || first.left - second.left);
        };

        React.useImperativeHandle(editorRef, () => ({
            insertFrontMatterBlock: (htmlSnippet: string) => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(`<div>${chapter.content}</div>`, "text/html")
                const root = doc.body.firstElementChild;
                if (!root) return

                const temp = doc.createElement("div");
                temp.innerHTML = htmlSnippet;

                const tocEl = root.querySelector("[data-toc-block='true']");
                const firstChapterEl = root.querySelector("h1, [data-chapter-heading='true']");
                const anchor = tocEl || firstChapterEl || root.firstChild;

                Array.from(temp.childNodes).forEach((node) => {
                    if (anchor) root.insertBefore(node, anchor);
                    else root.appendChild(node);
                });
                pushHistoryAndUpdate(root.innerHTML);
            },
            insertDesignBlock: (blockType) => {
                const pageIdx = activePageIdxRef.current;
                const el = pageRefs.current[pageIdx];
                if (!el) return;

                el.focus({preventScroll: true});

                const snippets: Record<typeof blockType, string> = {
                    chapter: `${buildChapterOpeningHtml(
                        headingStyle,
                        "Chapter Subtitle • Part I",
                        "Chapter Title"
                    )}<p>Begin your chapter narrative here...</p>`,
                    "act-scene": `${buildChapterOpeningHtml(
                        headingStyle,
                        "ACT I • SCENE 1",
                        "The Opening Encounter"
                    )}<p style="text-align:center;font-style:italic;color:#475569;margin-bottom:14px;">[Setting: Describe the stage, lighting, and atmosphere]</p><p><strong>CHARACTER:</strong> Dialogue begins here...</p>`,
                    "article-lead": `${buildChapterOpeningHtml(
                        headingStyle,
                        "Feature Essay • Editorial",
                        "Article Headline"
                    )}<p style="font-size:1.06em;color:#334155;font-style:italic;border-left:3px solid #d97706;padding-left:12px;margin-bottom:14px;">Sub-heading deck: Write a compelling summary lead paragraph that frames the article.</p><p>Body copy starts here...</p>`,
                    "ornament-divider": `<div style="text-align:center;color:#b45309;letter-spacing:0.35em;margin:18px 0;user-select:none;">✦ &nbsp; ✦ &nbsp; ✦</div><p><br></p>`,
                    "pull-quote": `<blockquote style="margin:16px 12px;padding:10px 16px;border-left:3px solid #0a3d62;background:#f8fafc;font-style:italic;color:#1e293b;">“Insert a memorable quote, scripture, or key takeaway here.”</blockquote><p><br></p>`,
                };

                document.execCommand("insertHTML", false, snippets[blockType]);
                handlePageHtmlChange(pageIdx, el.innerHTML);
            },
            scrollToText: (searchText: string, fallbackPage = 1) => {
                const cleanTarget = searchText.trim();
                let matchedPageIdx = -1;

                if (cleanTarget) {
                    matchedPageIdx = pageRefs.current.findIndex((el) => (el?.textContent || "").includes(cleanTarget)
                    );
                }

                if (matchedPageIdx < 0) {
                    matchedPageIdx = Math.max(0, Math.min(pageRefs.current.length - 1, fallbackPage - 1)
                    );
                }

                const targetCard = cardRefs.current[matchedPageIdx];
                const targetPageEl = pageRefs.current[matchedPageIdx];
                if (!targetCard || !targetPageEl) return;

                activePageIdxRef.current = matchedPageIdx;
                targetCard.scrollIntoView({behavior: "smooth", block: "center"})

                if (cleanTarget) {
                    const walker = document.createTreeWalker(targetPageEl, NodeFilter.SHOW_TEXT);
                    let node = walker.nextNode() as Text | null;
                    while (node) {
                        const val = node.textContent || "";
                        const idx = val.indexOf(cleanTarget);
                        if (idx !== -1) {
                            targetPageEl.focus({preventScroll: true});
                            const range = document.createRange();
                            range.setStart(node, idx);
                            range.setEnd(node, idx + cleanTarget.length);
                            const sel = window.getSelection();
                            sel?.removeAllRanges();
                            sel?.addRange(range)
                            break;
                        }
                        node = walker.nextNode() as Text | null;
                    }
                }
            }
        }));

        const moveCaretToPageEdge = (
            pageIndex: number,
            edge: "start" | "end",
            clientX?: number,
            extendSelection = false
        ) => {
            const element = pageRefs.current[pageIndex];
            if (!element) return;
            const selection = window.getSelection();
            const anchorNode = selection?.anchorNode;
            const anchorOffset = selection?.anchorOffset ?? 0;
            const sourcePageIndex = activePageIdxRef.current;

            let position: { node: Node; offset: number } | null = null;
            const lines = getTextLineRects(element);
            const line = edge === "start" ? lines[0] : lines[lines.length - 1];
            if (line && clientX !== undefined) {
                const x = Math.max(line.left, Math.min(clientX, line.right));
                const y = (line.top + line.bottom) / 2;
                const point = document.caretPositionFromPoint(x, y);
                if (point && element.contains(point.offsetNode)) {
                    position = {node: point.offsetNode, offset: point.offset};
                } else {
                    const legacyDocument = document as Document & {
                        caretRangeFromPoint?: (x: number, y: number) => Range | null;
                    };
                    const pointRange = legacyDocument.caretRangeFromPoint?.(x, y);
                    if (pointRange && element.contains(pointRange.startContainer)) {
                        position = {
                            node: pointRange.startContainer,
                            offset: pointRange.startOffset,
                        };
                    }
                }
            }

            if (!position) {
                position = getPositionWithinPage(
                    element,
                    edge === "start" ? 0 : element.textContent?.length ?? 0
                );
            }

            element.focus({preventScroll: true});
            if (extendSelection && selection && anchorNode) {
                selection.setBaseAndExtent(
                    sourcePageIndex < pageIndex ? anchorNode : position.node,
                    sourcePageIndex < pageIndex ? anchorOffset : position.offset,
                    sourcePageIndex < pageIndex ? position.node : anchorNode,
                    sourcePageIndex < pageIndex ? position.offset : anchorOffset
                );
            } else {
                const range = document.createRange();
                range.setStart(position.node, position.offset);
                range.collapse(true);
                selection?.removeAllRanges();
                selection?.addRange(range);
            }
            activePageIdxRef.current = pageIndex;
            if (!extendSelection) crossPageSelectionRef.current = null;
            cardRefs.current[pageIndex]?.scrollIntoView({behavior: "smooth", block: "nearest"});
        };
        useEffect(() => {
            const fitPageToPhone = () => {
                if (window.innerWidth >= 640 || !deskRef.current) return;
                const availableWidth = deskRef.current.clientWidth - 24;
                const fitZoom = Math.floor((availableWidth / pageGeo.widthPx) * 100);
                setZoom(Math.max(40, Math.min(70, fitZoom)));
            };

            fitPageToPhone();
            window.addEventListener("resize", fitPageToPhone);
            return () => window.removeEventListener("resize", fitPageToPhone);
        }, [pageGeo.widthPx]);

        const updateLayout = (updates: Partial<PageLayoutConfig>) => {
            onUpdatePageLayout?.(updates);
        }


        const activeLayout: PageLayoutConfig = pageLayout ?? {
            headerLeft: "",
            headerRight: "",
            footerText: "",
            showPageNumbers: true,
            pageNumberStyle: "numeric",
            pageNumberFormat: "number-only",
            pageNumberPosition: "footer-center",
            hideNumberOnFirstPage: false,
        };
        const fontSizePresets =
            formatTarget === "body"
                ? [12, 13, 14, 15.5, 16, 18, 20, 22, 24, 28, 32, 36]
                : [8, 9, 10, 11, 12, 13, 14, 15.5, 16, 18, 20, 22, 24, 28, 32, 36];

        const deleteGlobalRange = (rangeSpec: CrossPageRange, replacementText = "") => {
            const startOffset = Math.min(rangeSpec.startOffset, rangeSpec.endOffset)
            const endOffset = Math.max(rangeSpec.startOffset, rangeSpec.endOffset);
            if (endOffset <= startOffset) return;

            const combinedContent = pages
                .map((pageHtml, idx) => pageRefs.current[idx]?.innerHTML ?? pageHtml)
                .join("")

            const container = document.createElement("div");
            container.innerHTML = combinedContent;

            const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
            let currentPos = 0;
            let startNode: Node | null = null;
            let startLocal = 0;
            let endNode: Node | null = null;
            let endLocal = 0;
            let node = walker.nextNode();

            while (node) {
                const len = node.textContent?.length ?? 0;
                if (!startNode && currentPos + len >= startOffset) {
                    startNode = node;
                    startLocal = startOffset - currentPos;
                }

                if (!endNode && currentPos + len >= endOffset) {
                    endNode = node;
                    endLocal = endOffset - currentPos;
                    break;
                }
                currentPos += len;
                node = walker.nextNode();
            }
            if (startNode && endNode) {
                const domRange = document.createRange();
                domRange.setStart(startNode, startLocal);
                domRange.setEnd(endNode, endLocal);
                domRange.deleteContents();

                if (replacementText) {
                    const textNode = document.createTextNode(replacementText);
                    domRange.insertNode(textNode);
                }
            }
            crossPageSelectionRef.current = null;
            pendingGlobalRangeRef.current = null;
            pendingCaretOffsetRef.current = startOffset + replacementText.length;
            pendingContentRef.current = container.innerHTML;
            commitPendingContent();

        }

        useEffect(() => {
            const handleClickOutside = (e: MouseEvent) => {
                if (
                    fontDropdownRef.current &&
                    !fontDropdownRef.current.contains(e.target as Node)
                ) {
                    setIsFontMenuOpen(false);
                }
                if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(e.target as Node)) {
                    setIsSizeMenuOpen(false)
                }
                if (tableDropDownRef.current && !tableDropDownRef.current.contains(e.target as Node)
                ) {
                    setIsTableMenuOpen(false)
                }
                if (formatDropdownRef.current && !formatDropdownRef.current.contains(e.target as Node)) {
                    setIsFormatMenuOpen(false);
                }
                if (
                    paraDropDownRef.current && !paraDropDownRef.current.contains(e.target as Node)
                ) {
                    setIsParaMenuOpen(false)
                }
                if (
                    dropCapDropDownRef.current &&
                    !dropCapDropDownRef.current.contains(e.target as Node)
                ) {
                    setIsDropCapMenuOpen(false)
                }

            }
            document.addEventListener("mousedown", handleClickOutside);
            return () => document.removeEventListener("mousedown", handleClickOutside)
        }, []);

        const syncActiveFormats = (node?: Node | null) => {
            const anchor = node ?? window.getSelection()?.anchorNode ?? null;
            const el = anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
            const listParent = el?.closest("ul, ol");
            const block = el?.closest("p, h1, h2, h3, h4, blockquote, li, div") as HTMLElement | null;

            let align: "left" | "center" | "right" | "justify" = "justify";

            if (block) {
                const rawAlign = (
                    block.style.textAlign || window.getComputedStyle(block).textAlign || ""
                ).toLowerCase();
                if (rawAlign === "left" || rawAlign === "start") align = "left";
                else if (rawAlign === "center") align = "center";
                else if (rawAlign === "right" || rawAlign === "end") align = "right";
                else if (rawAlign === "justify") align = "justify"
            }

            setActiveFormats({
                bold: document.queryCommandState("bold"),
                italic: document.queryCommandState("italic"),
                underline: document.queryCommandState("underline"),
                strikeThrough: document.queryCommandState("strikeThrough"),
                listType: listParent?.tagName === "UL" ? "ul" : listParent?.tagName === "OL" ? "ol" : null,
                align,
            })
        }

        const insertImageDataUrl = (dataUrl: string, altText = "Diagram", mediaId?: string) => {
            const pageIdx = activePageIdxRef.current;
            const el = pageRefs.current[pageIdx];
            if (!el) return;

            el.focus({preventScroll: true});

            const mediaAttr = mediaId ? `data-media-id="${mediaId}"` : "";
            const imgHtml = `<figure style="margin: 12px 0; text-align: center;"><img ${mediaAttr} src="${dataUrl}" alt="${altText}" style="max-width: 100%; max-height: 260px; width: auto; height: auto; object-fit: contain; border-radius: 4px; display: inline-block;" /></figure><p><br></p>`;
            document.execCommand("insertHTML", false, imgHtml);
            handlePageHtmlChange(pageIdx, el.innerHTML);
        };

        const clearSelectedImage = () => {
            if (selectedImgElRef.current) {
                selectedImgElRef.current.style.outline = "none";
                selectedImgElRef.current = null;
            }
            setSelectedImage(null);
        };

        const clearSelectedTable = () => {
            selectedTableCellRef.current = null;
            setSelectedTable(null);
        }

        const updateSelectedTablePosition = (cellEl: HTMLTableCellElement | null, pageIdx: number) => {
            const desk = deskRef.current;
            if (!desk || !cellEl || !document.body.contains(cellEl)) return;

            const tableEl = cellEl.closest("table")

            if (!tableEl) return;

            selectedTableCellRef.current = cellEl;
            const deskRect = desk.getBoundingClientRect();
            const tableRect = tableEl.getBoundingClientRect();

            setSelectedTable({
                pageIdx,
                top: Math.max(12, tableRect.top - deskRect.top + desk.scrollTop - 42),
                left: Math.max(16, tableRect.left - deskRect.left + tableRect.width / 2),
            });
        }

        const insertTable = (rows: number, cols: number) => {
            const pageIdx = activePageIdxRef.current;
            const el = pageRefs.current[pageIdx];
            if (!el) return;

            el.focus({preventScroll: true});

            const headerCells = Array.from({length: cols}).map(
                (_, c) =>
                    `<th style="border: 1px solid #cbd5e1; background-color: #f8fafc; padding: 6px 8px; text-align: left; font-weight: 600;">Header ${c + 1}</th>`
            )
                .join("");

            const bodyRows = Array.from({length: Math.max(1, rows - 1)})
                .map(() => {
                    const cells = Array.from({length: cols})
                        .map(
                            () =>
                                `<td style="border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;">Cell</td>`
                        )
                        .join("");
                    return `<tr>${cells}</tr>`;
                })
                .join("")
            const tableHtml = `<table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 0.92em; table-layout: fixed;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`;

            document.execCommand("insertHTML", false, tableHtml);
            handlePageHtmlChange(pageIdx, el.innerHTML);
        }

        const handleTableAction = (
            action: "addRow" | "deleteRow" | "addCol" | "deleteCol" | "deleteTable"
        ) => {
            const cell = selectedTableCellRef.current;
            if (!selectedTable || !cell) return;
            const {pageIdx} = selectedTable;

            const table = cell.closest("table");
            const row = cell.closest("tr");
            const pageEl = pageRefs.current[pageIdx];
            if (!table || !row || !pageEl) return;

            if (action === "deleteTable") {
                table.remove();
                clearSelectedTable();
                handlePageHtmlChange(pageIdx, pageEl.innerHTML);
                return;
            }

            const rowIndex = row.rowIndex;
            const colIndex = cell.cellIndex;

            if (action === "addRow") {
                const targetSection = row.parentElement?.tagName === "THEAD"
                    ? table.tBodies[0] || table
                    : row.parentElement || table;
                const insertIndex = row.parentElement?.tagName === "THEAD" ? 0 : row.sectionRowIndex + 1;
                const newRow = (targetSection as HTMLTableSectionElement).insertRow(insertIndex);

                for (let c = 0; c < row.cells.length; c++) {
                    const newCell = newRow.insertCell(c);
                    newCell.style.cssText =
                        "border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;";
                    newCell.textContent = "Cell";
                }
            } else if (action === "deleteRow") {
                if (table.rows.length <= 1) {
                    table.remove();
                    clearSelectedTable();
                } else {
                    table.deleteRow(rowIndex);
                    const nextRow = table.rows[Math.min(rowIndex, table.rows.length - 1)];
                    const nextCell = nextRow?.cells[Math.min(colIndex, nextRow.cells.length - 1)];
                    if (nextCell) selectedTableCellRef.current = nextCell;
                }
            } else if (action === "addCol") {
                Array.from(table.rows).forEach((tr, rIdx) => {
                    const isHeader = tr.parentElement?.tagName === "THEAD" || rIdx === 0;
                    const newCell = document.createElement(isHeader ? "th" : "td");
                    newCell.style.cssText = isHeader
                        ? "border: 1px solid #cbd5e1; background-color: #f8fafc; padding: 6px 8px; text-align: left; font-weight: 600;"
                        : "border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top;";
                    newCell.textContent = isHeader ? `Header ${colIndex + 2}` : "Cell";

                    const refCell = tr.cells[colIndex + 1] || null;
                    tr.insertBefore(newCell, refCell);
                });
            } else if (action === "deleteCol") {
                if (row.cells.length <= 1) {
                    table.remove();
                    clearSelectedTable();
                } else {
                    Array.from(table.rows).forEach((tr) => {
                        if (tr.cells[colIndex]) tr.deleteCell(colIndex);
                    });
                    const nextCell = row.cells[Math.min(colIndex, row.cells.length - 1)];
                    if (nextCell) selectedTableCellRef.current = nextCell;
                }
            }

            const tables = Array.from(pageEl.querySelectorAll("table"));
            const tableIndex = tables.indexOf(table);
            const targetRowIdx = selectedTableCellRef.current?.closest("tr")?.rowIndex ?? 0;
            const targetColIdx = selectedTableCellRef.current?.cellIndex ?? 0;

            handlePageHtmlChange(pageIdx, pageEl.innerHTML);

            if (tableIndex >= 0) {
                requestAnimationFrame(() => {
                    const updatedTable = pageRefs.current[pageIdx]?.querySelectorAll("table")[tableIndex];
                    const updatedCell = updatedTable?.rows[targetRowIdx]?.cells[targetColIdx] ?? null;
                    if (updatedCell) {
                        updateSelectedTablePosition(updatedCell, pageIdx)
                    }
                })
            }

            if (selectedTableCellRef.current && document.body.contains(selectedTableCellRef.current)) {
                requestAnimationFrame(() =>
                    updateSelectedTablePosition(selectedTableCellRef.current!, pageIdx)
                );
            }
        };

        const updateSelectedImagePosition = (imgEl: HTMLImageElement, pageIdx: number) => {
            const desk = deskRef.current;
            if (!desk) return;

            if (selectedImgElRef.current && selectedImgElRef.current !== imgEl) {
                selectedImgElRef.current.style.outline = "none";
            }
            selectedImgElRef.current = imgEl;
            imgEl.style.outline = "2px solid #0a3d62";
            imgEl.style.outlineOffset = "2px";

            const deskRect = desk.getBoundingClientRect();
            const imgRect = imgEl.getBoundingClientRect();

            setSelectedImage({
                pageIdx,
                top: Math.max(12, imgRect.top - deskRect.top + desk.scrollTop - 44),
                left: Math.max(16, imgRect.left - deskRect.left + imgRect.width / 2),
            });
        };

        const syncFontControls = (element: HTMLElement) => {
            const computed = window.getComputedStyle(element);
            const parsedSize = parseFloat(computed.fontSize);
            if (!Number.isNaN(parsedSize)) {
                setFontSize(Number(parsedSize.toFixed(1)));
            }

            const primaryFont = computed.fontFamily
                .split(",")[0]
                ?.replace(/['"]/g, "")
                .trim();
            if (!primaryFont) return;

            const matched = fontOptions.find((font) => {
                const optionFont = font.cssFamily
                    .split(",")[0]
                    .replace(/['"]/g, "")
                    .trim();
                return (
                    font.name.toLowerCase() === primaryFont.toLowerCase() ||
                    optionFont.toLowerCase() === primaryFont.toLowerCase()
                );
            });
            if (matched) setSelectedFontName(matched.name);
        };

        const captureSelection = (pageIdx: number) => {
            const selection = window.getSelection();
            if (!selection || selection.rangeCount === 0) return;
            const range = selection.getRangeAt(0);
            const startPageIdx = pageRefs.current.findIndex((element) =>
                element?.contains(range.startContainer)
            );
            const endPageIdx = pageRefs.current.findIndex((element) =>
                element?.contains(range.endContainer)
            );
            const currentPage = pageRefs.current[pageIdx];
            if (startPageIdx < 0 || endPageIdx < 0 || !currentPage) return;

            const getOffsetInPage = (element: HTMLElement, node: Node, offset: number) => {
                const preRange = document.createRange();
                preRange.selectNodeContents(element);
                preRange.setEnd(node, offset);
                return preRange.toString().length;
            };
            const getGlobalOffset = (targetPage: number, node: Node, offset: number) => {
                let globalOffset = getOffsetInPage(pageRefs.current[targetPage]!, node, offset);
                for (let i = 0; i < targetPage; i++) {
                    globalOffset += pageRefs.current[i]?.textContent?.length ?? 0;
                }
                return globalOffset;
            };

            if (!range.collapsed) {
                const selectionRange = {
                    startOffset: getGlobalOffset(startPageIdx, range.startContainer, range.startOffset),
                    endOffset: getGlobalOffset(endPageIdx, range.endContainer, range.endOffset),
                };
                crossPageSelectionRef.current = selectionRange;
            } else {
                crossPageSelectionRef.current = null;
            }

            const el = pageRefs.current[startPageIdx];
            const anchorNode =
                range.startContainer.nodeType === Node.TEXT_NODE
                    ? range.startContainer.parentElement
                    : (range.startContainer as HTMLElement);

            if (anchorNode && el?.contains(anchorNode)) {
                syncFontControls(anchorNode);
                syncActiveFormats(anchorNode)
            }

        };

        const applySelectionStyle = (styles: { fontFamily?: string; fontSize?: string }) => {
            const selectedRange = crossPageSelectionRef.current;
            if (!selectedRange || selectedRange.startOffset === selectedRange.endOffset) {
                const pageIdx = activePageIdxRef.current;
                const el = pageRefs.current[pageIdx];
                if (el && styles.fontFamily) {
                    el.focus({preventScroll: true});
                    document.execCommand(
                        "fontName",
                        false,
                        styles.fontFamily.split(",")[0].replace(/['"]/g, "")
                    );
                }
                return;
            }

            const selection = window.getSelection();
            if (!selection) return;

            let pageStartOffset = 0;
            pageRefs.current.forEach((element) => {
                if (!element) return;
                const pageEndOffset = pageStartOffset + (element.textContent?.length ?? 0);
                const localStart = Math.max(0, selectedRange.startOffset - pageStartOffset);
                const localEnd = Math.min(pageEndOffset, selectedRange.endOffset) - pageStartOffset;
                if (localEnd > localStart) {
                    const start = getPositionWithinPage(element, localStart);
                    const end = getPositionWithinPage(element, localEnd);
                    const range = document.createRange();
                    element.focus({preventScroll: true});
                    range.setStart(start.node, start.offset);
                    range.setEnd(end.node, end.offset);
                    selection.removeAllRanges();
                    selection.addRange(range);

                    if (styles.fontFamily || styles.fontSize) {
                        const textNodes: Text[] = [];
                        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
                        let node = walker.nextNode();
                        while (node) {
                            textNodes.push(node as Text);
                            node = walker.nextNode();
                        }

                        let withinSelection = false;
                        for (const textNode of textNodes) {
                            if (!withinSelection) {
                                if (textNode !== range.startContainer) continue;
                                withinSelection = true;
                            }

                            const startOffset =
                                textNode === range.startContainer ? range.startOffset : 0;
                            const endOffset =
                                textNode === range.endContainer ? range.endOffset : textNode.length;
                            if (endOffset > startOffset) {
                                const selectedText =
                                    startOffset === 0 ? textNode : textNode.splitText(startOffset);
                                if (endOffset - startOffset < selectedText.length) {
                                    selectedText.splitText(endOffset - startOffset);
                                }
                                const span = document.createElement("span");
                                if (styles.fontSize) span.style.fontSize = styles.fontSize;
                                if (styles.fontFamily) span.style.fontFamily = styles.fontFamily;
                                selectedText.parentNode?.insertBefore(span, selectedText);
                                span.append(selectedText);
                            }
                            if (textNode === range.endContainer) break;
                        }
                    }
                }
                pageStartOffset = pageEndOffset;
            });

            pendingGlobalRangeRef.current = selectedRange;
            pendingCaretOffsetRef.current = null;
            pendingContentRef.current = pageRefs.current
                .map((element) => element?.innerHTML ?? "")
                .join("");
            commitPendingContent();

        };


        const applyFontSize = (size: number) => {
            setFontSize(size);
            if (formatTarget === "header") {
                updateLayout({ headerFontSize: `${size}px` });
                return;
            }
            if (formatTarget === "footer") {
                updateLayout({ footerFontSize: `${size}px` });
                return;
            }
            if (formatTarget === "pageNumber") {
                updateLayout({ pageNumberFontSize: `${size}px` });
                return;
            }
            captureSelection(activePageIdxRef.current);
            applySelectionStyle({ fontSize: `${size}px` });
        };


        const handleResizeSelectedImage = (widthPercent: string) => {
            const el = selectedImgElRef.current;
            if (!selectedImage || !el) return;
            const {pageIdx} = selectedImage;

            const maxPageImgHeight = Math.max(320, nextPagesBodyHeight - 24)

            el.style.width = widthPercent;
            el.style.height = "auto";
            el.style.objectFit = "contain";
            el.style.maxHeight =
                widthPercent === "100%" ? `${maxPageImgHeight}px` : widthPercent === "60%"
                    ? `${Math.round(maxPageImgHeight * 0.65)}px` : "220px";

            const pageEl = pageRefs.current[pageIdx];
            if (pageEl) {
                handlePageHtmlChange(pageIdx, pageEl.innerHTML);
                requestAnimationFrame(() => updateSelectedImagePosition(el, pageIdx));
            }
        };

        const handleDeleteSelectedImage = () => {
            const el = selectedImgElRef.current;
            if (!selectedImage || !el) return;
            const {pageIdx} = selectedImage;

            const figure = el.closest("figure");
            if (figure) figure.remove();
            else el.remove();

            selectedImgElRef.current = null;
            setSelectedImage(null);

            const pageEl = pageRefs.current[pageIdx];
            if (pageEl) {
                handlePageHtmlChange(pageIdx, pageEl.innerHTML);
            }
        };

        const handleAlignSelectedImage = (align: "left" | "center" | "right") => {
            const el = selectedImgElRef.current;
            if (!selectedImage || !el) return;
            const {pageIdx} = selectedImage;

            const figure = el.closest("figure");
            if (figure) {
                figure.style.textAlign = align;
            } else {
                el.style.display = "block";
                el.style.marginLeft = align === "left" ? "0" : "auto";
                el.style.marginRight = align === "right" ? "0" : "auto";
            }

            const pageEl = pageRefs.current[pageIdx];
            if (pageEl) {
                handlePageHtmlChange(pageIdx, pageEl.innerHTML);
                requestAnimationFrame(() => updateSelectedImagePosition(el, pageIdx));
            }
        };

        const handleReplaceSelectedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            const el = selectedImgElRef.current;
            if (!file || !selectedImage || !el) return;

            const {pageIdx} = selectedImage;
            const {mediaId, objectUrl} = await storeMediaAsset(file);
            el.setAttribute("data-media-id", mediaId);
            el.setAttribute("src", objectUrl);
            el.setAttribute("alt", file.name);

            const pageEl = pageRefs.current[pageIdx];
            if (pageEl) {
                handlePageHtmlChange(pageIdx, pageEl.innerHTML);
                requestAnimationFrame(() => updateSelectedImagePosition(el, pageIdx));
            }
            e.target.value = "";
        };

        const handleInsertImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;

            const {mediaId, objectUrl} = await storeMediaAsset(file);
            insertImageDataUrl(objectUrl, file.name, mediaId);
            e.target.value = "";
        };

        const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>, pageIndex: number) => {
            const items = Array.from(e.clipboardData?.items ?? []) as DataTransferItem[];
            const imageItem = items.find((item) => item.type.startsWith("image/"));

            if (imageItem) {
                e.preventDefault();
                activePageIdxRef.current = pageIndex;
                const file = imageItem.getAsFile();
                if (!file) return;

                const {mediaId, objectUrl} = await storeMediaAsset(file);
                insertImageDataUrl(objectUrl, "Pasted Diagram", mediaId);
            }
        };

        const page1BodyHeight = Math.max(
            120,
            pageGeo.contentHeightPx - headerFooterReserve - firstPageHeaderHeight
        );
        const nextPagesBodyHeight = Math.max(
            160,
            pageGeo.contentHeightPx - headerFooterReserve
        );

        const ALIGN_CLASS_MAP = {
            left: "text-left",
            center: "text-center",
            right: "text-right",
            justify: "text-justify",
        } as const;

        const [pages, setPages] = useState<string[]>([chapter.content || ""]);
        const pagesRef = useRef(pages);
        useLayoutEffect(() => {
            pagesRef.current = pages;
        }, [pages]);

        useLayoutEffect(() => {
            const header = firstPageHeaderRef.current;
            if (!header) return;
            const measureHeader = () => {
                const styles = window.getComputedStyle(header);
                const verticalMargins =
                    (parseFloat(styles.marginTop) || 0) + (parseFloat(styles.marginBottom) || 0);
                setFirstPageHeaderHeight(header.getBoundingClientRect().height + verticalMargins);
            };
            measureHeader();
            const observer = new ResizeObserver(measureHeader);
            observer.observe(header);
            return () => observer.disconnect();
        }, [chapter.title, chapter.subtitle, headingStyle]);

        useLayoutEffect(() => {
            const startIdx = reflowFromPageRef.current;
            reflowFromPageRef.current = 0;

            setPages((currentPages) => {
                if (startIdx > 0 && startIdx < currentPages.length) {
                    const untouchedPrefix = currentPages.slice(0, startIdx);
                    const tailHtml = currentPages
                        .slice(startIdx)
                        .map((p, i) => pageRefs.current[startIdx + i]?.innerHTML ?? p)
                        .join("");

                    const reflowedTail = paginateHtmlByDom(
                        tailHtml,
                        printableWidth,
                        startIdx === 0 ? page1BodyHeight : nextPagesBodyHeight,
                        nextPagesBodyHeight,
                        BASE_FONT_SIZE,
                        computedLineHeight,
                        "justify",
                        startIdx === 0 && dropCapsEnabled
                    );
                    return [...untouchedPrefix, ...reflowedTail];
                }

                const nextPages = paginateHtmlByDom(
                    chapter.content,
                    printableWidth,
                    page1BodyHeight,
                    nextPagesBodyHeight,
                    BASE_FONT_SIZE,
                    computedLineHeight,
                    "justify",
                    dropCapsEnabled
                );
                return currentPages.length === nextPages.length &&
                currentPages.every((page, index) => page === nextPages[index])
                    ? currentPages
                    : nextPages;
            });
        }, [
            chapter.content,
            printableWidth,
            page1BodyHeight,
            nextPagesBodyHeight,
            computedLineHeight,
            dropCapsEnabled,
        ]);

        useEffect(() => {
            if (!chapter.content) return;
            const updatedHtml = applyHeadingStyleToAllChapters(chapter.content, headingStyle);
            if (updatedHtml !== chapter.content) {
                onUpdateChapter(chapter.id, {content: updatedHtml})
            }
        }, [headingStyle, chapter.id, chapter.content, onUpdateChapter]);

        useEffect(() => {
            loadGoogleFont("Lora");
            fetchAllGoogleFonts().then((list) => setFontOptions(list));
        }, []);

        useEffect(() => {
            const query = fontSearch.trim().toLocaleLowerCase();
            if (!isFontMenuOpen || query.length < 2) return;

            const matches = fontOptions.filter((font) =>
                font.name.toLocaleLowerCase().includes(query)
            );
            const font =
                matches.find((match) => match.name.toLocaleLowerCase() === query) ??
                (matches.length === 1 ? matches[0] : null);
            if (!font) return;

            const timeout = setTimeout(() => loadGoogleFont(font.name), 250);
            return () => clearTimeout(timeout);
        }, [fontOptions, fontSearch, isFontMenuOpen]);

        const handleFontChange = (fontName: string) => {
            loadGoogleFont(fontName);
            setSelectedFontName(fontName);
            const fontObj = fontOptions.find((f) => f.name === fontName);
            if (!fontObj) return;

            if (formatTarget === "header") {
                updateLayout({ headerFontFamily: fontObj.cssFamily });
                return;
            }
            if (formatTarget === "footer") {
                updateLayout({ footerFontFamily: fontObj.cssFamily });
                return;
            }
            if (formatTarget === "pageNumber") {
                updateLayout({ pageNumberFontFamily: fontObj.cssFamily });
                return;
            }
            applySelectionStyle({ fontFamily: fontObj.cssFamily });
        };


        const pushHistoryAndUpdate = (nextContent: string) => {
            if (nextContent === chapter.content) return;
            const now = Date.now();
            if (now - lastUndoTimestampRef.current > 1200) {
                setUndoStack((prev) => [...prev.slice(-49), chapter.content]);
                lastUndoTimestampRef.current = now;
            }
            setRedoStack([]);
            onUpdateChapter(chapter.id, {content: nextContent});
        };

        const handleUndo = () => {
            if (undoStack.length === 0) return;
            const previousContent = undoStack[undoStack.length - 1];
            setUndoStack((prev) => prev.slice(0, -1));
            setRedoStack((prev) => [...prev, chapter.content]);
            onUpdateChapter(chapter.id, {content: previousContent});
        };

        const handleRedo = () => {
            if (redoStack.length === 0) return;
            const nextContent = redoStack[redoStack.length - 1];
            setRedoStack((prev) => prev.slice(0, -1));
            setUndoStack((prev) => [...prev, chapter.content]);
            onUpdateChapter(chapter.id, {content: nextContent});
        };

        const commitPendingContent = () => {
            if (reflowTimeoutRef.current) {
                clearTimeout(reflowTimeoutRef.current);
                reflowTimeoutRef.current = null;
            }
            const pageChanges = pendingPageHtmlRef.current;
            const content =
                pendingContentRef.current ??
                (pageChanges.size > 0
                    ? pagesRef.current
                        .map(
                            (pageHtml, index) =>
                                pageChanges.get(index) ?? pageRefs.current[index]?.innerHTML ?? pageHtml
                        )
                        .join("")
                    : null);
            pendingContentRef.current = null;
            pageChanges.clear();
            if (content !== null) pushHistoryAndUpdate(content);
        };

        useEffect(
            () => () => {
                if (reflowTimeoutRef.current) clearTimeout(reflowTimeoutRef.current);
                const pageChanges = pendingPageHtmlRef.current;
                if (pendingContentRef.current !== null || pageChanges.size > 0) {
                    updateChapterRef.current(chapterIdRef.current, {
                        content:
                            pendingContentRef.current ??
                            pagesRef.current
                                .map(
                                    (pageHtml, index) =>
                                        pageChanges.get(index) ??
                                        pageRefs.current[index]?.innerHTML ??
                                        pageHtml
                                )
                                .join(""),
                    });
                }
                pageChanges.clear();
            },
            []
        );

        const handlePageHtmlChange = (pageIndex: number, newHtml: string) => {
            activePageIdxRef.current = pageIndex;
            reflowFromPageRef.current = pageIndex;
            pendingCaretOffsetRef.current = getGlobalCaretOffset(pageIndex);
            pendingGlobalRangeRef.current = null;
            pendingPageHtmlRef.current.set(pageIndex, newHtml);
            if (reflowTimeoutRef.current) clearTimeout(reflowTimeoutRef.current);
            reflowTimeoutRef.current = setTimeout(commitPendingContent, 2500);
            if (liveCheckTimeOutRef.current) clearTimeout(liveCheckTimeOutRef.current)
            liveCheckTimeOutRef.current = setTimeout(async () => {
                const plainText = pageRefs.current.map((el) => el?.textContent || "").join("\n")
                const checks = await runInstantLiveChecks(plainText)
                setLiveSuggestions(checks)
            }, 900)
        };

        useLayoutEffect(() => {
            let didMutateActivePage = false;

            pages.forEach((pageHtml, idx) => {
                const element = pageRefs.current[idx];
                if (!element) return;

                const isFocused = document.activeElement === element;

                if (element.innerHTML !== pageHtml) {
                    element.innerHTML = pageHtml;
                    if (isFocused) didMutateActivePage = true;
                }
            });

            if (pendingGlobalRangeRef.current) {
                const range = pendingGlobalRangeRef.current;
                pendingGlobalRangeRef.current = null;
                restoreGlobalSelection(range);
            } else if (pendingCaretOffsetRef.current !== null && didMutateActivePage) {
                const caretOffset = pendingCaretOffsetRef.current;
                pendingCaretOffsetRef.current = null;
                restoreGlobalCaretOffset(caretOffset);
            } else {
                pendingCaretOffsetRef.current = null;
            }
        }, [pages, restoreGlobalCaretOffset, restoreGlobalSelection]);

        const applyRichFormat = (command: RichCommand) => {
            if (formatTarget === "body") {
                captureSelection(activePageIdxRef.current);
            }
            const selectedRange = crossPageSelectionRef.current;
            const selection = window.getSelection();

            if (selectedRange && selectedRange.startOffset !== selectedRange.endOffset && selection) {
                let pageStartOffset = 0;
                pageRefs.current.forEach((element) => {
                    if (!element) return;
                    const pageEndOffset = pageStartOffset + (element.textContent?.length ?? 0);
                    const localStart = Math.max(0, selectedRange.startOffset - pageStartOffset);
                    const localEnd = Math.min(pageEndOffset, selectedRange.endOffset) - pageStartOffset;
                    if (localEnd > localStart) {
                        const start = getPositionWithinPage(element, localStart);
                        const end = getPositionWithinPage(element, localEnd);
                        const range = document.createRange();
                        element.focus({preventScroll: true});
                        range.setStart(start.node, start.offset);
                        range.setEnd(end.node, end.offset);
                        selection.removeAllRanges();
                        selection.addRange(range);
                        document.execCommand(command, false);
                    }
                    pageStartOffset = pageEndOffset;
                });
                syncActiveFormats();
                pendingGlobalRangeRef.current = selectedRange;
                pendingCaretOffsetRef.current = null;
                pendingContentRef.current = pageRefs.current
                    .map((element) => element?.innerHTML ?? "")
                    .join("");
                commitPendingContent();
                return;
            }

            const pageIdx = activePageIdxRef.current;
            const element = pageRefs.current[pageIdx];
            if (!element) return;
            element.focus({preventScroll: true});

            if (!element.innerHTML.trim()) {
                element.innerHTML = "<p><br></p>";
                const range = document.createRange();
                range.selectNodeContents(element.firstChild!);
                range.collapse(true);
                selection?.removeAllRanges();
                selection?.addRange(range);
            }

            if (command.startsWith("justify") && selection && selection.rangeCount > 0) {
                const anchorNode = selection.anchorNode;
                const anchorEl =
                    anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement;
                const block = anchorEl?.closest("p, h1, h2, h3, h4, blockquote, li, div");
                if (!block || block === element) {
                    document.execCommand("formatBlock", false, "p");
                }
            }

            document.execCommand(command, false);
            syncActiveFormats();
            pendingContentRef.current = pageRefs.current
                .map((page, idx) => (idx === pageIdx ? element.innerHTML : page?.innerHTML ?? ""))
                .join("");
            commitPendingContent();
        };

        const toggleFirstLineIndent = (direction: "indent" | "outdent") => {
            const pageIdx = activePageIdxRef.current;
            const element = pageRefs.current[pageIdx];
            const selection = window.getSelection();
            if (!element || !selection || selection.rangeCount === 0) return;

            element.focus({preventScroll: true});

            // Ensure the page has a <p> block if completely empty
            if (!element.innerHTML.trim()) {
                element.innerHTML = "<p><br></p>";
                const range = document.createRange();
                range.selectNodeContents(element.firstChild!);
                range.collapse(true);
                selection.removeAllRanges();
                selection.addRange(range);
            }

            // Find the closest block element (<p>, <div>, <h1>-<h6>) containing the caret
            const anchorNode = selection.anchorNode;
            const anchorEl =
                anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement;
            let block = anchorEl?.closest("p, div, h1, h2, h3, blockquote") as HTMLElement | null;

            // If the caret is directly inside the page container text node, wrap it in a <p>
            if (!block || block === element) {
                document.execCommand("formatBlock", false, "p");
                const updatedAnchor = window.getSelection()?.anchorNode;
                const updatedEl =
                    updatedAnchor instanceof HTMLElement
                        ? updatedAnchor
                        : updatedAnchor?.parentElement;
                block = updatedEl?.closest("p") as HTMLElement | null;
            }

            if (block && block !== element) {
                const currentIndent = parseFloat(block.style.textIndent || "0");
                if (direction === "indent") {
                    const nextIndent = Math.min(5.25, Number((currentIndent + 1.75).toFixed(2)));
                    block.style.textIndent = `${nextIndent}em`;
                } else {
                    const nextIndent = Math.max(0, Number((currentIndent - 1.75).toFixed(2)));
                    block.style.textIndent = nextIndent > 0 ? `${nextIndent}em` : "";
                }
            }

            pendingContentRef.current = pageRefs.current
                .map((page, idx) => (idx === pageIdx ? element.innerHTML : page?.innerHTML ?? ""))
                .join("");
            commitPendingContent();
        };


        const handlePageKeyDown = (
            e: React.KeyboardEvent<HTMLDivElement>,
            pageIndex: number
        ) => {
            const mod = e.metaKey || e.ctrlKey;

            if (mod && e.key.toLowerCase() === "u") {
                e.preventDefault();
                applyRichFormat("underline");
                return
            }

            if (e.key === "Tab") {
                const selection = window.getSelection();
                const anchor = selection?.anchorNode;
                const el = anchor instanceof HTMLElement ? anchor : anchor?.parentElement;

                // 1. Inside a Table Cell -> Move to Next / Previous Cell
                const currentCell = el?.closest("td, th") as HTMLTableCellElement | null;
                const table = currentCell?.closest("table");
                if (currentCell && table) {
                    e.preventDefault();
                    const cells = Array.from(table.querySelectorAll("th, td")) as HTMLTableCellElement[];
                    const idx = cells.indexOf(currentCell);
                    const nextCell = cells[e.shiftKey ? idx - 1 : idx + 1];

                    if (nextCell) {
                        const range = document.createRange();
                        range.selectNodeContents(nextCell);
                        selection?.removeAllRanges();
                        selection?.addRange(range);
                        updateSelectedTablePosition(nextCell, pageIndex);
                    }
                    return;
                }

                e.preventDefault();

                // 2. Inside a Bulleted / Numbered List -> Nest / Un-nest List Item
                if (el?.closest("li")) {
                    applyRichFormat(e.shiftKey ? "outdent" : "indent");
                    return;
                }

                // 3. Ctrl+Tab (or Cmd+Tab) -> Indent / Outdent the ENTIRE Block
                if (mod) {
                    applyRichFormat(e.shiftKey ? "outdent" : "indent");
                    return;
                }

                // 4. Plain Tab / Shift+Tab -> Indent / Outdent ONLY the First Line of the Paragraph
                toggleFirstLineIndent(e.shiftKey ? "outdent" : "indent");
                return;
            }

            if (mod && e.key.toLowerCase() === "a") {
                e.preventDefault();
                const totalTextLength = pages.reduce(
                    (total, _, pageIndex) =>
                        total + (pageRefs.current[pageIndex]?.textContent?.length ?? 0),
                    0
                );
                if (totalTextLength > 0) {
                    const fullDocumentRange = {startOffset: 0, endOffset: totalTextLength};
                    crossPageSelectionRef.current = fullDocumentRange;
                    restoreGlobalSelection(fullDocumentRange);
                }
                return;
            }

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

            const activeCrossRange = crossPageSelectionRef.current;

            if (
                activeCrossRange &&
                activeCrossRange.startOffset !== activeCrossRange.endOffset &&
                !e.shiftKey &&
                (e.key === "ArrowLeft" || e.key === "ArrowRight")
            ) {
                e.preventDefault();
                restoreGlobalCaretOffset(
                    e.key === "ArrowLeft"
                        ? Math.min(activeCrossRange.startOffset, activeCrossRange.endOffset)
                        : Math.max(activeCrossRange.startOffset, activeCrossRange.endOffset)
                );
                crossPageSelectionRef.current = null;
                return;
            }

            if (
                activeCrossRange &&
                activeCrossRange.startOffset !== activeCrossRange.endOffset &&
                !mod && !e.altKey
            ) {
                if (e.key === "Backspace" || e.key === "Delete") {
                    e.preventDefault();
                    deleteGlobalRange(activeCrossRange, "");
                    return;
                }
                if (e.key.length === 1) {
                    e.preventDefault();
                    deleteGlobalRange(activeCrossRange, e.key);
                    return;
                }
            }

            // Inside handlePageKeyDown:
            if (e.key === "Tab") {
                const selection = window.getSelection();
                const anchor = selection?.anchorNode;
                const el = anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
                const currentCell = el?.closest("td, th") as HTMLTableCellElement | null;
                const table = currentCell?.closest("table");

                if (currentCell && table) {
                    e.preventDefault();
                    const cells = Array.from(table.querySelectorAll("th, td")) as HTMLTableCellElement[];
                    const idx = cells.indexOf(currentCell);
                    const nextCell = cells[e.shiftKey ? idx - 1 : idx + 1];

                    if (nextCell) {
                        const range = document.createRange();
                        range.selectNodeContents(nextCell);
                        selection?.removeAllRanges();
                        selection?.addRange(range);
                        updateSelectedTablePosition(nextCell, pageIndex);
                    }
                    return;
                }
            }


            const selection = window.getSelection();
            if (selection?.isCollapsed && selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                const currentElement = pageRefs.current[pageIndex];
                if (currentElement?.contains(range.startContainer)) {
                    const precedingText = range.cloneRange();
                    precedingText.selectNodeContents(currentElement);
                    precedingText.setEnd(range.startContainer, range.startOffset);
                    const followingText = range.cloneRange();
                    followingText.selectNodeContents(currentElement);
                    followingText.setStart(range.endContainer, range.endOffset);
                    const atStart = precedingText.toString().length === 0;
                    const atEnd = followingText.toString().length === 0;

                    if (e.key === "ArrowLeft" && atStart && pageIndex > 0) {
                        e.preventDefault();
                        moveCaretToPageEdge(pageIndex - 1, "end", undefined, e.shiftKey);
                        return;
                    }
                    if (e.key === "ArrowRight" && atEnd && pageIndex < pages.length - 1) {
                        e.preventDefault();
                        moveCaretToPageEdge(pageIndex + 1, "start", undefined, e.shiftKey);
                        return;
                    }

                    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        const currentLines = getTextLineRects(currentElement);
                        const caretRect = range.getBoundingClientRect();
                        const isFirstLine =
                            currentLines.length > 0 &&
                            caretRect.top <= currentLines[0].top + 2;
                        const isLastLine =
                            currentLines.length > 0 &&
                            caretRect.bottom >= currentLines[currentLines.length - 1].bottom - 2;

                        if (e.key === "ArrowUp" && isFirstLine && pageIndex > 0) {
                            e.preventDefault();
                            moveCaretToPageEdge(pageIndex - 1, "end", caretRect.left, e.shiftKey);
                            return;
                        }
                        if (
                            e.key === "ArrowDown" &&
                            isLastLine &&
                            pageIndex < pages.length - 1
                        ) {
                            e.preventDefault();
                            moveCaretToPageEdge(pageIndex + 1, "start", caretRect.left, e.shiftKey);
                            return;
                        }
                    }
                }
            }

            if (e.key === "Delete" && pageIndex < pages.length - 1) {
                const selection = window.getSelection();
                const currentElement = pageRefs.current[pageIndex];
                if (selection && selection.rangeCount > 0 && selection.isCollapsed && currentElement) {
                    const range = selection.getRangeAt(0);
                    const postRange = range.cloneRange();
                    postRange.selectNodeContents(currentElement);
                    postRange.setStart(range.endContainer, range.endOffset);

                    if (
                        currentElement.contains(range.endContainer) &&
                        postRange.toString().length === 0
                    ) {
                        e.preventDefault();
                        const globalCaretOffset = getGlobalCaretOffset(pageIndex);
                        if (globalCaretOffset !== null) {
                            const combinedContent = pages
                                .map((pageHtml, idx) => pageRefs.current[idx]?.innerHTML ?? pageHtml)
                                .join("");
                            const container = document.createElement("div");
                            container.innerHTML = combinedContent;
                            const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
                            let textNode = walker.nextNode();
                            let remaining = globalCaretOffset;
                            let didDelete = false;
                            while (textNode) {
                                const textLength = textNode.textContent?.length ?? 0;
                                if (remaining < textLength) {
                                    const text = textNode.textContent || "";
                                    const isSurrogatePair =
                                        /[\uD800-\uDBFF]/.test(text.charAt(remaining)) &&
                                        /[\uDC00-\uDFFF]/.test(text.charAt(remaining + 1));
                                    const deleteLength = isSurrogatePair ? 2 : 1;
                                    textNode.textContent =
                                        text.slice(0, remaining) + text.slice(remaining + deleteLength);
                                    didDelete = true;
                                    break;
                                }
                                remaining -= textLength;
                                textNode = walker.nextNode();
                            }
                            if (!didDelete) return;
                            pendingCaretOffsetRef.current = globalCaretOffset;
                            pendingContentRef.current = container.innerHTML;
                            commitPendingContent();
                        }
                        return;
                    }
                }
            }

            if (e.key === "Backspace" && pageIndex > 0) {
                const selection = window.getSelection();
                const currentElement = pageRefs.current[pageIndex];
                if (selection && selection.rangeCount > 0 && selection.isCollapsed && currentElement) {
                    const range = selection.getRangeAt(0);
                    const preRange = range.cloneRange();
                    preRange.selectNodeContents(currentElement);
                    preRange.setEnd(range.startContainer, range.startOffset);

                    if (
                        currentElement.contains(range.startContainer) &&
                        preRange.toString().length === 0
                    ) {
                        e.preventDefault();
                        const globalCaretOffset = getGlobalCaretOffset(pageIndex);
                        if (globalCaretOffset !== null && globalCaretOffset > 0) {
                            const combinedContent = pages
                                .map((pageHtml, idx) => pageRefs.current[idx]?.innerHTML ?? pageHtml)
                                .join("");
                            const container = document.createElement("div");
                            container.innerHTML = combinedContent;
                            const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
                            let textNode = walker.nextNode();
                            let remaining = globalCaretOffset - 1;
                            let didDelete = false;
                            while (textNode) {
                                const textLength = textNode.textContent?.length ?? 0;
                                if (remaining < textLength) {
                                    const text = textNode.textContent || "";
                                    const isSurrogatePair =
                                        remaining > 0 &&
                                        /[\uD800-\uDBFF]/.test(text.charAt(remaining - 1)) &&
                                        /[\uDC00-\uDFFF]/.test(text.charAt(remaining));
                                    const start = isSurrogatePair ? remaining - 1 : remaining;
                                    const deleteLength = isSurrogatePair ? 2 : 1;
                                    textNode.textContent =
                                        text.slice(0, start) + text.slice(start + deleteLength);
                                    didDelete = true;
                                    break;
                                }
                                remaining -= textLength;
                                textNode = walker.nextNode();
                            }
                            if (!didDelete) return;
                            pendingCaretOffsetRef.current = globalCaretOffset - 1;
                            pendingContentRef.current = container.innerHTML;
                            commitPendingContent();
                        }
                        return;
                    }
                }
            }

            if (e.key === "PageDown" && pageIndex < pages.length - 1) {
                e.preventDefault();
                const nextBox = pageRefs.current[pageIndex + 1];
                if (nextBox) {
                    activePageIdxRef.current = pageIndex + 1;
                    nextBox.focus({preventScroll: true});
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
                    prevBox.focus({preventScroll: true});
                    cardRefs.current[pageIndex - 1]?.scrollIntoView({
                        behavior: "smooth",
                        block: "nearest",
                    });
                }
            }

        };


        const mergedSuggestions = useMemo(() => {
            const activeLive = liveSuggestions.filter((s) => !ignoredLiveIds.has(s.id));
            const seenOriginals = new Set(suggestions.map((s) => s.original));
            return [...suggestions, ...activeLive.filter((s) => !seenOriginals.has(s.original))];
        }, [suggestions, liveSuggestions, ignoredLiveIds]);

// Debounced live checker runs 500ms after typing stops (0ms API latency)

// Paint wavy squiggly underlines via CSS.highlights without touching DOM nodes or caret
        useEffect(() => {
            if (typeof CSS === "undefined" || !("highlights" in CSS)) return;

            const grammarRanges: Range[] = [];
            const styleRanges: Range[] = [];
            const moodRanges: Range[] = [];
            const tracked: Array<{ range: Range; suggestion: AISuggestion }> = [];

            pageRefs.current.forEach((pageEl) => {
                if (!pageEl) return;
                const walker = document.createTreeWalker(pageEl, NodeFilter.SHOW_TEXT);
                let node = walker.nextNode() as Text | null;

                while (node) {
                    const text = node.textContent || "";
                    for (const sug of mergedSuggestions) {
                        if (!sug.original || sug.original.length < 1) continue;
                        let searchFrom = 0;
                        let idx = text.indexOf(sug.original, searchFrom);
                        while (idx !== -1) {
                            const prevChar = idx > 0 ? text[idx - 1] : "";
                            const nextChar =
                                idx + sug.original.length < text.length
                                    ? text[idx + sug.original.length]
                                    : "";
                            const isWordBoundary =
                                sug.original.length > 2 ||
                                (!/[a-zA-Z0-9_]/.test(prevChar) && !/[a-zA-Z0-9_]/.test(nextChar));

                            if (isWordBoundary) {
                                const range = document.createRange();
                                range.setStart(node, idx);
                                range.setEnd(node, idx + sug.original.length);
                                tracked.push({ range, suggestion: sug });

                                if (
                                    sug.category === "Grammar & Punctuation" ||
                                    sug.category === "Originality & Plagiarism"
                                ) {
                                    grammarRanges.push(range);
                                } else if (
                                    sug.category === "Pacing" ||
                                    sug.category === "Tone, Mood & Expression"
                                ) {
                                    moodRanges.push(range);
                                } else {
                                    styleRanges.push(range);
                                }
                            }
                            searchFrom = idx + sug.original.length;
                            idx = text.indexOf(sug.original, searchFrom);
                        }
                    }
                    node = walker.nextNode() as Text | null;
                }
            });

            activeHighlightRangesRef.current = tracked;

            const HighlightCtor = (window as unknown as { Highlight: new (...ranges: Range[]) => unknown })
                .Highlight;
            CSS.highlights.set("studio-grammar", new HighlightCtor(...grammarRanges) as Highlight);
            CSS.highlights.set("studio-style", new HighlightCtor(...styleRanges) as Highlight);
            CSS.highlights.set("studio-mood", new HighlightCtor(...moodRanges) as Highlight);
        }, [mergedSuggestions, pages]);

        const HEADING_WRAPPER_STYLES: Record<HeadingStyleKey, string> = {
            "classic-serif": "flex flex-col gap-0.5 mb-3 text-left border-b border-slate-200 pb-2",
            "modern-editorial": "flex flex-col gap-0.5 mb-3 text-left border-l-4 border-[#0a3d62] pl-3",
            "minimal-centered": "flex flex-col gap-1 mb-4 text-center items-center",
            "ornamental-chapter": "flex flex-col gap-1 mb-4 text-center items-center border-y border-amber-700/30 py-2.5",
            "dramatic-act-scene": "flex flex-col gap-1 mb-4 text-center items-center bg-slate-50 border border-slate-200 py-3 px-4 tracking-widest uppercase",
        };

        const INLINE_H1_STYLES: Record<HeadingStyleKey, string> = {
            "classic-serif":
                "[&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-slate-900 [&_h1]:border-b [&_h1]:border-slate-200 [&_h1]:pb-2 [&_h1]:mb-4",
            "modern-editorial":
                "[&_h1]:text-xl [&_h1]:font-extrabold [&_h1]:text-[#0a3d62] [&_h1]:border-l-4 [&_h1]:border-[#0a3d62] [&_h1]:pl-3 [&_h1]:mb-4",
            "minimal-centered":
                "[&_h1]:text-lg [&_h1]:font-semibold [&_h1]:uppercase [&_h1]:tracking-[0.18em] [&_h1]:text-slate-800 [&_h1]:text-center [&_h1]:my-4",
            "ornamental-chapter":
                "[&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-slate-900 [&_h1]:text-center [&_h1]:border-y [&_h1]:border-amber-700/30 [&_h1]:py-3 [&_h1]:my-4",
            "dramatic-act-scene":
                "[&_h1]:text-base [&_h1]:font-bold [&_h1]:uppercase [&_h1]:tracking-[0.22em] [&_h1]:text-slate-900 [&_h1]:text-center [&_h1]:bg-slate-50 [&_h1]:border [&_h1]:border-slate-200 [&_h1]:py-2.5 [&_h1]:px-4 [&_h1]:my-4",
        };


        return (
            <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden" spellCheck={true}>

                {/* Rich Formatting & Layout Toolbar */}
                <div
                    className="shrink-0 z-20 bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-2">
                    {/* Insert Table Grid Picker */}
                    <div ref={tableDropDownRef} className="relative">
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                setIsTableMenuOpen((prev) => !prev);
                                setIsFontMenuOpen(false);
                                setIsSizeMenuOpen(false);
                            }}
                            title="Insert Table"
                            aria-label="Insert Table"
                            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 flex items-center gap-1 text-xs font-medium"
                        >
                            <Table className="w-4 h-4"/>
                        </button>

                        {isTableMenuOpen && (
                            <div
                                onMouseDown={(e) => e.preventDefault()}
                                className="absolute left-0 top-full mt-1 p-2.5 bg-white border border-slate-200 rounded-lg shadow-xl z-40 w-44"
                            >
                                <div
                                    className="text-[11px] font-semibold text-slate-600 mb-1.5 text-center tabular-nums">
                                    {tableHover.rows} × {tableHover.cols} Table
                                </div>
                                <div className="grid grid-cols-6 gap-1">
                                    {Array.from({length: 36}).map((_, idx) => {
                                        const r = Math.floor(idx / 6) + 1;
                                        const c = (idx % 6) + 1;
                                        const isActive = r <= tableHover.rows && c <= tableHover.cols;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onMouseEnter={() => setTableHover({rows: r, cols: c})}
                                                onClick={() => {
                                                    insertTable(r, c);
                                                    setIsTableMenuOpen(false);
                                                }}
                                                aria-label={`Insert ${r} by ${c} table`}
                                                className={`w-5 h-5 border rounded-xs transition ${
                                                    isActive
                                                        ? "bg-[#0a3d62]/20 border-[#0a3d62]"
                                                        : "bg-slate-50 border-slate-200 hover:border-slate-400"
                                                }`}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                    </div>

                    <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleInsertImageFile}
                        className="hidden"
                    />

                    <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        title="Insert Diagram or Image"
                        aria-label="Insert Diagram or Image"
                        className="p-1.5 rounded text-slate-600 hover:bg-slate-100 flex items-center gap-1 text-xs font-medium"
                    >
                        <ImagePlus className="w-4 h-4"/>
                    </button>

                    <input
                        ref={replaceImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleReplaceSelectedImage}
                        className="hidden"
                    />


                    <div className="flex flex-wrap items-center gap-2">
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
                        <span className="h-4 w-px bg-slate-200"/>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.max(window.innerWidth < 640 ? 40 : 70, z - 10))}
                                aria-label="Zoom out"
                                className="p-1 rounded hover:bg-slate-100"
                            >
                                <Minus className="w-3.5 h-3.5"/>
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
                                <Plus className="w-3.5 h-3.5"/>
                            </button>
                        </div>
                        <span className="h-4 w-px bg-slate-200"/>
                        <button
                            type="button"
                            onClick={() => setShowHeaderFooterBar((prev) => !prev)}
                            className={`px-2 py-1 rounded text-xs font-medium border transition flex items-center gap-1 whitespace-nowrap ${
                                showHeaderFooterBar
                                    ? "bg-[#f4fafe] text-[#0a3d62] border-[#0a3d62]/30"
                                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5"/>
                            Header &amp; Page #
                        </button>
                        <select
                            value={lineSpacing}
                            onChange={(e) => onLineSpacingChange?.(parseFloat(e.target.value))}
                            aria-label="Line Spacing"
                            title="Line Spacing"
                            className="text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0a3d62]"
                        >
                            <option value={1.15}>1.15× Tight</option>
                            <option value={1.35}>1.35× Compact</option>
                            <option value={1.62}>1.62× Book Standard</option>
                            <option value={2.0}>2.0× Double</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                        <button
                            type="button"
                            onClick={handleUndo}
                            disabled={undoStack.length === 0}
                            title="Undo (Ctrl+Z)"
                            aria-label="Undo"
                            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
                        >
                            <Undo2 className="w-4 h-4"/>
                        </button>
                        <button
                            type="button"
                            onClick={handleRedo}
                            disabled={redoStack.length === 0}
                            title="Redo (Ctrl+Y)"
                            aria-label="Redo"
                            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
                        >
                            <Redo2 className="w-4 h-4"/>
                        </button>

                        <span className="h-4 w-px bg-slate-200 mx-1"/>

                        {/* MS Word-Style Font Family Dropdown */}
                        <div ref={fontDropdownRef} className="relative">
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    // Capture current selection right before opening dropdown
                                    if (formatTarget === "body") {
                                        captureSelection(activePageIdxRef.current);
                                    }
                                    setIsFontMenuOpen((prev) => !prev);
                                    setIsSizeMenuOpen(false);
                                }}
                                aria-label="Font Family"
                                className="flex items-center justify-between gap-2 min-w-[135px] text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 rounded cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0a3d62]"
                            >
		<span
            className="truncate max-w-[110px]"
            style={{
                fontFamily:
                    fontOptions.find((f) => f.name === selectedFontName)?.cssFamily ||
                    "inherit",
            }}
        >
			{selectedFontName}
		</span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0"/>
                            </button>

                            {isFontMenuOpen && (
                                <div
                                    className="absolute left-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
                                    {/* Search Input inside Dropdown */}
                                    <div className="p-1.5 border-b border-slate-100 bg-slate-50">
                                        <input
                                            type="text"
                                            autoFocus
                                            value={fontSearch}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onKeyDown={(e) => e.stopPropagation()}
                                            onChange={(e) => setFontSearch(e.target.value)}
                                            placeholder="Search Google Fonts..."
                                            className="w-full text-xs px-2 py-1 bg-white border border-slate-200 rounded focus:outline-none focus:border-[#0a3d62]"
                                        />
                                    </div>

                                    {/* Categorized Font List with Live Typeface Previews */}
                                    <div className="max-h-64 overflow-y-auto py-1">
                                        {(["Book Serif", "Modern Sans", "Classic Display", "Monospace"] as const).map(
                                            (category) => {
                                                const group = fontOptions
                                                    .filter(
                                                        (f) =>
                                                            f.category === category &&
                                                            f.name.toLowerCase().includes(fontSearch.trim().toLowerCase())
                                                    )
                                                    .slice(0, 50);
                                                if (group.length === 0) return null;

                                                return (
                                                    <div key={category} className="mb-1">
                                                        <div
                                                            className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                                                            {category}
                                                        </div>
                                                        {group.map((f) => {
                                                            const isSelected = f.name === selectedFontName;
                                                            return (
                                                                <button
                                                                    key={f.name}
                                                                    type="button"
                                                                    onMouseEnter={() => loadGoogleFont(f.name)}
                                                                    onMouseDown={(e) => {
                                                                        e.preventDefault();
                                                                        handleFontChange(f.name);
                                                                        setIsFontMenuOpen(false);
                                                                        setFontSearch("");
                                                                    }}
                                                                    style={{fontFamily: f.cssFamily}}
                                                                    className={`w-full text-left px-3 py-1.5 text-sm flex items-center justify-between hover:bg-[#f4fafe] transition ${
                                                                        isSelected
                                                                            ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                                            : "text-slate-700"
                                                                    }`}
                                                                >
                                                                    <span className="truncate">{f.name}</span>
                                                                    {isSelected && (
                                                                        <span
                                                                            className="text-[10px] font-sans text-[#0a3d62]">
																		✓
																	</span>
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            }
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* MS Word-Style Font Size Stepper + Preset Dropdown */}
                        <div ref={sizeDropdownRef}
                             className="relative flex items-center border border-slate-200 rounded bg-slate-50">
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    const minFontSize = formatTarget === "body" ? 12 : 8;
                                    const nextSize = Number(Math.max(minFontSize, fontSize - 0.5).toFixed(1));
                                    applyFontSize(nextSize);
                                }}
                                title="Decrease Font Size"
                                aria-label="Decrease Font Size"
                                className="p-1 text-slate-600 hover:bg-slate-200/60 rounded-l"
                            >
                                <Minus className="w-3 h-3"/>
                            </button>

                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    if (formatTarget === "body") {
                                        captureSelection(activePageIdxRef.current);
                                    }
                                    setIsSizeMenuOpen((prev) => !prev);
                                    setIsFontMenuOpen(false);
                                }}
                                title="Select Font Size"
                                className="flex items-center gap-0.5 text-[11px] font-semibold text-slate-700 px-1.5 py-0.5 hover:bg-slate-200/50 tabular-nums"
                            >
                                <span>{fontSize}px</span>
                                <ChevronDown className="w-2.5 h-2.5 text-slate-400"/>
                            </button>

                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    const nextSize = Number(Math.min(36, fontSize + 0.5).toFixed(1));
                                    applyFontSize(nextSize);
                                }}
                                title="Increase Font Size"
                                aria-label="Increase Font Size"
                                className="p-1 text-slate-600 hover:bg-slate-200/60 rounded-r"
                            >
                                <Plus className="w-3 h-3"/>
                            </button>

                            {isSizeMenuOpen && (
                                <div
                                    className="absolute left-0 top-full mt-1 w-24 bg-white border border-slate-200 rounded-lg shadow-xl z-40 max-h-56 overflow-y-auto py-1">
                                    {fontSizePresets.map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                applyFontSize(preset);
                                                setIsSizeMenuOpen(false);
                                            }}
                                            className={`w-full text-left px-3 py-1 text-xs tabular-nums hover:bg-[#f4fafe] ${
                                                fontSize === preset
                                                    ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                    : "text-slate-700"
                                            }`}
                                        >
                                            {preset}px
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <span className="h-4 w-px bg-slate-200 mx-1"/>

                        {/* Quick Bold & Italic */}
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                applyRichFormat("bold");
                                syncActiveFormats();
                            }}
                            title="Bold (Ctrl+B)"
                            aria-label="Bold"
                            className={`p-1.5 rounded ${
                                activeFormats.bold
                                    ? "bg-[#f4fafe] text-[#0a3d62]"
                                    : "text-slate-600 hover:bg-slate-100"
                            }`}
                        >
                            <Bold className="w-4 h-4"/>
                        </button>
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                applyRichFormat("italic");
                                syncActiveFormats();
                            }}
                            title="Italic (Ctrl+I)"
                            aria-label="Italic"
                            className={`p-1.5 rounded ${
                                activeFormats.italic
                                    ? "bg-[#f4fafe] text-[#0a3d62]"
                                    : "text-slate-600 hover:bg-slate-100"
                            }`}
                        >
                            <Italic className="w-4 h-4"/>
                        </button>

                        {/* Compact Format & Lists Menu (Underline, Strikethrough, Bullets, Numbering, Indent) */}
                        <div ref={formatDropdownRef} className="relative">
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    syncActiveFormats();
                                    setIsFormatMenuOpen((prev) => !prev);
                                    setIsFontMenuOpen(false);
                                    setIsSizeMenuOpen(false);
                                }}
                                aria-label="Text & List Formatting"
                                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition ${
                                    isFormatMenuOpen ||
                                    activeFormats.underline ||
                                    activeFormats.strikeThrough ||
                                    activeFormats.listType !== null
                                        ? "bg-[#f4fafe] text-[#0a3d62] border-[#0a3d62]/30"
                                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                }`}
                            >
                                <span>Format</span>
                                <ChevronDown className="w-3 h-3 text-slate-400"/>
                            </button>

                            {isFormatMenuOpen && (
                                <div
                                    onMouseDown={(e) => e.preventDefault()}
                                    className="absolute left-0 top-full mt-1 w-56 bg-white border border-slate-200 rounded-lg shadow-xl z-40 py-1.5 text-xs"
                                >
                                    {/* Text Decoration Section */}
                                    <div
                                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                        Text Style
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("underline");
                                            syncActiveFormats();
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className={`w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#f4fafe] ${
                                            activeFormats.underline
                                                ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                : "text-slate-700"
                                        }`}
                                    >
				<span className="flex items-center gap-2">
					<Underline className="w-3.5 h-3.5"/>
					Underline
				</span>
                                        <span className="text-[10px] text-slate-400">Ctrl+U</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("strikeThrough");
                                            syncActiveFormats();
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className={`w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#f4fafe] ${
                                            activeFormats.strikeThrough
                                                ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                : "text-slate-700"
                                        }`}
                                    >
				<span className="flex items-center gap-2">
					<Strikethrough className="w-3.5 h-3.5"/>
					Strikethrough
				</span>
                                        {activeFormats.strikeThrough && <span className="text-[#0a3d62]">✓</span>}
                                    </button>

                                    <div className="my-1 border-t border-slate-100"/>

                                    {/* Lists & Numbering Section */}
                                    <div
                                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                        Lists &amp; Numbering
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("insertUnorderedList");
                                            syncActiveFormats();
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className={`w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#f4fafe] ${
                                            activeFormats.listType === "ul"
                                                ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                : "text-slate-700"
                                        }`}
                                    >
				<span className="flex items-center gap-2">
					<List className="w-3.5 h-3.5"/>
					Bulleted List
				</span>
                                        {activeFormats.listType === "ul" && <span className="text-[#0a3d62]">✓</span>}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("insertOrderedList");
                                            syncActiveFormats();
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className={`w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#f4fafe] ${
                                            activeFormats.listType === "ol"
                                                ? "bg-[#f4fafe] text-[#0a3d62] font-semibold"
                                                : "text-slate-700"
                                        }`}
                                    >
				<span className="flex items-center gap-2">
					<ListOrdered className="w-3.5 h-3.5"/>
					Numbered List
				</span>
                                        {activeFormats.listType === "ol" &&
                                            <span className="text-[#0a3d62]">✓</span>}
                                    </button>

                                    <div className="my-1 border-t border-slate-100"/>

                                    {/* Indentation Section */}

                                    <div className="my-1 border-t border-slate-100"/>

                                    {/* Indentation Section */}
                                    <div
                                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                        Indentation
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            toggleFirstLineIndent("indent");
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className="w-full px-3 py-1.5 flex items-center justify-between text-slate-700 hover:bg-[#f4fafe]"
                                    >
	<span className="flex items-center gap-2">
		<Indent className="w-3.5 h-3.5"/>
		First-Line Indent
	</span>
                                        <span className="text-[10px] text-slate-400">Tab</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            toggleFirstLineIndent("outdent");
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className="w-full px-3 py-1.5 flex items-center justify-between text-slate-700 hover:bg-[#f4fafe]"
                                    >
	<span className="flex items-center gap-2">
		<Outdent className="w-3.5 h-3.5"/>
		First-Line Outdent
	</span>
                                        <span className="text-[10px] text-slate-400">Shift+Tab</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("indent");
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className="w-full px-3 py-1.5 flex items-center justify-between text-slate-700 hover:bg-[#f4fafe]"
                                    >
	<span className="flex items-center gap-2">
		<Indent className="w-3.5 h-3.5"/>
		Indent Whole Block
	</span>
                                        <span className="text-[10px] text-slate-400">Ctrl+Tab</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            applyRichFormat("outdent");
                                            setIsFormatMenuOpen(false);
                                        }}
                                        className="w-full px-3 py-1.5 flex items-center justify-between text-slate-700 hover:bg-[#f4fafe]"
                                    >
					<span className="flex items-center gap-2">
						<Outdent className="w-3.5 h-3.5"/>
					Outdent Whole Block
					</span>
                                        <span className="text-[10px] text-slate-400">Ctrl+Shift+Tab</span>
                                    </button>

                                </div>
                            )}
                        </div>


                        <span className="h-4 w-px bg-slate-200 mx-1"/>

                        <div className="flex items-center gap-0.5">
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyRichFormat("justifyLeft");
                                }}
                                aria-label="Align Selection Left"
                                className={`p-1.5 rounded ${
                                    activeFormats.align === "left"
                                        ? "bg-[#f4fafe] text-[#0a3d62]"
                                        : "text-slate-500 hover:bg-slate-100"
                                }`}
                            >
                                <AlignLeft className="w-4 h-4"/>
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyRichFormat("justifyFull");
                                }}
                                aria-label="Justify Text"
                                className={`p-1.5 rounded ${
                                    activeFormats.align === "justify"
                                        ? "bg-[#f4fafe] text-[#0a3d62]"
                                        : "text-slate-500 hover:bg-slate-100"
                                }`}
                            >
                                <AlignJustify className="w-4 h-4"/>
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyRichFormat("justifyCenter");
                                }}
                                aria-label="Align Center"
                                className={`p-1.5 rounded ${
                                    activeFormats.align === "center"
                                        ? "bg-[#f4fafe] text-[#0a3d62]"
                                        : "text-slate-500 hover:bg-slate-100"
                                }`}
                            >
                                <AlignCenter className="w-4 h-4"/>
                            </button>
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyRichFormat("justifyRight");
                                }}
                                aria-label="Align Right"
                                className={`p-1.5 rounded ${
                                    activeFormats.align === "right"
                                        ? "bg-[#f4fafe] text-[#0a3d62]"
                                        : "text-slate-500 hover:bg-slate-100"
                                }`}
                            >
                                <AlignRight className="w-4 h-4"/>
                            </button>
                        </div>

                        <span className="h-4 w-px bg-slate-200 mx-1"/>

                        <div ref={dropCapDropDownRef} className="relative">
                            <button
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    setIsDropCapMenuOpen((prev) => !prev);
                                    setIsParaMenuOpen(false);
                                    setIsFormatMenuOpen(false);
                                    setIsFontMenuOpen(false);
                                    setIsSizeMenuOpen(false);
                                    setIsTableMenuOpen(false);
                                }}
                                aria-label="Drop Cap Styles"
                                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition ${
                                    isDropCapMenuOpen || activeDropCapStyle !== "none"
                                        ? "bg-[#f4fafe] text-[#0a3d62] border-[#0a3d62]/30"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                                }`}
                            >
                                <span>Drop Cap</span>
                                <ChevronDown className="w-3 h-3 text-slate-400"/>
                            </button>

                            {isDropCapMenuOpen && (
                                <div
                                    onMouseDown={(e) => e.preventDefault()}
                                    className="absolute right-0 top-full mt-1 w-68 bg-white border border-slate-200 rounded-lg shadow-xl z-40 py-1.5 text-xs"
                                >
                                    {/* Scope Switch: Current Paragraph vs. All Chapter Openings */}
                                    <div
                                        className="px-3 py-1.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
									<span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
										Apply To:
									</span>
                                        <div
                                            className="inline-flex rounded border border-slate-200 bg-white p-0.5 text-[10px] font-semibold">
                                            <button
                                                type="button"
                                                onClick={() => setApplyDropCapToAll(false)}
                                                className={`px-2 py-0.5 rounded-xs transition ${
                                                    !applyDropCapToAll
                                                        ? "bg-[#0a3d62] text-white"
                                                        : "text-slate-600 hover:text-slate-900"
                                                }`}
                                            >
                                                Paragraph
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setApplyDropCapToAll(true)}
                                                className={`px-2 py-0.5 rounded-xs transition ${
                                                    applyDropCapToAll
                                                        ? "bg-[#0a3d62] text-white"
                                                        : "text-slate-600 hover:text-slate-900"
                                                }`}
                                            >
                                                All Chapters
                                            </button>
                                        </div>
                                    </div>

                                    {DROP_CAP_PRESETS.map((preset) => {
                                        const isActive = activeDropCapStyle === preset.key;
                                        return (
                                            <button
                                                key={preset.key}
                                                type="button"
                                                onClick={() => {
                                                    handleApplyDropCap(preset.key);
                                                    setIsDropCapMenuOpen(false);
                                                }}
                                                className={`w-full px-3 py-2 text-left hover:bg-[#f4fafe] flex items-center gap-2.5 transition border-b border-slate-50 last:border-b-0 ${
                                                    isActive ? "bg-[#f4fafe]/80" : ""
                                                }`}
                                            >
											<span
                                                className="w-7 h-7 rounded border border-slate-200 bg-slate-50 flex items-center justify-center font-serif font-bold text-base text-[#0a3d62] shrink-0">
												{preset.previewLetter}
											</span>
                                                <div className="flex flex-col min-w-0">
												<span className="font-semibold text-slate-800 truncate">
													{preset.label}
												</span>
                                                    <span className="text-[11px] text-slate-500 leading-snug">
													{preset.description}
												</span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>


                    </div>
                    <div ref={paraDropDownRef} className='relative'>
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                setIsParaMenuOpen((prev) => !prev);
                                setIsFormatMenuOpen(false);
                                setIsFontMenuOpen(false);
                                setIsSizeMenuOpen(false);
                                setIsTableMenuOpen(false);
                            }}
                            aria-label="Paragraph Styles"
                            className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition ${
                                isParaMenuOpen
                                    ? "bg-[#f4fafe] text-[#0a3d62] border-[#0a3d62]/30"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                            }`}
                        >
                            <span>Paragraph</span>
                            <ChevronDown className="w-3 h-3 text-slate-400"/>
                        </button>

                        {isParaMenuOpen && (
                            <div
                                onMouseDown={(e) => e.preventDefault()}
                                className="absolute left-0 top-full mt-1 w-68 bg-white border border-slate-200 rounded-lg shadow-xl z-40 py-1.5 text-xs max-h-80 overflow-y-auto"
                            >
                                {/* Scope Toggle: Current Paragraph vs. Entire Manuscript */}
                                <div
                                    className="px-3 py-1.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
						<span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
							Apply To:
							</span>
                                    <div
                                        className="inline-flex rounded border border-slate-200 bg-white p-0.5 text-[10px] font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setApplyParaToAll(false)}
                                            className={`px-2 py-0.5 rounded-xs transition ${
                                                !applyParaToAll
                                                    ? "bg-[#0a3d62] text-white"
                                                    : "text-slate-600 hover:text-slate-900"
                                            }`}
                                        >
                                            Selection
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setApplyParaToAll(true)}
                                            className={`px-2 py-0.5 rounded-xs transition ${
                                                applyParaToAll
                                                    ? "bg-[#0a3d62] text-white"
                                                    : "text-slate-600 hover:text-slate-900"
                                            }`}
                                        >
                                            All Paragraphs
                                        </button>
                                    </div>
                                </div>

                                {PARAGRAPH_STYLE_PRESETS.map((preset) => (
                                    <button
                                        key={preset.key}
                                        type="button"
                                        onClick={() => {
                                            handleApplyParagraphPreset(preset.key);
                                            setIsParaMenuOpen(false);
                                        }}
                                        className="w-full px-3 py-2 text-left hover:bg-[#f4fafe] flex flex-col gap-0.5 transition border-b border-slate-50 last:border-b-0"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-slate-800">{preset.label}</span>
                                            {preset.badge && (
                                                <span
                                                    className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
								{preset.badge}
							</span>
                                            )}
                                        </div>
                                        <span className="text-[11px] text-slate-500 leading-snug">
						{preset.description}
						</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {showHeaderFooterBar && (
                        <div
                            className="shrink-0 z-10 bg-slate-50 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-3 text-xs">
                            <label className="flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={activeLayout.showPageNumbers}
                                    onChange={(e) =>
                                        updateLayout({showPageNumbers: e.target.checked})
                                    }
                                    className="rounded border-slate-300 text-[#0a3d62]"
                                />
                                Page Numbers
                            </label>

                            <select
                                value={activeLayout.pageNumberStyle}
                                disabled={!activeLayout.showPageNumbers}
                                onChange={(e) =>
                                    updateLayout({
                                        pageNumberStyle: e.target.value as PageNumberStyle,
                                    })
                                }
                                aria-label="Page Number Numeral Style"
                                className="bg-white border border-slate-200 rounded px-2 py-1 text-slate-700 disabled:opacity-50"
                            >
                                <option value="numeric">1, 2, 3 (Arabic)</option>
                                <option value="roman">I, II, III (Roman Upper)</option>
                                <option value="roman-lower">i, ii, iii (Roman Lower)</option>
                            </select>

                            <select
                                value={activeLayout.pageNumberFormat}
                                disabled={!activeLayout.showPageNumbers}
                                onChange={(e) =>
                                    updateLayout({
                                        pageNumberFormat: e.target.value as PageNumberFormat,
                                    })
                                }
                                aria-label="Page Number Format"
                                className="bg-white border border-slate-200 rounded px-2 py-1 text-slate-700 disabled:opacity-50"
                            >
                                <option value="number-only">1</option>
                                <option value="page-x">Page 1</option>
                                <option value="page-x-of-y">Page 1 of {pages.length}</option>
                                <option value="dash-x-dash">— 1 —</option>
                            </select>

                            <select
                                value={activeLayout.pageNumberPosition}
                                disabled={!activeLayout.showPageNumbers}
                                onChange={(e) =>
                                    updateLayout({
                                        pageNumberPosition: e.target.value as PageNumberPosition,
                                    })
                                }
                                aria-label="Page Number Position"
                                className="bg-white border border-slate-200 rounded px-2 py-1 text-slate-700 disabled:opacity-50"
                            >
                                <option value="footer-center">Footer Center</option>
                                <option value="footer-right">Footer Right</option>
                                <option value="footer-left">Footer Left</option>
                                <option value="header-right">Header Right</option>
                            </select>

                            <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={activeLayout.hideNumberOnFirstPage}
                                    disabled={!activeLayout.showPageNumbers}
                                    onChange={(e) =>
                                        updateLayout({hideNumberOnFirstPage: e.target.checked})
                                    }
                                    className="rounded border-slate-300 text-[#0a3d62]"
                                />
                                Hide on Page 1
                            </label>
                        </div>
                    )}

                    <div className="flex items-center gap-2.5 text-xs text-slate-500">
					<span className="tabular-nums">
						{pages.length} {pages.length === 1 ? "Page" : "Pages"} (Est.{" "}
                        {estimatedPages})
					</span>
                    </div>
                </div>
                {/* Isolated Scrollable Page Desk */}
                <div
                    ref={deskRef}
                    onClick={() => {
                        clearSelectedTable();
                        clearSelectedImage();
                        setActiveInlinePopover(null)
                    }}
                    className="relative flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain p-3 pb-16 sm:p-8 bg-slate-200/75"
                >
                    {selectedImage && (
                        <div
                            style={{
                                top: `${selectedImage.top}px`,
                                left: `${selectedImage.left}px`,
                                transform: "translateX(-50%)",
                            }}
                            onMouseDown={(e) => e.preventDefault()}
                            className="absolute z-30 bg-slate-900 text-white rounded-lg shadow-xl px-2.5 py-1.5 flex items-center gap-1.5 text-xs border border-slate-700"
                        >
                            {(["35%", "60%", "100%"] as const).map((size) => (
                                <button
                                    key={size}
                                    type="button"
                                    onClick={() => handleResizeSelectedImage(size)}
                                    className="px-1.5 py-0.5 rounded hover:bg-slate-700 font-medium tabular-nums"
                                >
                                    {size}
                                </button>
                            ))}

                            <span className="h-3.5 w-px bg-slate-700 mx-0.5"/>
                            <button
                                type="button"
                                onClick={() => handleAlignSelectedImage("left")}
                                title="Align Image Left"
                                className="p-1 rounded hover:bg-slate-700"
                            >
                                <AlignLeft className="w-3.5 h-3.5"/>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleAlignSelectedImage("center")}
                                title="Align Image Center"
                                className="p-1 rounded hover:bg-slate-700"
                            >
                                <AlignCenter className="w-3.5 h-3.5"/>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleAlignSelectedImage("right")}
                                title="Align Image Right"
                                className="p-1 rounded hover:bg-slate-700"
                            >
                                <AlignRight className="w-3.5 h-3.5"/>
                            </button>

                            <span className="h-3.5 w-px bg-slate-700 mx-0.5"/>
                            <button
                                type="button"
                                onClick={() => replaceImageInputRef.current?.click()}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                Replace
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteSelectedImage}
                                className="px-2 py-0.5 rounded bg-rose-600/90 hover:bg-rose-600 text-white font-medium"
                            >
                                Delete
                            </button>
                        </div>
                    )}


                    {selectedTable && (
                        <div
                            style={{
                                top: `${selectedTable.top}px`,
                                left: `${selectedTable.left}px`,
                                transform: "translateX(-50%)",
                            }}
                            onMouseDown={(e) => e.preventDefault()}
                            className="absolute z-30 bg-slate-900 text-white rounded-lg shadow-xl px-2.5 py-1.5 flex items-center gap-1.5 text-xs border border-slate-700 whitespace-nowrap"
                        >
                            <button
                                type="button"
                                onClick={() => handleTableAction("addRow")}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                            >
                                + Row
                            </button>
                            <button
                                type="button"
                                onClick={() => handleTableAction("deleteRow")}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                − Row
                            </button>

                            <span className="h-3.5 w-px bg-slate-700 mx-0.5"/>

                            <button
                                type="button"
                                onClick={() => handleTableAction("addCol")}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                            >
                                + Col
                            </button>
                            <button
                                type="button"
                                onClick={() => handleTableAction("deleteCol")}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                                − Col
                            </button>

                            <span className="h-3.5 w-px bg-slate-700 mx-0.5"/>

                            <button
                                type="button"
                                onClick={() => handleTableAction("deleteTable")}
                                className="px-2 py-0.5 rounded bg-rose-600/90 hover:bg-rose-600 text-white font-medium"
                            >
                                Delete Table
                            </button>
                        </div>
                    )}

                    {activeInlinePopover && (
                        <div
                            style={{
                                top: `${activeInlinePopover.top}px`,
                                left: `${activeInlinePopover.left}px`,
                                transform: "translateX(-50%)",
                            }}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute z-40 w-72 bg-white border border-slate-200 rounded-xl shadow-2xl p-3 flex flex-col gap-2 text-xs"
                        >
                            <div className="flex items-center justify-between gap-2">
								<span
                                    className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
									{activeInlinePopover.suggestion.category}
								</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const sug = activeInlinePopover.suggestion;
                                        if (sug.id.startsWith("live-")) {
                                            setIgnoredLiveIds((prev) => new Set(prev).add(sug.id));
                                        } else {
                                            onDismissSuggestion?.(sug.id);
                                        }
                                        setActiveInlinePopover(null);
                                    }}
                                    className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    Ignore
                                </button>
                            </div>

                            <p className="text-[11px] text-slate-600 leading-snug">
                                {activeInlinePopover.suggestion.reason}
                            </p>

                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
								<span className="line-through text-rose-500 truncate max-w-[42%]">
									{activeInlinePopover.suggestion.original}
								</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const sug = activeInlinePopover.suggestion;
                                        const hit = activeHighlightRangesRef.current.find(
                                            (item) => item.suggestion.id === sug.id
                                        );
                                        if (hit && sug.id.startsWith("live-")) {
                                            hit.range.deleteContents();
                                            hit.range.insertNode(document.createTextNode(sug.replacement));
                                            const pageIdx = activePageIdxRef.current;
                                            const pageEl = pageRefs.current[pageIdx];
                                            if (pageEl) handlePageHtmlChange(pageIdx, pageEl.innerHTML);
                                        }
                                        if (!sug.id.startsWith("live-")) {
                                            onAcceptSuggestion?.(sug);
                                        }
                                        setActiveInlinePopover(null);
                                    }}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1 rounded-md truncate max-w-[55%] transition cursor-pointer"
                                >
                                    {activeInlinePopover.suggestion.replacement}
                                </button>
                            </div>
                        </div>
                    )}


                    <div
                        style={{
                            transform: `scale(${zoom / 100})`,
                            transformOrigin: "top center",
                        }}
                        className="flex flex-col items-center gap-7 pb-32"
                    >
                        {pages.map((pageHtml, idx) => {
                            const pageNumber = (chapter.pageStart || 1) + idx;
                            const totalBookPages = Math.max(estimatedPages, (chapter.pageStart || 1) + pages.length - 1)
                            const isFirstPage = idx === 0;
                            const bodyHeight = isFirstPage
                                ? page1BodyHeight
                                : nextPagesBodyHeight;

                            const displayPageNum = activeLayout.showPageNumbers && !(isFirstPage && activeLayout.hideNumberOnFirstPage);

                            const formattedPageNum = formatPageNumber(
                                pageNumber,
                                pages.length,
                                activeLayout.pageNumberStyle,
                                activeLayout.pageNumberFormat
                            )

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
                                        <div
                                            className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 mb-4 text-[11px] text-slate-400 uppercase tracking-widest">
                                            <input
                                                type="text"
                                                value={activeLayout.headerLeft}
                                                onChange={(e) => updateLayout({headerLeft: e.target.value})}
                                                onFocus={(e) => {
                                                    setFormatTarget("header");
                                                    syncFontControls(e.currentTarget);
                                                }}
                                                placeholder={chapter.title}
                                                aria-label="Running Header Left"
                                                style={{
                                                    fontFamily: activeLayout.headerFontFamily,
                                                    fontSize: activeLayout.headerFontSize,
                                                }}
                                                className="w-[48%] bg-transparent border-none p-0 text-[11px] text-slate-400 uppercase tracking-widest focus:text-slate-700 focus:outline-none focus:ring-0"
                                            />
                                            {displayPageNum && activeLayout.pageNumberPosition === "header-right" ? (
                                                <button
                                                    type="button"
                                                    aria-label="Format page number"
                                                    title="Format page number"
                                                    onClick={(e) => {
                                                        setFormatTarget("pageNumber");
                                                        syncFontControls(e.currentTarget);
                                                    }}
                                                    style={{
                                                        fontFamily: activeLayout.pageNumberFontFamily,
                                                        fontSize: activeLayout.pageNumberFontSize,
                                                    }}
                                                    className="tabular-nums font-medium text-slate-500 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0a3d62]"
                                                >
                                                    {formattedPageNum}
                                                </button>
                                            ) : (
                                                <input
                                                    type="text"
                                                    value={activeLayout.headerRight}
                                                    onChange={(e) => updateLayout({headerRight: e.target.value})}
                                                    onFocus={(e) => {
                                                        setFormatTarget("header");
                                                        syncFontControls(e.currentTarget);
                                                    }}
                                                    placeholder={bookTitle}
                                                    aria-label="Running Header Right"
                                                    style={{
                                                        fontFamily: activeLayout.headerFontFamily,
                                                        fontSize: activeLayout.headerFontSize,
                                                    }}
                                                    className="w-[48%] bg-transparent border-none p-0 text-right text-[11px] text-slate-400 uppercase tracking-widest focus:text-slate-700 focus:outline-none focus:ring-0"
                                                />
                                            )}
                                        </div>

                                        {isFirstPage && (
                                            <header
                                                ref={firstPageHeaderRef}
                                                className={HEADING_WRAPPER_STYLES[headingStyle]}
                                            >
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
                                                    className={`text-xl font-bold text-slate-900 bg-transparent border-none p-0 focus:outline-none focus:ring-0 w-full ${
                                                        headingStyle === "minimal-centered" || headingStyle === "ornamental-chapter"
                                                            ? "text-center"
                                                            : "text-left"
                                                    }`}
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
                                            onMouseUp={() => captureSelection(idx)}
                                            onKeyUp={() => captureSelection(idx)}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const target = e.target as HTMLElement;
                                                const tableCell = target.closest("td, th") as HTMLTableCellElement | null;

                                                if (target.tagName === "IMG") {
                                                    clearSelectedTable();
                                                    setActiveInlinePopover(null);
                                                    updateSelectedImagePosition(target as HTMLImageElement, idx);
                                                    return;
                                                }
                                                if (tableCell) {
                                                    clearSelectedImage();
                                                    setActiveInlinePopover(null);
                                                    updateSelectedTablePosition(tableCell, idx);
                                                    return;
                                                }

                                                clearSelectedImage();
                                                clearSelectedTable();

                                                const desk = deskRef.current;
                                                if (desk && activeHighlightRangesRef.current.length > 0) {
                                                    const point = document.caretPositionFromPoint?.(e.clientX, e.clientY);
                                                    if (point) {
                                                        const hit = activeHighlightRangesRef.current.find(({range}) =>
                                                            range.isPointInRange(point.offsetNode, point.offset)
                                                        );
                                                        if (hit) {
                                                            const rect = hit.range.getBoundingClientRect();
                                                            const deskRect = desk.getBoundingClientRect();
                                                            setActiveInlinePopover({
                                                                suggestion: hit.suggestion,
                                                                top: Math.max(12, rect.top - deskRect.top + desk.scrollTop - 92),
                                                                left: Math.max(150, rect.left - deskRect.left + rect.width / 2),
                                                            });
                                                            return;
                                                        }
                                                    }
                                                }
                                                setActiveInlinePopover(null);
                                            }}

                                            onPaste={(e) => handlePaste(e, idx)}
                                            contentEditable
                                            suppressContentEditableWarning
                                            spellCheck={true}
                                            data-gramm="false"
                                            data-gramm_editor="false"
                                            role="textbox"
                                            aria-multiline="true"
                                            aria-label={`Page ${pageNumber} Editor`}
                                            onFocus={() => {
                                                activePageIdxRef.current = idx;
                                                setFormatTarget("body");
                                            }}
                                            onInput={(e) =>
                                                handlePageHtmlChange(idx, e.currentTarget.innerHTML)
                                            }
                                            onKeyDown={(e) => handlePageKeyDown(e, idx)}
                                            style={{
                                                height: `${bodyHeight}px`,
                                                fontSize: `${BASE_FONT_SIZE}px`,
                                                lineHeight: `${computedLineHeight}px`,
                                                fontFamily: "'Lora', Georgia, serif",
                                                flexShrink: 0,
                                            }}
                                            data-placeholder={
                                                isFirstPage
                                                    ? "Begin typing or upload a manuscript..."
                                                    : ""
                                            }
                                            className={`w-full overflow-hidden outline-none text-slate-800 whitespace-pre-wrap break-words text-justify empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 [&_p]:mb-2.5 ${
                                                INLINE_H1_STYLES[headingStyle]
                                            } [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-slate-800 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-1.5 [&_li]:my-0.5 [&_blockquote]:ml-6 [&_blockquote]:pl-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_u]:underline [&_s]:line-through [&_strike]:line-through [&_img]:cursor-pointer [&_img]:object-contain [&_img]:h-auto [&_img]:transition-all hover:[&_img]:ring-2 hover:[&_img]:ring-[#0a3d62]/50 ${
                                                isFirstPage && dropCapsEnabled
                                                    ? "first-letter:text-4xl first-letter:font-bold first-letter:text-[#0a3d62] first-letter:mr-1"
                                                    : ""
                                            }`}

                                        />
                                    </div>

                                    <footer
                                        className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-400">
                                        {displayPageNum && activeLayout.pageNumberPosition === "footer-left" && (
                                            <button
                                                type="button"
                                                aria-label="Format page number"
                                                title="Format page number"
                                                onClick={(e) => {
                                                    setFormatTarget("pageNumber");
                                                    syncFontControls(e.currentTarget);
                                                }}
                                                style={{
                                                    fontFamily: activeLayout.pageNumberFontFamily,
                                                    fontSize: activeLayout.pageNumberFontSize,
                                                }}
                                                className="tabular-nums font-medium text-slate-500 shrink-0 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0a3d62]"
                                            >
                                                {formattedPageNum}
                                            </button>
                                        )}

                                        <input
                                            type="text"
                                            value={activeLayout.footerText}
                                            onChange={(e) => updateLayout({footerText: e.target.value})}
                                            onFocus={(e) => {
                                                setFormatTarget("footer");
                                                syncFontControls(e.currentTarget);
                                            }}
                                            placeholder="Click to edit running footer..."
                                            aria-label="Running Footer Text"
                                            style={{
                                                fontFamily: activeLayout.footerFontFamily,
                                                fontSize: activeLayout.footerFontSize,
                                            }}
                                            className={`flex-1 bg-transparent border-none p-0 text-[11px] text-slate-400 placeholder:text-slate-300 focus:text-slate-600 focus:outline-none focus:ring-0 ${
                                                activeLayout.pageNumberPosition === "footer-center"
                                                    ? "text-left max-w-[35%]"
                                                    : "text-left"
                                            }`}
                                        />

                                        {displayPageNum && activeLayout.pageNumberPosition === "footer-center" && (
                                            <button
                                                type="button"
                                                aria-label="Format page number"
                                                title="Format page number"
                                                onClick={(e) => {
                                                    setFormatTarget("pageNumber");
                                                    syncFontControls(e.currentTarget);
                                                }}
                                                style={{
                                                    fontFamily: activeLayout.pageNumberFontFamily,
                                                    fontSize: activeLayout.pageNumberFontSize,
                                                }}
                                                className="tabular-nums font-medium text-slate-500 mx-auto shrink-0 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0a3d62]"
                                            >
                                                {formattedPageNum}
                                            </button>
                                        )}

                                        {displayPageNum && activeLayout.pageNumberPosition === "footer-right" && (
                                            <button
                                                type="button"
                                                aria-label="Format page number"
                                                title="Format page number"
                                                onClick={(e) => {
                                                    setFormatTarget("pageNumber");
                                                    syncFontControls(e.currentTarget);
                                                }}
                                                style={{
                                                    fontFamily: activeLayout.pageNumberFontFamily,
                                                    fontSize: activeLayout.pageNumberFontSize,
                                                }}
                                                className="tabular-nums font-medium text-slate-500 shrink-0 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0a3d62]"
                                            >
                                                {formattedPageNum}
                                            </button>
                                        )}
                                    </footer>
                                </article>
                            );
                        })}
                    </div>
                </div>
            </div>
        );
    });

export default ManuscriptEditor;
