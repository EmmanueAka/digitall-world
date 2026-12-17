"use client";

import React, { useRef } from "react";
import { useBookProject } from "./hooks/useBookProject";
import StudioHeader from "./StudioHeader";
import ChapterSidebar from "./ChapterSideBar";
import ManuscriptEditor from "./ManuScriptEditor";
import CoverDesigner from "./CoverDesign";
import ReaderPreview from "./StudioReaderPreview";
import StudioInspector from "./StudioInspector";
import PublishModal from "./PublishModal";

interface BookStudioWorkspaceProps {
	projectId: string;
}

export default function BookStudioWorkspace({ projectId }: BookStudioWorkspaceProps) {
	const studio = useBookProject(projectId);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const openFilePicker = () => {
		fileInputRef.current?.click();
	};

	return (
		<div
			className="fixed inset-0 h-screen w-screen overflow-hidden flex flex-col bg-slate-50 text-slate-900 font-sans">
			<input
				ref={fileInputRef}
				type="file"
				accept=".txt,.md,.doc,.docx,.pdf,.epub,.rtf"
				onChange={studio.handleFileUpload}
				className="hidden"
			/>

			{/* Top Header */}
			<StudioHeader
				bookTitle={studio.bookTitle}
				onBookTitleChange={(val) => {
					studio.setBookTitle(val);
					studio.triggerSave("Saving...");
				}}
				fileName={studio.fileName}
				saveStatus={studio.saveStatus}
				isPublishedToStore={studio.isPublishedToStore}
				workspaceMode={studio.workspaceMode}
				onSelectWorkspace={(mode, tab) => {
					studio.setWorkspaceMode(mode);
					if (tab) studio.setInspectorTab(tab);
				}}
				onUploadClick={openFilePicker}
				onRunAIScan={studio.handleRunAIScan}
				onOpenPublishModal={() => studio.setIsPublishModalOpen(true)}
			/>

			{/* Main 3-Column Workspace (Automatically fits between Header & Footer) */}
			<main className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_340px]">
				{/* Left Sidebar */}
				<div className="min-h-0 overflow-y-auto overscroll-contain border-r border-slate-200 bg-white">
					<ChapterSidebar
						fileName={studio.fileName}
						totalWordCount={studio.totalWordCount}
						estimatedPages={studio.estimatedPages}
						chapters={studio.chapters}
						activeChapterId={studio.activeChapter.id}
						trimSize={studio.trimSize}
						spineWidth={studio.spineWidth}
						onReplaceFileClick={openFilePicker}
						onSelectChapter={(id) => {
							studio.setActiveChapterId(id);
							if (studio.workspaceMode === "cover") studio.setWorkspaceMode("edit");
						}}
						onAddChapter={studio.handleAddChapter}
					/>
				</div>

				{/* Center Manuscript / Cover / Preview Canvas */}
				<section className="flex flex-col min-w-0 min-h-0 overflow-hidden bg-slate-100/80">
					{studio.workspaceMode === "edit" && (
						<ManuscriptEditor
							key={studio.activeChapter.id}
							bookTitle={studio.bookTitle}
							chapter={studio.activeChapter}
							trimSize={studio.trimSize}
							onTrimSizeChange={studio.setTrimSize}
							estimatedPages={studio.estimatedPages}
							dropCapsEnabled={studio.dropCapsEnabled}
							onToggleDropCaps={() => studio.setDropCapsEnabled((prev) => !prev)}
							onUpdateChapter={studio.handleUpdateChapter}
						/>
					)}

					{studio.workspaceMode === "cover" && (
						<div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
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
							/>
						</div>
					)}

					{studio.workspaceMode === "preview" && (
						<div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
							<ReaderPreview
								bookTitle={studio.bookTitle}
								authorName={studio.authorName}
								backBlurb={studio.backBlurb}
								retailPrice={studio.retailPrice}
								estimatedPages={studio.estimatedPages}
								trimSize={studio.trimSize}
								coverTheme={studio.coverTheme}
								activeChapter={studio.activeChapter}
								onReturnToEditor={() => studio.setWorkspaceMode("edit")}
							/>
						</div>
					)}
				</section>

				{/* Right Inspector */}
				<div className="min-h-0 overflow-y-auto overscroll-contain border-l border-slate-200 bg-white pb-6">
					<StudioInspector
						activeTab={studio.inspectorTab}
						onSelectTab={(tab) => {
							studio.setInspectorTab(tab);
							if (tab === "cover-studio") studio.setWorkspaceMode("cover");
						}}
						suggestions={studio.suggestions}
						onRunAIScan={studio.handleRunAIScan}
						onAcceptSuggestion={studio.handleAcceptSuggestion}
						onDismissSuggestion={studio.handleDismissSuggestion}
						trimSize={studio.trimSize}
						onTrimSizeChange={studio.setTrimSize}
						paperStock={studio.paperStock}
						onPaperStockChange={studio.setPaperStock}
						coverTheme={studio.coverTheme}
						onCoverThemeChange={studio.setCoverTheme}
						subtitle={studio.subtitle}
						onSubtitleChange={studio.setSubtitle}
						backBlurb={studio.backBlurb}
						onBackBlurbChange={studio.setBackBlurb}
						authorName={studio.authorName}
						onAuthorNameChange={studio.setAuthorName}
						authorBio={studio.authorBio}
						onAuthorBioChange={studio.setAuthorBio}
					/>
				</div>
			</main>

			{/* Pinned MS Word-Style File Info Status Footer */}
			<footer
				className="shrink-0 h-8 px-4 bg-[#0a3d62] text-white/90 border-t border-[#072c47] flex items-center justify-between text-[11px] select-none z-30">
				<div className="flex items-center gap-3 min-w-0">
					<span className="font-semibold text-white truncate max-w-[200px]">
						{studio.fileName}
					</span>
					<span className="text-white/30">|</span>
					<span className="tabular-nums">
						Section {studio.chapters.findIndex((c) => c.id === studio.activeChapter.id) + 1} of{" "}
						{studio.chapters.length}: <strong
						className="font-medium text-white">{studio.activeChapter.title}</strong>
					</span>
				</div>

				<div className="flex items-center gap-3 tabular-nums shrink-0">
					<span>
						Words:{" "}
						<strong className="font-semibold text-white">
							{studio.totalWordCount.toLocaleString()}
						</strong>
					</span>
					<span className="text-white/30">|</span>
					<span>
						Est. Pages:{" "}
						<strong className="font-semibold text-white">
							{studio.estimatedPages}
						</strong>
					</span>
					<span className="text-white/30">|</span>
					<span>
						Trim: <strong className="font-semibold text-white">{studio.trimSize}</strong>
					</span>
					<span className="text-white/30">|</span>
					<span>
						Paper: <strong
						className="font-semibold text-white">{studio.paperStock}</strong> ({studio.spineWidth}&quot; spine)
					</span>
					<span className="text-white/30">|</span>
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
				onConfirmPublish={() => {
					studio.setIsPublishedToStore(true);
					studio.setIsPublishModalOpen(false);
				}}
				onDownloadFile={studio.handleDownloadFile}
			/>
		</div>
	);
}