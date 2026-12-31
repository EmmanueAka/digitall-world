"use client";

import React, { useRef, useState } from "react";
import { useBookProject } from "./hooks/useBookProject";
import StudioHeader from "./StudioHeader";
import ChapterSidebar from "./ChapterSideBar";
import ManuscriptEditor, {ManuscriptEditorHandle} from "./ManuScriptEditor";
import CoverDesigner from "./CoverDesign";
import ReaderPreview from "./StudioReaderPreview";
import StudioInspector from "./StudioInspector";
import PublishModal from "./PublishModal";
import { PanelRightOpen, Loader2 } from 'lucide-react';
import AuthModal from "@/components/studio/AuthModal";
import {buildFrontMatterSectionHtml, detectAndBeautifyFrontMatter} from "@/utils/frontMatterStyle";

interface BookStudioWorkspaceProps {
	projectId: string;
}

export default function BookStudioWorkspace({ projectId }: BookStudioWorkspaceProps) {
	const studio = useBookProject(projectId);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const editorRef = useRef<ManuscriptEditorHandle>(null);
	const [mobilePanel, setMobilePanel] = useState<
		"chapters" | "editor" | "inspector" | "cover" | "preview"
	>("editor");
	const [isDesktopInspectorOpen, setIsDesktopInspectorOpen] = useState(true)

	const openFilePicker = () => {
		fileInputRef.current?.click();
	};

	const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
	const [pendingActionAfterAuth, setPendingActionAfterAuth] = useState<{fn: () => Promise<void> | void;} | null>(null)


	const navigateToAppliedEdit = (replacementText: string, pageHint: number) => {
		studio.setWorkspaceMode("edit")
		setMobilePanel("editor")

		setTimeout(() => {
			editorRef.current?.scrollToText(replacementText, pageHint);
		}, 120);
	};


	return (
		<div
			className="fixed inset-0 h-dvh w-screen overflow-hidden flex flex-col bg-slate-50 text-slate-900 font-sans">
			<input
				ref={fileInputRef}
				type="file"
				accept=".txt,.md,.doc,.docx,.pdf,.epub,.rtf"
				onChange={studio.handleFileUpload}
				className="hidden"
			/>


			{studio.isLoadingProject && (
				<div role="status"
					 aria-live="polite"
					 className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
				>
					<div className='bg-white border-slate-200 rounded-xl shadow-2xl px-6 py-5 max-w-sm w-full flex flex-col items-center text-center gap-3'>
						<div className='w-11 h-11 rounded-full bg-[#f4fafe] border border-sky-200 flex items-center justify-center'>
							<Loader2 className='w-6 h-6 text-[#0a3d62] animate-spin' />
						</div>
						<div className='flex flex-col gap-1'>
							<p className='flex flex-col gap-2'>
								Preparing Your Studio
							</p>
							<p className='text-xs text-slate-500'>
								{studio.loadingMessage}
							</p>
						</div>
					</div>

				</div>
			)}

			{/* Top Header */}
			<StudioHeader
				bookTitle={studio.bookTitle}
				onBookTitleChange={(val) => {
					studio.setBookTitle(val);
					studio.triggerSave("Saving...");
				}}
				fileName={studio.fileName}
				isPublishedToStore={studio.isPublishedToStore}
				isScanningAI={studio.isScanningAI}
				workspaceMode={studio.workspaceMode}
				onSelectWorkspace={(mode, tab) => {
					studio.setWorkspaceMode(mode);
					setIsDesktopInspectorOpen(true);
					setMobilePanel("inspector")
					if (tab) {
						studio.setInspectorTab(tab)
						setIsDesktopInspectorOpen(true);
						setMobilePanel("inspector")
					}else {
						setMobilePanel(mode === "edit" ? "editor" : mode)
					}
				}}
				onUploadClick={openFilePicker}
				onRunAIScan={() => {
					setIsDesktopInspectorOpen(true);
					setMobilePanel("inspector");
					studio.handleRunAIScan();
				}}
				onOpenPublishModal={() => studio.setIsPublishModalOpen(true)}
				onSaveProject={async () => {
					if(!studio.currentUser) {
						setPendingActionAfterAuth({
							fn: async () => {
								await studio.archiveWorkingManuscriptToR2();
							},
						});
						setIsAuthModalOpen(true);
						return
					}
					await studio.syncNowToCloud();
					await studio.archiveWorkingManuscriptToR2();
				}}
			/>

			<nav aria-label="Studio panels" className="lg:hidden grid grid-cols-5 gap-1 border-b border-slate-200 bg-white p-2">
				{([
					["chapters", "Chapters"],
					["editor", "Edit"],
					["inspector", "Tools"],
					["cover", "Cover"],
					["preview", "Preview"],
				] as const).map(([panel, label]) => (
					<button
						key={panel}
						type="button"
						aria-label={
							panel === "inspector" && mobilePanel === "inspector"
								? "Hide tools"
								: label
						}
						aria-pressed={mobilePanel === panel}
						onClick={() => {
							const nextPanel =
								panel === "inspector" && mobilePanel === "inspector"
									? "editor"
									: panel;
							setMobilePanel(nextPanel);
							if (nextPanel === "cover" || nextPanel === "preview") {
								studio.setWorkspaceMode(nextPanel);
							} else if (nextPanel === "editor") {
								studio.setWorkspaceMode("edit");
							}
						}}
						className={`rounded px-1 py-2 text-[10px] font-medium sm:px-2 sm:text-xs ${
							mobilePanel === panel
								? "bg-[#0a3d62] text-white"
								: "bg-slate-100 text-slate-700"
						}`}
					>
						{panel === "inspector" && mobilePanel === "inspector"
							? "Hide"
							: label}
					</button>
				))}
			</nav>

			{/* Main 3-Column Workspace (Automatically fits between Header & Footer) */}
			<main className={`flex-1 min-h-0 overflow-hidden grid grid-cols-1 ${
				isDesktopInspectorOpen
					? "lg:grid-cols-[260px_minmax(0,1fr)_340px]"
					: "lg:grid-cols-[260px_minmax(0,1fr)]"
			}`}>
				{/* Left Sidebar */}
				<div className={`${mobilePanel === "chapters" ? "block" : "hidden"} lg:block min-h-0 overflow-y-auto overscroll-contain border-r border-slate-200 bg-white`}>
					<ChapterSidebar
						fileName={studio.fileName}
						totalWordCount={studio.totalWordCount}
						estimatedPages={studio.estimatedPages}
						chapters={studio.chapters}
						activeChapterId={studio.activeChapter.id}
						trimSize={studio.trimSize}
						spineWidth={studio.spineWidth}
						onClearProject={studio.handleResetProject}
						onReplaceFileClick={openFilePicker}
						onSelectChapter={(id) => {
							studio.setActiveChapterId(id);
							if (studio.workspaceMode === "cover") studio.setWorkspaceMode("edit");
						}}
						onAddChapter={studio.handleAddChapter}
					/>
				</div>

				{/* Center Manuscript / Cover / Preview Canvas */}
				{/* Center Manuscript / Cover / Preview Canvas */}
				<section className={`${["editor", "cover", "preview"].includes(mobilePanel) ? "flex" : "hidden"} lg:flex flex-col min-w-0 min-h-0 overflow-hidden bg-slate-100/80`}>
					{!isDesktopInspectorOpen && (
						<button
							type="button"
							onClick={() => setIsDesktopInspectorOpen(true)}
							title="Open Formatting & AI Inspector"
							className="hidden lg:inline-flex items-center gap-1.5 fixed right-5 top-16 z-30 bg-white hover:bg-slate-50 text-[#0a3d62] border border-slate-200 shadow-md rounded-lg px-3 py-1.5 text-xs font-semibold transition"
						>
							<PanelRightOpen className="w-3.5 h-3.5" />
							<span>Studio Tools</span>
						</button>
					)}
					{studio.workspaceMode === "edit" && (
						<ManuscriptEditor
							ref={editorRef}
							key={studio.activeChapter.id}
							bookTitle={studio.bookTitle}
							chapter={studio.activeChapter}
							trimSize={studio.trimSize}
							onTrimSizeChange={studio.setTrimSize}
							estimatedPages={studio.estimatedPages}
							suggestions={studio.suggestions}
							dropCapsEnabled={studio.dropCapsEnabled}
							headingStyle={studio.headingStyle}
							lineSpacing={studio.lineSpacing}
							onLineSpacingChange={studio.setLineSpacing}
							pageLayout={studio.pageLayout}
							onUpdatePageLayout={studio.handleUpdatePageLayout}
							onToggleDropCaps={() => studio.setDropCapsEnabled((prev) => !prev)}
							onUpdateChapter={studio.handleUpdateChapter}
							onAcceptSuggestion={studio.handleAcceptSuggestion}
							onDismissSuggestion={studio.handleDismissSuggestion}

						/>
					)}

					{studio.workspaceMode === "cover" && (
						<div
							className={
								studio.workspaceMode === "cover"
									? "flex-1 min-h-0 overflow-y-auto overscroll-contain"
									: "fixed -left-[10000px] top-0 pointer-events-none opacity-0"
							}
							aria-hidden={studio.workspaceMode !== "cover"}
						>
							<CoverDesigner
								bookTitle={studio.bookTitle}
								subtitle={studio.subtitle}
								authorName={studio.authorName}
								authorBio={studio.authorBio}
								backBlurb={studio.backBlurb}
								retailPrice={studio.retailPrice}
								trimSize={studio.trimSize}
								spineWidth={studio.spineWidth}
								coverTheme={studio.coverTheme}
								spineDesign={studio.spineDesign}
								coverBackground={studio.coverBackground}
								coverDesign={studio.coverDesign}
								onUpdateCoverDesign={studio.handleUpdateCoverDesign}
								onCoverBackgroundChange={studio.setCoverBackground}
							/>
						</div>
					)}

					{studio.workspaceMode === "preview" && (
						<div
							className={
								studio.workspaceMode === "preview"
									? "flex-1 h-full min-h-0 overflow-x-auto"
									: "fixed -left-[10000px] top-0 pointer-events-none opacity-0"
							}
							aria-hidden={studio.workspaceMode !== "preview"}
						>
							<ReaderPreview
								bookTitle={studio.bookTitle}
								subtitle={studio.subtitle}
								authorName={studio.authorName}
								authorBio={studio.authorBio}
								backBlurb={studio.backBlurb}
								retailPrice={studio.retailPrice}
								estimatedPages={studio.estimatedPages}
								trimSize={studio.trimSize}
								paperStock={studio.paperStock}
								lineSpacing={studio.lineSpacing}
								dropCapsEnabled={studio.dropCapsEnabled}
								headingStyle={studio.headingStyle}
								pageLayout={studio.pageLayout}
								coverTheme={studio.coverTheme}
								coverBackground={studio.coverBackground}
								coverDesign={studio.coverDesign}
								activeChapter={studio.activeChapter}
								chapters={studio.chapters}
								spineWidth={studio.spineWidth}
								spineDesign={studio.spineDesign}
								onReturnToEditor={() => {
									studio.setWorkspaceMode("edit");
									setMobilePanel("editor");
								}}
							/>
						</div>
					)}

				</section>

				{/* Right Inspector */}
				{/* Right Inspector */}
				<div
					className={`${mobilePanel === "inspector" ? "block" : "hidden"} ${
						isDesktopInspectorOpen ? "lg:block" : "lg:hidden"
					} min-h-0 overflow-y-auto overscroll-contain border-l border-slate-200 bg-white pb-6`}
				>
					<StudioInspector
						projectId={projectId}
						onUpdateChapter={studio.handleUpdateChapter}
						activeTab={studio.inspectorTab}
						editorialInsights={studio.editorialInsights}
						onMergeSubmissionChapter={(sub) => {
							studio.handleMergeSubmissionChapter(sub);
							setMobilePanel("editor");
						}}
						onSelectTab={(tab) => {
							studio.setInspectorTab(tab);
							setIsDesktopInspectorOpen(true);
							if (tab === "cover-studio") studio.setWorkspaceMode("cover");
						}}
						suggestions={studio.suggestions}
						isScanningAI={studio.isScanningAI}
						originalityScore={studio.originalityScore}
						onRunAIScan={studio.handleRunAIScan}
						onAcceptSuggestion={(sug) => {
							studio.handleAcceptSuggestion(sug);
							navigateToAppliedEdit(sug.replacement, sug.page);
						}}
						onAcceptAllSuggestions={() => {
							const first = studio.suggestions[0];
							studio.handleAcceptAllSuggestions?.();
							if (first) {
								navigateToAppliedEdit(first.replacement, first.page);
							} else {
								setMobilePanel("editor");
							}
						}}

						onDismissSuggestion={studio.handleDismissSuggestion}
						chapters={studio.chapters}
						trimSize={studio.trimSize}
						onTrimSizeChange={studio.setTrimSize}
						paperStock={studio.paperStock}
						onPaperStockChange={studio.setPaperStock}
						bindingType={studio.bindingType}
						onBindingTypeChange={studio.setBindingType}
						headingStyle={studio.headingStyle}
						onHeadingStyleChange={studio.setHeadingStyle}
						onApplyTemplate={studio.handleApplyBookTemplate}
						onGenerateTOC={studio.handleGenerateTOC}
						onInsertBlock={(type) => editorRef.current?.insertDesignBlock(type)}
						coverTheme={studio.coverTheme}
						onCoverThemeChange={(theme) => {
							studio.setCoverTheme(theme);
							studio.setWorkspaceMode("cover")
						}}
						subtitle={studio.subtitle}
						onSubtitleChange={studio.setSubtitle}
						backBlurb={studio.backBlurb}
						onBackBlurbChange={studio.setBackBlurb}
						authorName={studio.authorName}
						onAuthorNameChange={studio.setAuthorName}
						authorBio={studio.authorBio}
						onAuthorBioChange={studio.setAuthorBio}
						coverBackground={studio.coverBackground}
						bookTitle={studio.bookTitle}
						coverDesign={studio.coverDesign}
						onUpdateCoverDesign={studio.handleUpdateCoverDesign}
						onCoverBackgroundChange={(bg) => {
							studio.setCoverBackground(bg);
							studio.setWorkspaceMode("cover");
						}}
						spineDesign={studio.spineDesign}
						onSpineDesignChange={(spine) => {
							studio.setSpineDesign(spine);
							studio.setWorkspaceMode("cover")
						}}

						onBeautifyFrontMatter={(design) => {
							const updatedHtml = detectAndBeautifyFrontMatter(
								studio.activeChapter.content,
								design
							);
							studio.handleUpdateChapter(studio.activeChapter.id, {
								content: updatedHtml,
							});
							studio.setWorkspaceMode("edit");
							setMobilePanel("editor");
						}}
						onInsertFrontMatter={(type, design) => {
							const htmlSnippet = buildFrontMatterSectionHtml(type, design, {
								bookTitle: studio.bookTitle,
								subtitle: studio.subtitle,
								authorName: studio.authorName,
							});

							const parser = new DOMParser();
							const doc = parser.parseFromString(
								`<div>${studio.activeChapter.content || ""}</div>`,
								"text/html"
							);
							const root = doc.body.firstElementChild;
							if (!root) return;

							const temp = doc.createElement("div");
							temp.innerHTML = htmlSnippet;

							const tocEl = root.querySelector("[data-toc-block='true']");
							const firstChapterEl = root.querySelector("h1, [data-chapter-heading='true']");
							const anchor = tocEl || firstChapterEl || root.firstChild;

							Array.from(temp.childNodes).forEach((node) => {
								if (anchor) root.insertBefore(node, anchor);
								else root.appendChild(node);
							});

							studio.handleUpdateChapter(studio.activeChapter.id, {
								content: root.innerHTML,
							});
							studio.setWorkspaceMode("edit");
							setMobilePanel("editor");
						}}



					/>
				</div>

			</main>

			{/* Pinned MS Word-Style File Info Status Footer */}
			<footer
				className="shrink-0 min-h-8 px-3 sm:px-4 py-1 bg-[#0a3d62] text-white/90 border-t border-[#072c47] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[10px] sm:text-[11px] select-none z-30">
				<div className="flex flex-wrap items-center gap-x-2 min-w-0">
					<span className="font-semibold text-white truncate max-w-[120px] sm:max-w-[200px]">
						{studio.fileName}
					</span>
					<span className="text-white/30">|</span>
					<span className="tabular-nums">
						Section {studio.chapters.findIndex((c) => c.id === studio.activeChapter.id) + 1} of{" "}
						{studio.chapters.length}: <strong
						className="font-medium text-white">{studio.activeChapter.title}</strong>
					</span>
				</div>

				<div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
					<span>
						Words:{" "}
						<strong className="font-semibold text-white">
							{studio.totalWordCount.toLocaleString()}
						</strong>
					</span>
					<span className="hidden sm:inline text-white/30">|</span>
					<span>
						Est. Pages:{" "}
						<strong className="font-semibold text-white">
							{studio.estimatedPages}
						</strong>
					</span>
					<span className="hidden sm:inline text-white/30">|</span>
					<span>
						Trim: <strong className="font-semibold text-white">{studio.trimSize}</strong>
					</span>
					<span className="hidden sm:inline text-white/30">|</span>
					<span>
						Paper: <strong
						className="font-semibold text-white">{studio.paperStock}</strong> ({studio.spineWidth}&quot; spine)
					</span>
					<span className="hidden sm:inline text-white/30">|</span>
					<span className="flex items-center gap-1.5">
						<span
							className={`w-2 h-2 rounded-full ${
								studio.saveStatus === "Saved" ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
							}`}
						/>
						{studio.saveStatus}
					</span>
				</div>
			</footer>

			<PublishModal
				isOpen={studio.isPublishModalOpen}
				onClose={() => studio.setIsPublishModalOpen(false)}
				bookTitle={studio.bookTitle}
				retailPrice={studio.retailPrice}
				onRetailPriceChange={studio.setRetailPrice}
				trimSize={studio.trimSize}
				estimatedPages={studio.estimatedPages}
				spineWidth={studio.spineWidth}
				isPublishedToStore={studio.isPublishedToStore}
				allowAiLearning={studio.allowAiLearning}
				onAllowAiLearningChange={studio.setAllowAiLearning}
				onRequireAuth={(resumeAction) => {
					setPendingActionAfterAuth({ fn: resumeAction});
					setIsAuthModalOpen(true);
				}}
				onConfirmPublish={ async () => {
					await studio.archiveWorkingManuscriptToR2();
					studio.setIsPublishedToStore(true);
					await studio.syncNowToCloud();
					studio.setIsPublishModalOpen(false);
				}}

				onDownloadFile={studio.handleDownloadFile} isAuthenticated={Boolean(studio.currentUser)}			/>

			<AuthModal
				isOpen={isAuthModalOpen}
				reasonTitle={
				pendingActionAfterAuth ? "Create an Author Account to Export & Publish" : "Save Your Book to the Cloud"
				}
				reasonDescription={ pendingActionAfterAuth ? "Sign up or log in for free to back up your project & start download immediately" : "Create a free Author Account so your manuscript, cover design, and formatting are safely backed up and never lost. "}
				onClose={() => setIsAuthModalOpen(false)}
				allowAiLearning={studio.allowAiLearning}
				onAllowAiLearningChange={studio.setAllowAiLearning}
				onAuthSuccess={async () => {
					await studio.syncNowToCloud();
					if (pendingActionAfterAuth) {
						const { fn } = pendingActionAfterAuth;
						setPendingActionAfterAuth(null);
						await fn();
					}
				}} />
		</div>
	);
}