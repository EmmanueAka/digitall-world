"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
	AISuggestion,
	Chapter,
	CoverThemeKey,
	INITIAL_CHAPTERS,
	INITIAL_SUGGESTIONS,
	InspectorTab,
	PaperStock,
	PageLayoutConfig,
	TrimSize,
	WorkspaceMode,
	BookTemplateKey,
	BOOK_INTERIOR_TEMPLATES,
	HeadingStyleKey,
	BindingType,
	CoverBackgroundKey,
	SpineDesignKey,
	CoverDesignState,
	DEFAULT_COVER_DESIGN_STATE
} from "../types";
import { loadProjectFromDB, saveProjectToDB} from "@/utils/projectStorage";
import {CHAPTER_PATTERN, parseManuscriptFile, splitIntoChapters} from "@/utils/documentParser";
import {resolveMediaUrlsInHtml, uploadBlobToCloudflareR2} from "@/utils/mediaStore";
import {detectAndBeautifyFrontMatter} from "@/utils/frontMatterStyle";
import { createClient } from "@/utils/supabase/client";
import { loadProjectFromCloudOrLocal, saveProjectToCloudOrLocal} from "@/utils/projectStorage";
import {
	exportBookAsEpub,
	exportBookBundleAsZip,
	exportBookAsWordDoc,
	exportBookAsTxt,
} from "@/utils/bookExporter";
import { User } from "@supabase/supabase-js";
import {logEditorialTelemetry} from "@/utils/editorialTelemetry";


interface SavedBookProject {
	allowAiLearning?: boolean;
	bookTitle?: string;
	subtitle?: string;
	fileName?: string;
	chapters?: Chapter[];
	activeChapterId?: string;
	dropCapsEnabled?: boolean;
	bindingType?: BindingType;
	headingStyle?: HeadingStyleKey;
	trimSize?: TrimSize;
	paperStock?: PaperStock;
	pageLayout?: PageLayoutConfig;
	lineSpacing?: number;
	coverTheme?: CoverThemeKey;
	coverBackground?: CoverBackgroundKey;
	spineDesign?: SpineDesignKey;
	coverDesign?: Partial<CoverDesignState>;
	backBlurb?: string;
	authorName?: string;
	authorBio?: string;
	retailPrice?: string;
	isPublishedToStore?: boolean;
	updatedAt?: number;
}


export interface ChapterEditorialInsights {
	dominantMood: string;
	authorIntent: string;
	recommendedApproach: string;
	moodToneTags: string[];
	pacingScore: number;
	hookScore: number;
	engagementTip: string;
}

export function useBookProject(projectId: string) {
	const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("edit");
	const [inspectorTab, setInspectorTab] = useState<InspectorTab>("ai-edit");
	const [saveStatus, setSaveStatus] = useState<"Saved" | "Saving..." | "AI Scanning...">("Saved");
	const [currentUser, setCurrentUser] = useState<User | null>(null);
	const [allowAiLearning, setAllowAiLearning] = useState<boolean>(true)

	const [editorialInsights, setEditorialInsights] = useState<ChapterEditorialInsights | null>(null);

	const lastAutoScannedTextRef = useRef<string>("")

	const [bookTitle, setBookTitle] = useState(
		projectId === "quantum-horizon" ? "The Quantum Horizon" : "Untitled Manuscript"
	);
	const [subtitle, setSubtitle] = useState("Architectural Patterns in Modern Publishing");
	const [fileName, setFileName] = useState("manuscript_v3_final.docx");
	const [chapters, setChapters] = useState<Chapter[]>(INITIAL_CHAPTERS);
	const [activeChapterId, setActiveChapterId] = useState<string>("ch-2");

	const [dropCapsEnabled, setDropCapsEnabled] = useState(false);
	const [trimSize, setTrimSize] = useState<TrimSize>('6" × 9"');
	const [paperStock, setPaperStock] = useState<PaperStock>("60# Cream");


	const [lineSpacing, setLineSpacing] = useState<number>(1.62)

	const [suggestions, setSuggestions] = useState<AISuggestion[]>(INITIAL_SUGGESTIONS);

	const [headingStyle, setHeadingStyle] = useState<HeadingStyleKey>("classic-serif")

	const [bindingType, setBindingType] = useState<BindingType>("perfect-bound")

	const [originalityScore, setOriginalityScore] = useState<number | null>(null)

	//pagination
	const [pageLayout, setPageLayout] = useState<PageLayoutConfig>({
		headerLeft: "", // Blank defaults to active chapter.title
		headerRight: "", // Blank defaults to bookTitle
		footerText: "",
		showPageNumbers: true,
		pageNumberStyle: "numeric",
		pageNumberFormat: "number-only",
		pageNumberPosition: "footer-center",
		hideNumberOnFirstPage: false,
	});

	const isCloudDirtyRef = useRef(false);

	const [coverBackground, setCoverBackground] = useState<CoverBackgroundKey>("royal-navy")
	const [spineDesign, setSpineDesign] = useState<SpineDesignKey>("classic-solid")


	const [coverTheme, setCoverTheme] = useState<CoverThemeKey>("navy-amber");
	const [backBlurb, setBackBlurb] = useState(
		"From structural manuscript editing to balanced page grids and wraparound cover art, this edition reveals how modern digital publishing teams craft books built to last."
	);
	const [authorName, setAuthorName] = useState("Dr. Elena Vance");
	const [authorBio, setAuthorBio] = useState(
		"Editorial director & typographer with 15 years in digital publishing."
	);
	const [retailPrice, setRetailPrice] = useState("24.99");

	const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
	const [isPublishedToStore, setIsPublishedToStore] = useState(false);

	const [coverDesign, setCoverDesign] = useState<CoverDesignState>(DEFAULT_COVER_DESIGN_STATE)
	const [sourceFileUrl, setSourceFileUrl] = useState<string | null>(null)


	// Track whether localStorage restoration has committed to state
	const [isHydrated, setIsHydrated] = useState(false);
	const [isUploadingFile, setIsUploadingFile] = useState(false)
	const [loadingMessage, setLoadingMessage] = useState("Opening project...")
	const skipNextSaveRef = useRef(true);
	const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const latestPayloadRef = useRef<Record<string, unknown>>({});

	const storageKey = `digitall_book_project_${projectId}`;

	const activeChapter = useMemo(
		() => chapters.find((c) => c.id === activeChapterId) || chapters[0],
		[chapters, activeChapterId]
	);

	const totalWordCount = useMemo(() => {
		return chapters.reduce(
			(acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
			0
		);
	}, [chapters]);

	const estimatedPages = Math.max(1, Math.ceil(totalWordCount / 250));

	const triggerSave = (status: "Saving..." | "AI Scanning..." = "Saving...") => {
		if (status === "AI Scanning...") {
			setSaveStatus("AI Scanning...");
			setTimeout(() => setSaveStatus("Saved"), 800);
		}
	};

	const hasSpine = bindingType === "perfect-bound" || bindingType === "casebound-hard";
	const spineWidth = hasSpine ? (estimatedPages * (paperStock === "60# Cream" ? 0.00225 : 0.002)).toFixed(2) : "0.00";


	const archiveWorkingManuscriptToR2 = async (): Promise<string | null> => {
		// If the original uploaded file was already archived to R2, keep it unless chapters were edited
		const snapshotPayload = {
			projectId,
			bookTitle,
			subtitle,
			authorName,
			trimSize,
			paperStock,
			lineSpacing,
			headingStyle,
			pageLayout,
			coverDesign,
			chapters,
			archivedAt: new Date().toISOString(),
		};

		const jsonBlob = new Blob([JSON.stringify(snapshotPayload, null, 2)], {
			type: "application/json",
		});
		const safeTitle = (bookTitle || "Manuscript").replace(/[^a-zA-Z0-9_-]/g, "_");
		const r2ManuscriptUrl = await uploadBlobToCloudflareR2(
			jsonBlob,
			`${safeTitle}_manuscript_snapshot.json`,
			"manuscript-snapshots"
		);

		if (r2ManuscriptUrl) {
			setSourceFileUrl(r2ManuscriptUrl);
			const supabase = createClient();
			const {
				data: { user },
			} = await supabase.auth.getUser();

			if (user) {
				const { error } = await supabase.from("book_projects").upsert(
					{
						id: projectId,
						user_id: user.id,
						book_title: bookTitle || "Untitled Manuscript",
						source_file_url: r2ManuscriptUrl,
						updated_at: new Date().toISOString(),
					},
					{ onConflict: "id" }
				);
				if (error) console.error("[Supabase] Failed to save source_file_url:", error.message);
			}
		}

		return r2ManuscriptUrl;

	};


	const handleApplyBookTemplate = (templateKey: BookTemplateKey) => {
		const tpl = BOOK_INTERIOR_TEMPLATES.find((t) => t.key === templateKey);
		if(!tpl) return;

		setTrimSize(tpl.trimSize);
		setPaperStock(tpl.paperStock);
		setDropCapsEnabled(tpl.dropCaps);
		setHeadingStyle(tpl.headingStyle);
		setPageLayout((prev => ({...prev, ...tpl.pageLayout})));
	}

	//Track Supabase Auth session
	useEffect(() => {
		const supabase = createClient();
		supabase.auth.getUser().then(({ data }) => setCurrentUser(data.user ?? null));
		const { data: { subscription },
		} = supabase.auth.onAuthStateChange((_event, session) => {
			setCurrentUser(session?.user ?? null)
		})

		return () => subscription.unsubscribe();

	}, []);


	const handleGenerateTOC = (overrideChapters?: Chapter[]) => {
		const chapterList = overrideChapters && overrideChapters.length > 0 ? overrideChapters : chapters;
		const leadChapter = chapterList[0];
		if (!leadChapter) return;

		const tocRows: string[] = [];
		let runningPage = 2; // Page 1 is TOC; chapters begin on Page 2

		for (let cIdx = 0; cIdx < chapterList.length; cIdx++) {
			const chap = chapterList[cIdx];
			const cleanedHtml = (chap.content || "").replace(
				/<section data-toc-block="true"[\s\S]*?<\/section>(?:<div data-page-break="true"><\/div>)?/gi,
				""
			);

			const parser = new DOMParser();
			const doc = parser.parseFromString(`<div>${cleanedHtml}</div>`, "text/html");
			const root = doc.body.firstElementChild;
			if (!root) continue;

			const wordsInChap = (root.textContent || "").trim().split(/\s+/).filter(Boolean).length;
			const contributorAttr = root
				.querySelector("[data-contributor-name]")
				?.getAttribute("data-contributor-name")
				?.trim();

			// Add the Chapter / Journal Paper Pane itself to the TOC
			if (chap.title) {
				const byline = contributorAttr
					? ` <span style="font-weight:400;font-style:italic;color:#475569;">— ${contributorAttr}</span>`
					: "";
				tocRows.push(
					`<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-weight:700;border-bottom:1px dotted #cbd5e1;padding:6px 0 3px;"><span>${chap.title}${byline}</span><span style="flex-shrink:0;">${runningPage}</span></div>`
				);
			}

			// Also include any internal H1 / H2 / H3 subheadings inside that chapter
			let wordsOnPage = 0;
			let localPage = runningPage;
			for (const el of Array.from(root.querySelectorAll("h1, h2, h3"))) {
				const text = (el.textContent || "").replace(/\s+/g, " ").trim();
				if (!text || text.toLowerCase() === chap.title.toLowerCase()) continue;

				const tag = el.tagName;
				const indentPx = tag === "H3" ? 28 : 14;
				const fontSize = tag === "H3" ? "12px" : "13px";
				tocRows.push(
					`<div style="display:flex;justify-content:space-between;padding:2px 0 2px ${indentPx}px;font-size:${fontSize};color:#475569;"><span>${text}</span><span>${localPage}</span></div>`
				);

				wordsOnPage += text.split(/\s+/).filter(Boolean).length;
				if (wordsOnPage >= 250) {
					localPage += Math.floor(wordsOnPage / 250);
					wordsOnPage %= 250;
				}
			}

			runningPage += Math.max(1, Math.ceil(wordsInChap / 250));
		}

		const leadCleaned = (leadChapter.content || "").replace(
			/<section data-toc-block="true"[\s\S]*?<\/section>(?:<div data-page-break="true"><\/div>)?/gi,
			""
		);
		const tocBlock = `<section data-toc-block="true" style="margin-bottom:16px;"><h2 style="margin-bottom:12px;letter-spacing:0.08em;text-transform:uppercase;font-size:14px;font-weight:700;">Table of Contents</h2>${tocRows.join("")}</section><div data-page-break="true"></div>`;

		const updatedChapters = chapterList.map((ch, idx) =>
			idx === 0 ? { ...ch, content: `${tocBlock}${leadCleaned}` } : ch
		);

		setChapters(updatedChapters);
		setWorkspaceMode("edit");
	};



	useEffect(() => {
		let isMounted = true;

		loadProjectFromCloudOrLocal<SavedBookProject>(projectId)
			.then(async (saved) => {
				if (!isMounted || !saved) return;
				if (saved.bookTitle) setBookTitle(saved.bookTitle);
				if (saved.subtitle) setSubtitle(saved.subtitle);
				if (saved.fileName) setFileName(saved.fileName);
				if (Array.isArray(saved.chapters) && saved.chapters.length > 0) {
					const hydratedChapters = await Promise.all(
						saved.chapters.map(async (ch: Chapter) => ({
							...ch,
							content: await resolveMediaUrlsInHtml(ch.content),
						}))
					);
					if (isMounted) setChapters(hydratedChapters);
				}
				if (typeof  saved.lineSpacing === "number") setLineSpacing(saved.lineSpacing)
				if (saved.activeChapterId) setActiveChapterId(saved.activeChapterId);
				if (typeof saved.dropCapsEnabled === "boolean") {
					setDropCapsEnabled(saved.dropCapsEnabled);
				}
				if (typeof saved.allowAiLearning === 'boolean'){
					setAllowAiLearning(saved.allowAiLearning);
				}
				if (saved.bindingType) setBindingType(saved.bindingType);
				if (saved.trimSize) setTrimSize(saved.trimSize);
				if (saved.paperStock) setPaperStock(saved.paperStock);
				if (saved.pageLayout) setPageLayout(saved.pageLayout);
				if (saved.coverTheme) setCoverTheme(saved.coverTheme);
				if (saved.backBlurb) setBackBlurb(saved.backBlurb);
				if (saved.authorName) setAuthorName(saved.authorName);
				if (saved.authorBio) setAuthorBio(saved.authorBio);
				if (saved.retailPrice) setRetailPrice(saved.retailPrice);
				if(saved.coverTheme) setCoverTheme(saved.coverTheme);
				if(saved.coverBackground) setCoverBackground(saved.coverBackground);
				if(saved.spineDesign) setSpineDesign(saved.spineDesign);
				if (saved.coverDesign && typeof saved.coverDesign === "object") {

					const savedCover = saved.coverDesign;
					setCoverDesign((prev) => ({
						...DEFAULT_COVER_DESIGN_STATE,
						...prev,
						...savedCover,
						zonesOverrides: {
							...DEFAULT_COVER_DESIGN_STATE.zonesOverrides,
							...(savedCover.zonesOverrides || {}),
						},
						overlayImages: Array.isArray(savedCover.overlayImages)
							? savedCover.overlayImages
							: [],
					}));
				}

				if (typeof saved.isPublishedToStore === "boolean") {
					setIsPublishedToStore(saved.isPublishedToStore);
				}
			})
			.finally(() => {
				if (isMounted) {
					skipNextSaveRef.current = true;
					setIsHydrated(true);
				}
			});

		return () => {
			isMounted = false;
		};
	}, [projectId]);


	const handleUpdateCoverDesign = (updates: Partial<CoverDesignState>) => {
		setCoverDesign((prev) => ({...prev, ...updates}))
	}

// 2. Debounced persistence to IndexedDB 1s after user stops editing
	// 2. Debounced persistence to local IndexedDB 1s after user stops editing (Zero Supabase egress while typing)
	useEffect(() => {
		if (!isHydrated) return;

		const payload: Record<string, unknown> = {
			bookTitle,
			subtitle,
			fileName,
			chapters,
			bindingType,
			headingStyle,
			paperStock,
			activeChapterId,
			dropCapsEnabled,
			coverTheme,
			coverBackground,
			spineDesign,
			coverDesign,
			trimSize,
			pageLayout,
			lineSpacing,
			backBlurb,
			authorName,
			authorBio,
			retailPrice,
			isPublishedToStore,
			allowAiLearning,
			updatedAt: Date.now(),
		};

		latestPayloadRef.current = payload;

		if (skipNextSaveRef.current) {
			skipNextSaveRef.current = false;
			return;
		}

		isCloudDirtyRef.current = true;
		if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

		saveTimerRef.current = setTimeout(async () => {
			setSaveStatus("Saving...");
			await saveProjectToDB(`digitall_book_project_${projectId}`, latestPayloadRef.current);
			saveTimerRef.current = setTimeout(() => {
				setSaveStatus("Saved");
			}, 400);
		}, 3500);

		return () => {
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
		};
	}, [

		isHydrated,
		storageKey,
		bookTitle,
		subtitle,
		fileName,
		chapters,
		activeChapterId,
		dropCapsEnabled,
		trimSize,
		coverBackground,
		spineDesign,
		coverDesign,
		paperStock,
		pageLayout,
		bindingType,
		headingStyle,
		lineSpacing,
		coverTheme,
		backBlurb,
		authorName,
		authorBio,
		retailPrice,
		isPublishedToStore,
		projectId,
		currentUser,
		allowAiLearning,
	]);

	useEffect(() => {
		if(!isHydrated) return;

		const flushCloudIfDirty = () => {
			if (!isCloudDirtyRef.current || !currentUser) return;
			if (Object.keys(latestPayloadRef.current).length === 0) return;
			isCloudDirtyRef.current = false;
			void saveProjectToCloudOrLocal(projectId, latestPayloadRef.current)
		}
		const handleVisibilityChange = () => {
			if (document.visibilityState === 'hidden') flushCloudIfDirty()
		}

		window.addEventListener("pagehide", flushCloudIfDirty);
		document.addEventListener("visibilitychange", handleVisibilityChange);

		return () => {
			window.removeEventListener("pagehide", flushCloudIfDirty);
			document.removeEventListener("visibilitychange", handleVisibilityChange)
		};

	}, [isHydrated, projectId, currentUser]);

	const syncNowToCloud = async () => {
		setSaveStatus("Saving...");
		const snapshot = {
			...latestPayloadRef.current,
			allowAiLearning,
			updatedAt: Date.now(),
		};
		latestPayloadRef.current = snapshot;
		await saveProjectToCloudOrLocal(projectId, snapshot)
		isCloudDirtyRef.current = false;
		setSaveStatus("Saved")
	}

	const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		setFileName(file.name);
		setSaveStatus("Saving...");
		setIsUploadingFile(true);
		setLoadingMessage(`Importing "${file.name}" & extracting figures...`)

		try {
			const extractedText = await parseManuscriptFile(file);

			if (extractedText.trim().length > 0) {
				const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
				const parsedChapters = splitIntoChapters(extractedText, cleanTitle);
				parsedChapters[0].content = detectAndBeautifyFrontMatter(
					parsedChapters[0].content,
					"classic-literary"
				);

				setChapters(parsedChapters);
				setBookTitle(cleanTitle);
				setActiveChapterId(parsedChapters[0].id);
				setWorkspaceMode("edit");
			}
		} catch (error) {
			console.error("Failed to parse manuscript file:", error);
			alert("Could not read this file. Please ensure it is a valid .docx, .pdf, .epub, .md, or .txt file.");
		} finally {
			setSaveStatus("Saved");
			setIsUploadingFile(false)
			e.target.value = "";
		}
	};

	const handleUpdateChapter = (id: string, updates: Partial<Chapter>) => {
		setChapters((prev) => prev.map((ch) => (ch.id === id ? { ...ch, ...updates } : ch)));
	};

	const handleAddChapter = () => {
		const nextNum = chapters.length + 1;
		const newChap: Chapter = {
			id: `ch-${Date.now()}`,
			title: `Ch. ${nextNum}: Untitled Chapter`,
			subtitle: `Section ${nextNum}.1`,
			pageStart: estimatedPages,
			content: "Start writing your new chapter here...",
		};
		setChapters((prev) => [...prev, newChap]);
		setActiveChapterId(newChap.id);
		setWorkspaceMode("edit");
	};
	const handleMergeSubmissionChapter = (sub: {
		id: string;
		section_title: string;
		contributor_name: string;
		institution?: string | null;
		aligned_html: string;
		submission_type: "co-author-branch" | "journal-paper";
	}) => {
		const chapterId = `sub-${sub.id}`;
		const subtitleText =
			sub.submission_type === "journal-paper"
				? `By ${sub.contributor_name}${sub.institution ? ` • ${sub.institution}` : ""}`
				: `Co-Author: ${sub.contributor_name}`;

		// Strip leading page-break div since each Chapter pane starts on its own page automatically
		const cleanChapterHtml = sub.aligned_html.replace(
			/^<div data-page-break="true"><\/div>/i,
			""
		);

		let nextChapters: Chapter[] = [];
		setChapters((prev) => {
			const existingIdx = prev.findIndex((c) => c.id === chapterId);
			if (existingIdx !== -1) {
				// Update existing author pane in-place without affecting any other author's chapter
				nextChapters = prev.map((c, idx) =>
					idx === existingIdx
						? {
							...c,
							title: sub.section_title,
							subtitle: subtitleText,
							content: cleanChapterHtml,
						}
						: c
				);
			} else {
				// Append as the next chapter pane in the book
				const newChapter: Chapter = {
					id: chapterId,
					title: sub.section_title,
					subtitle: subtitleText,
					pageStart: estimatedPages + 1,
					content: cleanChapterHtml,
				};
				nextChapters = [...prev, newChapter];
			}
			return nextChapters;
		});

		// Automatically switch the editor screen to this newly merged/updated chapter pane
		setActiveChapterId(chapterId);
		setWorkspaceMode("edit");

		// Rebuild TOC across all chapters using the fresh list
		setTimeout(() => {
			handleGenerateTOC(nextChapters);
		}, 50);
	};




	const handleAcceptSuggestion = (suggestion: AISuggestion) => {
		if (!activeChapter) return;

		const parser = new DOMParser();
		const doc = parser.parseFromString(`<div>${activeChapter.content}</div>`, "text/html");
		const root = doc.body.firstElementChild;

		if (root) {
			const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
			let node = walker.nextNode() as Text | null;
			while (node) {
				const val = node.textContent || "";
				const idx = val.indexOf(suggestion.original);
				if (idx !== -1) {
					node.textContent =
						val.slice(0, idx) +
						suggestion.replacement +
						val.slice(idx + suggestion.original.length);
					break;
				}
				node = walker.nextNode() as Text | null;
			}
			handleUpdateChapter(activeChapter.id, { content: root.innerHTML });
		}

		setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));

		void logEditorialTelemetry({
			allowAiLearning,
			detectedMood: editorialInsights?.dominantMood,
			eventType: "ai_edit_accepted",
			beforeSnippet: suggestion.original,
			afterSnippet: suggestion.replacement,
			designSnapshot: {
				trimSize,
				headingStyle,
				lineSpacing,
				coverTheme,
			},
		})
	};

	const handleAcceptAllSuggestions = () => {
		if (!activeChapter || suggestions.length === 0) return;

		const parser = new DOMParser();
		const doc = parser.parseFromString(`<div>${activeChapter.content}</div>`, "text/html");
		const root = doc.body.firstElementChild;

		if (root) {
			for (const sug of suggestions) {
				const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
				let node = walker.nextNode() as Text | null;
				while (node) {
					const val = node.textContent || "";
					const idx = val.indexOf(sug.original);
					if (idx !== -1) {
						node.textContent =
							val.slice(0, idx) + sug.replacement + val.slice(idx + sug.original.length);
						break;
					}
					node = walker.nextNode() as Text | null;
				}
			}
			handleUpdateChapter(activeChapter.id, { content: root.innerHTML });
		}

		setSuggestions([]);
	};

	const handleDismissSuggestion = (id: string) => {

		const dismissed = suggestions.find((s) => s.id === id);
		if (dismissed) {
			void logEditorialTelemetry({
				allowAiLearning,
				detectedMood: editorialInsights?.dominantMood,
				eventType: "ai_edit_rejected",
				beforeSnippet: dismissed.original,
				afterSnippet: dismissed.replacement,
			})
		}
		setSuggestions((prev) => prev.filter((s) => s.id !== id));
	};

	const [isScanningAI, setIsScanningAI] = useState(false);

	const handleRunAIScan = async () => {
		if (!activeChapter?.content) return;

		setWorkspaceMode("edit");
		setInspectorTab("ai-edit");
		setIsScanningAI(true);
		setSaveStatus("AI Scanning...");

		try {
			const parser = new DOMParser();
			const doc = parser.parseFromString(`<div>${activeChapter.content}</div>`, "text/html");
			const plainText = (doc.body.textContent || "").replace(/\s+/g, " ").trim();

			const res = await fetch("/api/ai-edit", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ text: plainText }),
			});

			if (res.ok) {
				const data = await res.json();
				if (data.insights){
					setEditorialInsights(data.insights)
				}
				if (Array.isArray(data.suggestions)) {
					setSuggestions(data.suggestions);
				}
				if (typeof data.originalityScore === "number") {
					setOriginalityScore(data.originalityScore);
				}
			}
		} catch (err) {
			console.error("[useBookProject] AI scan failed:", err);
		} finally {
			setIsScanningAI(false);
			setSaveStatus("Saved")
		}
	};

	const handleResetProject = async () => {
		const confirmed = window.confirm(
			"Clear this project and reset to blank manuscript? All current chapters, formatting, and custom cover uploads in this workspace will be deleted."
		);
		if (!confirmed) return;

		setSaveStatus("Saving...");

		const blankChapter: Chapter = {
			id: `ch-${Date.now()}`,
			title: "Chapter 1",
			subtitle: "",
			pageStart: 1,
			content: "<p>Start writing your book here...</p>",
		};

		setBookTitle("Untitled Manuscript");
		setSubtitle("");
		setFileName("untitled_manuscript.docx");
		setChapters([blankChapter]);
		setActiveChapterId(blankChapter.id);
		setSuggestions([]);
		setEditorialInsights(null);
		setOriginalityScore(null);
		setDropCapsEnabled(false);
		setTrimSize('6" × 9"');
		setPaperStock("60# Cream");
		setLineSpacing(1.62);
		setHeadingStyle("classic-serif");
		setBindingType("perfect-bound");
		setCoverTheme("navy-amber");
		setCoverBackground("royal-navy");
		setSpineDesign("classic-solid");
		setCoverDesign(DEFAULT_COVER_DESIGN_STATE);
		setBackBlurb("");
		setAuthorBio("");
		setIsPublishedToStore(false);
		setSourceFileUrl(null);
		setWorkspaceMode("edit");

		try {
			await saveProjectToDB(`digitall_book_project_${projectId}`, {
				bookTitle: "Untitled Manuscript",
				subtitle: "",
				fileName: "untitled_manuscript.docx",
				chapters: [blankChapter],
				activeChapterId: blankChapter.id,
				coverDesign: DEFAULT_COVER_DESIGN_STATE,
				isPublishedToStore: false,
				updatedAt: Date.now(),
			});
		} catch {
			// Ignore local storage errors
		}

		if (currentUser) {
			const supabase = createClient();
			await supabase
				.from("book_projects")
				.update({
					book_title: "Untitled Manuscript",
					subtitle: "",
					source_file_url: null,
					export_zip_url: null,
					export_epub_url: null,
					is_published: false,
					project_data: {
						bookTitle: "Untitled Manuscript",
						chapters: [blankChapter],
						activeChapterId: blankChapter.id,
					},
					updated_at: new Date().toISOString(),
				})
				.eq("id", projectId)
				.eq("user_id", currentUser.id);
		}

		isCloudDirtyRef.current = false;
		setSaveStatus("Saved");
	};


	const handleAIAutoEdit = async () => {
		if (!activeChapter?.content) return;

		setWorkspaceMode("edit");
		setInspectorTab("ai-edit");
		setIsScanningAI(true);
		setSaveStatus("AI Scanning...");

		try {
			const parser = new DOMParser();
			const doc = parser.parseFromString(`<div>${activeChapter.content}</div>`, "text/html");
			const root = doc.body.firstElementChild;
			const plainText = (doc.body.textContent || "").replace(/\s+/g, " ").trim();

			const res = await fetch("/api/ai-edit", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ text: plainText }),
			});

			if (res.ok && root) {
				const data = await res.json();
				const incoming: AISuggestion[] = Array.isArray(data.suggestions)
					? data.suggestions
					: [];

				if (typeof data.originalityScore === "number") {
					setOriginalityScore(data.originalityScore);
				}

				// Auto-apply all grammar, punctuation, clarity, and book typography fixes
				const autoFixable = incoming.filter(
					(s) => s.category !== "Originality & Plagiarism"
				);
				const manualReviewItems = incoming.filter(
					(s) => s.category === "Originality & Plagiarism"
				);

				if (autoFixable.length > 0) {
					for (const sug of autoFixable) {
						const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
						let node = walker.nextNode() as Text | null;
						while (node) {
							const val = node.textContent || "";
							const idx = val.indexOf(sug.original);
							if (idx !== -1) {
								node.textContent =
									val.slice(0, idx) +
									sug.replacement +
									val.slice(idx + sug.original.length);
								break;
							}
							node = walker.nextNode() as Text | null;
						}
					}
					handleUpdateChapter(activeChapter.id, { content: root.innerHTML });
				}

				// Keep only plagiarism/originality flags in the panel for author review
				setSuggestions(manualReviewItems);
			}
		} catch (err) {
			console.error("[useBookProject] AI Auto-Edit failed:", err);
		} finally {
			setIsScanningAI(false);
			setSaveStatus("Saved");
		}
	};

	useEffect(() => {
		if (!isHydrated || !activeChapter?.content || isScanningAI) return
		const parser = new DOMParser();
		const doc = parser.parseFromString(`<div>${activeChapter.content}</div>`, "text/html")
		const plainText = (doc.body.textContent || "").replace(/\s+/g, "").trim();

		const wordCount = plainText.split(/\s+/).filter(Boolean).length
		if(wordCount < 3 || plainText === lastAutoScannedTextRef.current) return;

		const idleTimer = setTimeout(async () => {
			try {
				lastAutoScannedTextRef.current = plainText;
				const res = await fetch("/api/ai-edit", {
					method: "POST",
					headers: { "Content-Type": "application/json"},
					body: JSON.stringify({ text: plainText, mode: "live-companion" })
				});

				if (!res.ok) return;
				const data = await res.json();

				if(data.insights){
					setEditorialInsights(data.insights);
				}
				if(Array.isArray(data.suggestions)){
					setSuggestions(data.suggestions);
				}
				if (typeof  data.originalityScore === "number"){
					setOriginalityScore(data.originalityScore);
				}
			}catch{

			}

		}, 2500)

		return () => clearTimeout(idleTimer)
	}, [isHydrated, activeChapter?.id, activeChapter?.content, isScanningAI]);

	const handleDownloadFile = async (format: "PDF" | "EPUB" | "DOCX" | "TXT") => {
		setSaveStatus("Saving...");
		try {
			await archiveWorkingManuscriptToR2();

			const payload = {
				projectId,
				bookTitle,
				subtitle,
				authorName,
				backBlurb,
				trimSize,
				paperStock,
				headingStyle,
				coverTheme,
				coverBackground,
				lineSpacing,
				dropCapsEnabled,
				pageLayout,
				coverDesign,
				chapters,
			};

			void logEditorialTelemetry({
				allowAiLearning: false,
				detectedMood: editorialInsights?.dominantMood,
				eventType: "design_choice",
				designSnapshot: {
					trimSize,
					paperStock,
					headingStyle,
					lineSpacing,
					dropCapsEnabled,
					coverTheme,
					coverBackground,
					spineDesign,
					exportFormat: format,
				}
			})

			if (format === "PDF") {
				await exportBookBundleAsZip(payload);
			} else if (format === "EPUB") {
				await exportBookAsEpub(payload);
			} else if (format === "DOCX") {
				await exportBookAsWordDoc(payload);
			} else if (format === "TXT") {
				await exportBookAsTxt(payload);
			}
		} finally {
			setSaveStatus("Saved");
		}
	};

	const handleUpdatePageLayout = (updates: Partial<PageLayoutConfig>) =>{
		setPageLayout((prev) => ({...prev, ...updates}));
	}

	const isLoadingProject = !isHydrated || isUploadingFile

	return {
		isLoadingProject,
		loadingMessage,
		currentUser,
		allowAiLearning,
		setAllowAiLearning,
		syncNowToCloud,
		workspaceMode,
		setWorkspaceMode,
		inspectorTab,
		setInspectorTab,
		saveStatus,
		triggerSave,
		bookTitle,
		setBookTitle,
		subtitle,
		setSubtitle,
		fileName,
		chapters,
		activeChapter,
		setActiveChapterId,
		dropCapsEnabled,
		setDropCapsEnabled,
		trimSize,
		setTrimSize,
		bindingType,
		setBindingType,
		headingStyle,
		setHeadingStyle,
		handleApplyBookTemplate,
		handleGenerateTOC,
		pageLayout,
		paperStock,
		setPaperStock,
		handleUpdatePageLayout,
		suggestions,
		isScanningAI,
		originalityScore,
		coverTheme,
		handleResetProject,
		setCoverTheme,
		coverDesign,
		handleUpdateCoverDesign,
		backBlurb,
		setBackBlurb,
		authorName,
		setAuthorName,
		authorBio,
		lineSpacing,
		setLineSpacing,
		setAuthorBio,
		retailPrice,
		setRetailPrice,
		isPublishModalOpen,
		handleMergeSubmissionChapter,
		setIsPublishModalOpen,
		editorialInsights,
		isPublishedToStore,
		setIsPublishedToStore,
		totalWordCount,
		estimatedPages,
		setCoverBackground,
		setSpineDesign,
		spineWidth,
		handleFileUpload,
		handleUpdateChapter,
		handleAddChapter,
		handleAcceptAllSuggestions,
		handleAcceptSuggestion,
		handleDismissSuggestion,
		handleRunAIScan,
		handleDownloadFile,
		coverBackground,
		spineDesign,
		handleAIAutoEdit,
		archiveWorkingManuscriptToR2,
	};
}


