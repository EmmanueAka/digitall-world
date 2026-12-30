"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GitBranch, GraduationCap, ArrowRight, Sparkles } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

interface OpenJournalItem {
    id: string;
    book_title: string;
    subtitle: string | null;
    submission_slug: string;
    submission_fee_amount: number;
    submission_fee_currency: string;
}

interface PipelineIntroBannerProps {
    onStartCoAuthoredBook?: () => void;
    newProjectHref?: string;
}

export default function PipelineIntroBanner({
                                                onStartCoAuthoredBook,
                                                newProjectHref = "/editor/new-coauthored-book",
                                            }: PipelineIntroBannerProps) {
    const [openJournals, setOpenJournals] = useState<OpenJournalItem[]>([]);

    useEffect(() => {
        let isMounted = true;
        const supabase = createClient();

        supabase
            .from("book_projects")
            .select(
                "id, book_title, subtitle, submission_slug, submission_fee_amount, submission_fee_currency"
            )
            .eq("pipeline_enabled", true)
            .eq("pipeline_mode", "journal")
            .not("submission_slug", "is", null)
            .order("updated_at", { ascending: false })
            .limit(4)
            .then(({ data }) => {
                if (isMounted && Array.isArray(data)) {
                    setOpenJournals(data as OpenJournalItem[]);
                }
            });

        return () => {
            isMounted = false;
        };
    }, []);

    return (
        <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6">
            <div className="bg-gradient-to-br from-[#0a3d62] via-[#0c4671] to-[#072c47] text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-sky-900/40">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-3">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Collaborative Publishing &amp; Academic Press</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                    Write Together or Publish with Institutional Journals
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/90 mt-1.5 max-w-2xl leading-relaxed">
                    Start a co-authored book with GitHub-style branch reviews, or submit your manuscript directly to an academic journal where papers are automatically typeset and merged upon Chief Editor approval.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                    {/* Card 1: Co-Author Branch Pipeline */}
                    <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl p-5 flex flex-col justify-between gap-4">
                        <div>
                            <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center mb-3">
                                <GitBranch className="w-5 h-5 text-amber-300" />
                            </div>
                            <h3 className="text-base font-bold text-white">Start a Co-Authored Book</h3>
                            <p className="text-xs text-sky-100/85 mt-1 leading-relaxed">
                                Invite co-authors via link. Every chapter contribution is stashed as an isolated branch, aligned to your trim size and typography, and reviewed before merging.
                            </p>
                        </div>

                        {onStartCoAuthoredBook ? (
                            <button
                                type="button"
                                onClick={onStartCoAuthoredBook}
                                className="self-start inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-lg transition cursor-pointer"
                            >
                                <span>Start a Co-Authored Book</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        ) : (
                            <Link
                                href={newProjectHref}
                                className="self-start inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-lg transition"
                            >
                                <span>Start a Co-Authored Book</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        )}
                    </div>

                    {/* Card 2: Institutional Journal Submissions */}
                    <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl p-5 flex flex-col justify-between gap-4">
                        <div>
                            <div className="w-9 h-9 rounded-lg bg-sky-300/20 border border-sky-200/30 flex items-center justify-center mb-3">
                                <GraduationCap className="w-5 h-5 text-sky-200" />
                            </div>
                            <h3 className="text-base font-bold text-white">
                                Submit a Paper to Institutional Journals
                            </h3>
                            <p className="text-xs text-sky-100/85 mt-1 leading-relaxed">
                                Upload your research paper with abstract and affiliation. Approved manuscripts automatically merge into the journal volume and update the Table of Contents.
                            </p>

                            {openJournals.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-white/15 flex flex-col gap-1.5">
									<span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
										Open Calls for Papers:
									</span>
                                    {openJournals.map((j) => (
                                        <Link
                                            key={j.id}
                                            href={`/submit/${j.submission_slug}`}
                                            className="flex items-center justify-between gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs transition"
                                        >
                                            <span className="font-semibold truncate">{j.book_title}</span>
                                            <span className="text-[11px] text-amber-300 shrink-0 inline-flex items-center gap-1">
												Submit <ArrowRight className="w-3 h-3" />
											</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>

                        {openJournals.length === 0 && (
                            <span className="text-[11px] text-sky-200/80 italic">
								Institutions can activate Journal Mode inside any Studio project’s Submissions tab.
							</span>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
