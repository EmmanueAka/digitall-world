"use client";

import React from "react";
import {
	ArrowLeft,
	BookOpen,
	Upload,
	Sparkles,
	Store,
	Edit3,
	Palette,
	Eye,
	Loader2,
	Save,
	Cast
} from "lucide-react";
import { InspectorTab, WorkspaceMode } from "./types";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface StudioHeaderProps {
	bookTitle: string;
	onBookTitleChange: (title: string) => void;
	fileName: string;
	isPublishedToStore: boolean;
	isScanningAI?: boolean;
	workspaceMode: WorkspaceMode;
	onSelectWorkspace: (mode: WorkspaceMode, defaultTab?: InspectorTab) => void;
	onUploadClick: () => void;
	onRunAIScan: () => void;
	onOpenPublishModal: () => void;
	onSaveProject?: () => void;
	saveStatus?: "Saved" | "Saving..." | "AI Scanning..."
}

export default function StudioHeader({
	                                     bookTitle,
	                                     onBookTitleChange,
	                                     fileName,
	                                     isPublishedToStore,
	                                     isScanningAI = false,
	                                     workspaceMode,
	                                     onSelectWorkspace,
	                                     onUploadClick,
	                                     onRunAIScan,
	                                     onOpenPublishModal,
										 saveStatus = "Saved",
										 onSaveProject
                                     }: StudioHeaderProps) {
	const router = useRouter();
	const handleBack = () => {
		if (window.history.length > 1) {
			router.back();
		} else {
			router.push("/");
		}
	};


	return (
		<header className="sticky top-0 z-30 bg-[#0a3d62] text-white border-b border-slate-200 px-3 sm:px-6 py-2 sm:py-3">
			<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
				{/* Left: Back & Editable Project Title */}
				<div className="flex items-center gap-2 sm:gap-3 min-w-0">
					<button
						onClick={() => handleBack()}
						className="inline-flex bg-secondary items-center gap-1.5 text-white hover:text-[#0a3d62] transition px-2.5 py-1.5 rounded-md hover:bg-slate-100 shrink-0"
					>
						<ArrowLeft className="w-4 h-4" />
						<span className="text-sm font-medium">Projects</span>
					</button>
					<span className="h-5 w-px bg-slate-200 shrink-0" />
					<div className="flex items-center gap-2.5 min-w-0">
						<BookOpen className="w-5 h-5 text-[#0a3d62] shrink-0" />
						<div className="min-w-0 bg-secondary px-2.5 rounded-md py-0.5 ">
							<input
								type="text"
								value={bookTitle}
								onChange={(e) => onBookTitleChange(e.target.value)}
								aria-label="Book Title"
								className="font-semibold text-base text-green-400 bg-transparent border-none p-0 focus:ring-0 truncate w-full"
							/>
							<div className="flex flex-wrap items-center gap-x-2 text-[10px] sm:text-xs text-white">
								<span className="truncate max-w-[140px] sm:max-w-[160px]">{fileName}</span>
								{isPublishedToStore && (
									<>
										<span>•</span>
										<span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-medium">
											Live
										</span>
									</>
								)}
							</div>
						</div>
					</div>
				</div>

				{/* Center: Unified Workspace Switcher */}
				<div className="hidden lg:flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/70">
					<button
						type="button"
						onClick={() => onSelectWorkspace("edit", "ai-edit")}
						className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-sm font-medium transition ${
							workspaceMode === "edit"
								? "bg-white text-[#0a3d62] shadow-sm"
								: "text-slate-600 hover:text-slate-900"
						} cursor-pointer`}
					>
						<Edit3 className="w-4 h-4" />
						Manuscript Editor
					</button>
					<button
						type="button"
						onClick={() => onSelectWorkspace("cover", "cover-studio")}
						className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-sm font-medium transition ${
							workspaceMode === "cover"
								? "bg-white text-[#0a3d62] shadow-sm"
								: "text-slate-600 hover:text-slate-900"
						} cursor-pointer`}
					>
						<Palette className="w-4 h-4" />
						Cover &amp; Spine
					</button>
					<button
						type="button"
						onClick={() => onSelectWorkspace("preview")}
						className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-sm font-medium transition ${
							workspaceMode === "preview"
								? "bg-white text-[#0a3d62] shadow-sm"
								: "text-slate-600 hover:text-slate-900"
						} cursor-pointer`}
					>
						<Eye className="w-4 h-4" />
						Reader Preview
					</button>
				</div>

				{/* Right: Primary Studio Actions */}
				<div className="flex items-center justify-end gap-2 shrink-0 self-end sm:self-auto">
					<button
						type="button"
						onClick={onSaveProject}
						disabled={saveStatus === "Saving..."}
						className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white border border-white/20 rounded-md text-sm font-medium px-3 py-1.5 transition cursor-pointer"
					>
						<Save className="w-4 h-4 text-amber-300" />
						<span className="hidden sm:inline text-[6px]">
						{saveStatus === "Saving..." ? "Saving..." : "Save"}
					</span>
					</button>
					<button
						type="button"
						onClick={onUploadClick}
						className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-md text-sm font-medium px-3 py-1.5 transition cursor-pointer"
					>
						<Upload className="w-4 h-4" />
						<span className="hidden sm:inline cursor-pointer">Upload</span>
					</button>

					<button
						type="button"
						disabled={isScanningAI}
						onClick={onRunAIScan}
						className="inline-flex cursor-pointer disabled:opacity-70 items-center gap-1.5 bg-[#f4fafe] hover:bg-sky-100/70 text-[#0a3d62] border border-sky-200 rounded-md text-sm font-medium px-3 py-1.5 transition"
					>
						{isScanningAI ? (
							<>
								<Loader2 className="w-4 h-4 animate-spin text-[#0a3d62]" />
								<span className="hidden sm:inline">Auto-Editing...</span>
							</>
						) : (
							<>
								<Sparkles className="w-4 h-4 text-amber-500" />
								<span className="hidden sm:inline">AI Auto-Edit</span>
							</>
						)}
					</button>

					<button
						type="button"
						onClick={onOpenPublishModal}
						className="inline-flex cursor-pointer items-center gap-1.5 bg-secondary hover:bg-[#0c4671] text-white rounded-md text-xs sm:text-sm font-medium px-2 sm:px-4 py-1.5 shadow-sm transition"
					>
						<Store className="w-4 h-4" />
						<span>
							<span className="sm:hidden">Publish</span>
							<span className="hidden sm:inline">Publish &amp; Export</span>
						</span>
					</button>
				</div>
			</div>
		</header>
	);
}
