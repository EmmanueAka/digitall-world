"use client";

import React from "react";
import {FileText, Plus, CheckCircle2, RotateCcw} from "lucide-react";
import {Chapter, TrimSize} from "./types";

interface ChapterSidebarProps {
    fileName: string;
    totalWordCount: number;
    estimatedPages: number;
    chapters: Chapter[];
    activeChapterId: string;
    trimSize: TrimSize;
    spineWidth: string;
    onReplaceFileClick: () => void;
    onSelectChapter: (chapterId: string) => void;
    onAddChapter: () => void;
    onClearProject?: () => void;
}

export default function ChapterSidebar({
                                           fileName,
                                           totalWordCount,
                                           estimatedPages,
                                           chapters,
                                           activeChapterId,
                                           trimSize,
                                           spineWidth,
                                           onReplaceFileClick,
                                           onSelectChapter,
                                           onAddChapter,
                                           onClearProject
                                       }: ChapterSidebarProps) {
    return (
        <aside className="bg-white border-r border-slate-200 p-4 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-6">
                {/* Uploaded Manuscript Card */}
                <section className="bg-[#f4fafe] border border-sky-200/70 rounded-lg p-3.5 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-5 h-5 text-[#0a3d62] shrink-0"/>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900">Source Manuscript</p>
                                <p className="text-xs text-slate-500 tabular-nums">
                                    {totalWordCount.toLocaleString()} words • {estimatedPages} pp
                                </p>
                            </div>
                        </div>
                        <span
                            className="bg-white text-[#0a3d62] border border-slate-200 rounded px-2 py-0.5 text-xs font-medium uppercase">
              {fileName.split(".").pop() || "DOCX"}
            </span>
                    </div>

                    <div
                        className="flex items-start py-2 flex-col pt-2 border-t border-sky-200/50 text-xs text-slate-500">
                        <span>{chapters.length} sections parsed</span>
                        <button
                            type="button"
                            onClick={onReplaceFileClick}
                            className="text-[#0a3d62]  font-medium px-1 py-0.5 mt-2 border border-secondary rounded-md hover:border-[#0a3d62]"
                        >
                            Replace file
                        </button>

                        {onClearProject && (
                            <>
                                <span className='text-slate-300'>|</span>
                                <button type='button'
                                        onClick={onClearProject}
                                        title="Reset to a blank project"
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:rose-700 hover:underline cursor-pointer"
                                >
                                    <RotateCcw className='w-3 h-3'/>
                                    Clear
                                </button>
                            </>
                        )}
                    </div>

                </section>

                {/* Chapter Navigation */}
                <nav aria-label="Book Chapters" className="flex flex-col gap-1">
                    <div className="flex items-center justify-between px-2 pb-1">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Book Outline
                        </h2>
                        <button
                            type="button"
                            onClick={onAddChapter}
                            className="text-xs text-[#0a3d62] hover:underline font-medium inline-flex items-center gap-0.5"
                        >
                            <Plus className="w-3.5 h-3.5"/> Add
                        </button>
                    </div>

                    {chapters.map((chapter) => {
                        const isActive = chapter.id === activeChapterId;
                        return (
                            <button
                                key={chapter.id}
                                type="button"
                                onClick={() => onSelectChapter(chapter.id)}
                                className={`flex items-center justify-between px-3 py-2 rounded-md text-left text-sm transition ${
                                    isActive
                                        ? "bg-[#f4fafe] text-[#0a3d62] font-semibold border border-[#0a3d62]/20"
                                        : "text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                <span className="truncate pr-2">{chapter.title}</span>
                                <span className="text-xs tabular-nums opacity-75">{chapter.pageStart}</span>
                            </button>
                        );
                    })}
                </nav>
            </div>

            {/* Print & Store Readiness Summary */}
            <section className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Production Specs</span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5"/> Ready
          </span>
                </div>
                <dl className="grid grid-cols-2 gap-y-1 text-xs">
                    <dt className="text-slate-500">Trim Size</dt>
                    <dd className="text-right font-medium text-slate-800">{trimSize}</dd>
                    <dt className="text-slate-500">Est. Pages</dt>
                    <dd className="text-right font-medium text-slate-800 tabular-nums">{estimatedPages} pp</dd>
                    <dt className="text-slate-500">Spine Width</dt>
                    <dd className="text-right font-medium text-[#0a3d62] tabular-nums">{spineWidth} in</dd>
                </dl>
            </section>
        </aside>
    );
}
