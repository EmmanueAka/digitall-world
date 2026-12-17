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
	TrimSize,
	WorkspaceMode,
} from "../types";
import { parseManuscriptFile, splitIntoChapters } from "@/utils/documentParser";

export function useBookProject(projectId: string) {
	const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("edit");
	const [inspectorTab, setInspectorTab] = useState<InspectorTab>("ai-edit");
	const [saveStatus, setSaveStatus] = useState<"Saved" | "Saving..." | "AI Scanning...">("Saved");

	const [bookTitle, setBookTitle] = useState(
		projectId === "quantum-horizon" ? "The Quantum Horizon" : "Untitled Manuscript"
	);
	const [subtitle, setSubtitle] = useState("Architectural Patterns in Modern Publishing");
	const [fileName, setFileName] = useState("manuscript_v3_final.docx");
	const [chapters, setChapters] = useState<Chapter[]>(INITIAL_CHAPTERS);
	const [activeChapterId, setActiveChapterId] = useState<string>("ch-2");

	const [dropCapsEnabled, setDropCapsEnabled] = useState(true);
	const [trimSize, setTrimSize] = useState<TrimSize>('6" × 9"');
	const [paperStock, setPaperStock] = useState<PaperStock>("60# Cream");

	const [suggestions, setSuggestions] = useState<AISuggestion[]>(INITIAL_SUGGESTIONS);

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

	// Track whether localStorage restoration has committed to state
	const [isHydrated, setIsHydrated] = useState(false);
	const skipNextSaveRef = useRef(true);
	const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
	const spineWidth = (estimatedPages * (paperStock === "60# Cream" ? 0.00225 : 0.002)).toFixed(2);

	const triggerSave = (status: "Saving..." | "AI Scanning..." = "Saving...") => {
		if (status === "AI Scanning...") {
			setSaveStatus("AI Scanning...");
			setTimeout(() => setSaveStatus("Saved"), 800);
		}
	};

	// 1. Restore saved project from localStorage on mount
	useEffect(() => {
		try {
			const raw = localStorage.getItem(storageKey);
			if (raw) {
				const saved = JSON.parse(raw);
				if (saved.bookTitle) setBookTitle(saved.bookTitle);
				if (saved.subtitle) setSubtitle(saved.subtitle);
				if (saved.fileName) setFileName(saved.fileName);
				if (Array.isArray(saved.chapters) && saved.chapters.length > 0) {
					setChapters(saved.chapters);
				}
				if (saved.activeChapterId) setActiveChapterId(saved.activeChapterId);
				if (typeof saved.dropCapsEnabled === "boolean") {
					setDropCapsEnabled(saved.dropCapsEnabled);
				}
				if (saved.trimSize) setTrimSize(saved.trimSize);
				if (saved.paperStock) setPaperStock(saved.paperStock);
				if (saved.coverTheme) setCoverTheme(saved.coverTheme);
				if (saved.backBlurb) setBackBlurb(saved.backBlurb);
				if (saved.authorName) setAuthorName(saved.authorName);
				if (saved.authorBio) setAuthorBio(saved.authorBio);
				if (saved.retailPrice) setRetailPrice(saved.retailPrice);
				if (typeof saved.isPublishedToStore === "boolean") {
					setIsPublishedToStore(saved.isPublishedToStore);
				}
			}
		} catch (err) {
			console.error("Failed to restore project from localStorage:", err);
		} finally {
			skipNextSaveRef.current = true;
			setIsHydrated(true);
		}
	}, [storageKey]);

	// 2. Debounced persistence 1s after user stops editing
	useEffect(() => {
		if (!isHydrated) return;

		// Skip the initial render right after hydration so we don't re-write restored data
		if (skipNextSaveRef.current) {
			skipNextSaveRef.current = false;
			return;
		}

		if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

		saveTimerRef.current = setTimeout(() => {
			setSaveStatus("Saving...");
			try {
				const payload = {
					bookTitle,
					subtitle,
					fileName,
					chapters,
					activeChapterId,
					dropCapsEnabled,
					trimSize,
					paperStock,
					coverTheme,
					backBlurb,
					authorName,
					authorBio,
					retailPrice,
					isPublishedToStore,
					updatedAt: Date.now(),
				};
				localStorage.setItem(storageKey, JSON.stringify(payload));
			} catch (err) {
				console.error("Failed to save project to localStorage:", err);
			}

			saveTimerRef.current = setTimeout(() => {
				setSaveStatus("Saved");
			}, 400);
		}, 1000);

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
		paperStock,
		coverTheme,
		backBlurb,
		authorName,
		authorBio,
		retailPrice,
		isPublishedToStore,
	]);

	const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		setFileName(file.name);
		setSaveStatus("Saving...");

		try {
			const extractedText = await parseManuscriptFile(file);

			if (extractedText.trim().length > 0) {
				const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
				const parsedChapters = splitIntoChapters(extractedText, cleanTitle);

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

	const handleAcceptSuggestion = (suggestion: AISuggestion) => {
		setChapters((prev) =>
			prev.map((ch) =>
				ch.content.includes(suggestion.original)
					? { ...ch, content: ch.content.replace(suggestion.original, suggestion.replacement) }
					: ch
			)
		);
		setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
	};

	const handleDismissSuggestion = (id: string) => {
		setSuggestions((prev) => prev.filter((s) => s.id !== id));
	};

	const handleRunAIScan = () => {
		setWorkspaceMode("edit");
		setInspectorTab("ai-edit");
		triggerSave("AI Scanning...");
		if (suggestions.length === 0) {
			setSuggestions(INITIAL_SUGGESTIONS);
		}
	};

	const handleDownloadFile = (format: "PDF" | "EPUB" | "TXT") => {
		const compiled = chapters
			.map((ch) => `=== ${ch.title} ===\n\n${ch.content}`)
			.join("\n\n----------------------------------------\n\n");

		const blob = new Blob([`${bookTitle.toUpperCase()}\nby ${authorName}\n\n${compiled}`], {
			type: "text/plain;charset=utf-8",
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `${bookTitle.toLowerCase().replace(/\s+/g, "_")}_${projectId}.${format.toLowerCase()}`;
		link.click();
		URL.revokeObjectURL(url);
	};

	return {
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
		paperStock,
		setPaperStock,
		suggestions,
		coverTheme,
		setCoverTheme,
		backBlurb,
		setBackBlurb,
		authorName,
		setAuthorName,
		authorBio,
		setAuthorBio,
		retailPrice,
		setRetailPrice,
		isPublishModalOpen,
		setIsPublishModalOpen,
		isPublishedToStore,
		setIsPublishedToStore,
		totalWordCount,
		estimatedPages,
		spineWidth,
		handleFileUpload,
		handleUpdateChapter,
		handleAddChapter,
		handleAcceptSuggestion,
		handleDismissSuggestion,
		handleRunAIScan,
		handleDownloadFile,
	};
}
