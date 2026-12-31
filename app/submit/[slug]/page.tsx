"use client";

import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
    BookOpen,
    GitBranch,
    GraduationCap,
    Upload,
    CheckCircle2,
    Loader2,
    CreditCard,
    FileText,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { parseManuscriptFile } from "@/utils/documentParser";
import { buildAlignedSubmissionHtml } from "@/utils/submissionPipeline";
import { HeadingStyleKey } from "@/components/studio/types";

interface ProjectPipelineInfo {
    id: string;
    book_title: string;
    subtitle: string;
    author_name: string;
    pipeline_enabled: boolean;
    pipeline_mode: "solo" | "co-author" | "journal";
    submission_fee_amount: number;
    submission_fee_currency: string;
    submission_guidelines: {
        headline?: string;
        maxWords?: number;
        requireAbstract?: boolean;
        requireAffiliation?: boolean;
    };
    project_data?: {
        headingStyle?: HeadingStyleKey;
    };
}

export default function SubmissionPortalPage() {
    const params = useParams<{ slug: string }>();
    const searchParams = useSearchParams();
    const inviteToken = searchParams.get("invite");
    const branchIdParam = searchParams.get("branch");

    const [existingBranchId, setExistingBranchId] = useState<string | null>(null)
    const [existingBranchName, setExistingBranchName] = useState<string | null>(null)
    const [editorNotes, setEditorNotes] = useState<string | null>(null)

    const [project, setProject] = useState<ProjectPipelineInfo | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [collaboratorId, setCollaboratorId] = useState<string | null>(null);

    const [contributorName, setContributorName] = useState("");
    const [contributorEmail, setContributorEmail] = useState("");
    const [institution, setInstitution] = useState("");
    const [contributorBio, setContributorBio] = useState("");
    const [sectionTitle, setSectionTitle] = useState("");
    const [abstract, setAbstract] = useState("");
    const [paymentRef, setPaymentRef] = useState("");

    const [uploadedFileName, setUploadedFileName] = useState("");
    const [rawHtml, setRawHtml] = useState("");
    const [wordCount, setWordCount] = useState(0);
    const [isParsingFile, setIsParsingFile] = useState(false);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submittedBranch, setSubmittedBranch] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [keywords, setKeywords] = useState("")
    const [entryMode, setEntryMode] = useState<"upload" | "write">("upload")

    const onlineEditorRef = React.useRef<HTMLDivElement>(null)


    useEffect(() => {
        if(entryMode === "write" && onlineEditorRef.current){
            if(onlineEditorRef.current.innerHTML !== rawHtml){
                onlineEditorRef.current.innerHTML = rawHtml;
            }
        }
    }, [entryMode]);
    useEffect(() => {
        const fetchPortal = async () => {
            const supabase = createClient();

            const { data, error } = await supabase
                .from("book_projects")
                .select(
                    "id, book_title, subtitle, author_name, pipeline_enabled, pipeline_mode, submission_fee_amount, submission_fee_currency, submission_guidelines, project_data"
                )
                .eq("submission_slug", params.slug)
                .maybeSingle();

            let collab: {
                id: string;
                display_name: string;
                invited_email: string;
                institution: string | null
            } | null = null;
            if (!error && data) {
                setProject(data as ProjectPipelineInfo);

                if (inviteToken) {
                    const { data: collabRow } = await supabase
                        .from("project_collaborators")
                        .select("id, display_name, invited_email, institution")
                        .eq("project_id", data.id)
                        .eq("invite_token", inviteToken)
                        .maybeSingle();

                    if (collabRow) {
                        collab = collabRow
                        setCollaboratorId(collab.id);
                        setContributorName(collab.display_name || "");
                        setContributorEmail(collab.invited_email || "");
                        setInstitution(collab.institution || "");

                        await supabase
                            .from("project_collaborators")
                            .update({ status: "accepted" })
                            .eq("id", collab.id);
                    }
                }

                const targetBranchQuery = branchIdParam
                    ? supabase
                        .from("manuscript_submissions")
                        .select("*")
                        .eq("project_id", data.id)
                        .eq("id", branchIdParam)
                        .maybeSingle()
                    : inviteToken && collab?.id
                        ? supabase
                            .from("manuscript_submissions")
                            .select("*")
                            .eq("project_id", data.id)
                            .eq("collaborator_id", collab.id)
                            .neq("status", "rejected")
                            .order("updated_at", { ascending: false })
                            .limit(1)
                            .maybeSingle()
                        : null;

                if (targetBranchQuery) {
                    const { data: existingSub } = await targetBranchQuery;
                    if (existingSub && existingSub.status !== "rejected") {
                        setExistingBranchId(existingSub.id);
                        setExistingBranchName(existingSub.branch_name);
                        setEditorNotes(existingSub.editor_notes || null);
                        setContributorName(existingSub.contributor_name || "");
                        setContributorEmail(existingSub.contributor_email || "");
                        setInstitution(existingSub.institution || "");
                        setContributorBio(existingSub.contributor_bio || "");
                        setSectionTitle(existingSub.section_title || "");
                        setAbstract(existingSub.abstract || "");
                        setRawHtml(existingSub.raw_html || "");
                        setWordCount(existingSub.word_count || 0);
                        setUploadedFileName("Previously stashed manuscript (upload new file to replace)");
                    }
                }
            }
            setIsLoading(false);
        };

        if (params.slug) void fetchPortal();
    }, [params.slug, inviteToken, branchIdParam]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setErrorMessage(null);
        setIsParsingFile(true);
        setUploadedFileName(file.name);

        try {
            const parsed = await parseManuscriptFile(file);
            setRawHtml(parsed);

            const doc = new DOMParser().parseFromString(`<div>${parsed}</div>`, "text/html");
            const words = (doc.body.textContent || "").trim().split(/\s+/).filter(Boolean).length;
            setWordCount(words);

            if (!sectionTitle.trim()) {
                setSectionTitle(file.name.replace(/\.[^/.]+$/, ""));
            }
        } catch {
            setErrorMessage(
                "Could not parse the uploaded file. Please upload a valid .docx, .pdf, .epub, or .txt file."
            );
        } finally {
            setIsParsingFile(false);
            e.target.value = "";
        }
    };
    const handleSubmitBranch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!project) return;
        setErrorMessage(null);

        if (!rawHtml.trim()) {
            setErrorMessage("Please upload your manuscript or paper file before submitting.");
            return;
        }

        const isJournal = project.pipeline_mode === "journal";
        const requiresFee = isJournal && Number(project.submission_fee_amount) > 0;

        if (requiresFee && !paymentRef.trim()) {
            setErrorMessage("Please enter your submission fee payment reference before submitting.");
            return;
        }

        setIsSubmitting(true);
        try {
            const supabase = createClient();
            const submissionType = isJournal ? "journal-paper" : "co-author-branch";
            const slugPart = (sectionTitle || contributorName)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "")
                .slice(0, 32);

            const branchName =
                existingBranchName ||
                (isJournal
                    ? `journal/${slugPart || "paper"}-${Date.now().toString().slice(-4)}`
                    : `branch/${slugPart || "chapter"}-${Date.now().toString().slice(-4)}`);

            const alignedHtml = buildAlignedSubmissionHtml(
                {
                    submissionType,
                    sectionTitle,
                    contributorName,
                    institution: isJournal ? institution : "",
                    abstract: isJournal ? abstract : "",
                    keywords: isJournal ? keywords : "",
                    rawHtml,
                },
                {
                    headingStyle: project.project_data?.headingStyle || "classic-serif",
                    paragraphPreset: isJournal ? "modern-block" : "fiction-indent",
                    issueLabel: isJournal ? project.subtitle || "Peer-Reviewed Volume" : "",
                }
            );


            const payload = {
                project_id: project.id,
                collaborator_id: collaboratorId,
                branch_name: branchName,
                submission_type: submissionType,
                contributor_name: contributorName.trim(),
                contributor_email: contributorEmail.trim(),
                institution: institution.trim() || null,
                contributor_bio: contributorBio.trim() || null,
                section_title: sectionTitle.trim(),
                abstract: abstract.trim() || null,
                raw_html: rawHtml,
                aligned_html: alignedHtml,
                word_count: wordCount,
                fee_status: requiresFee ? "paid" : "waived",
                payment_reference: requiresFee ? paymentRef.trim() : null,
                status: "stashed",
                updated_at: new Date().toISOString(),
            };

            const { error } = existingBranchId
                ? await supabase
                    .from("manuscript_submissions")
                    .update(payload)
                    .eq("id", existingBranchId)
                : await supabase.from("manuscript_submissions").insert(payload);

            if (error) {
                setErrorMessage(error.message);
                return;
            }

            setSubmittedBranch(branchName);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0a3d62]" />
                    <span>Loading publication submission portal...</span>
                </div>
            </div>
        );
    }

    if (!project || !project.pipeline_enabled) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-xs">
                    <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <h1 className="text-base font-bold text-slate-900">Submission Portal Closed</h1>
                    <p className="text-xs text-slate-500 mt-1">
                        This publication is not currently accepting external submissions or co-author branches.
                    </p>
                </div>
            </div>
        );
    }
    const isJournal = project.pipeline_mode === "journal";
    const requiresFee = isJournal && Number(project.submission_fee_amount) > 0;

    return (
        <div className="min-h-screen bg-slate-100/80 py-10 px-4">
            <div className="max-w-2xl mx-auto flex flex-col gap-6">
                <header className="bg-[#0a3d62] text-white rounded-2xl p-6 sm:p-8 shadow-lg">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-3">
                        {isJournal ? (
                            <>
                                <GraduationCap className="w-3.5 h-3.5 text-amber-300" />
                                <span>Institutional Journal &amp; Volume Submission</span>
                            </>
                        ) : (
                            <>
                                <GitBranch className="w-3.5 h-3.5 text-amber-300" />
                                <span>Co-Author Stashed Branch Pipeline</span>
                            </>
                        )}
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
                        {isJournal
                            ? `Submit a Paper to ${project.book_title}`
                            : `Start a Co-Author Branch on ${project.book_title}`}
                    </h1>
                    <p className="text-sm text-sky-100 mt-2 leading-relaxed">
                        {isJournal
                            ? "Upload your manuscript with your institutional affiliation and abstract. Your file is automatically typeset to match the journal layout and queued for Chief Editor approval before merging into the main volume."
                            : "Upload your chapter or section draft. Your contribution will be stashed as an isolated branch and aligned to the book's typography so the Lead Author can review and merge it cleanly."}
                    </p>
                </header>

                {submittedBranch ? (
                    <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center flex flex-col items-center gap-3 shadow-xs">
                        <CheckCircle2 className="w-12 h-12 text-emerald-600" />
                        <h2 className="text-lg font-bold text-slate-900">
                            {isJournal ? "Paper Submitted for Chief Editor Review" : "Branch Stashed Successfully"}
                        </h2>
                        <p className="text-xs text-slate-600 max-w-md leading-relaxed">
                            Your submission (
                            <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-[#0a3d62]">
                                {submittedBranch}
                            </code>
                            ) has been aligned to <strong>{project.book_title}</strong> ({wordCount.toLocaleString()}{" "}
                            words) and queued for editorial merge.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSubmittedBranch(null);
                                setRawHtml("");
                                setUploadedFileName("");
                                setSectionTitle("");
                                setAbstract("");
                            }}
                            className="mt-2 px-4 py-2 rounded-lg bg-[#0a3d62] text-white text-xs font-semibold hover:bg-[#0c4671]"
                        >
                            Submit Another Contribution
                        </button>
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmitBranch}
                        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col gap-4"
                    >
                        {editorNotes && (
                            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 flex flex-col gap-1 text-xs text-orange-950">
								<span className="font-bold uppercase tracking-wider text-[10px] text-orange-700">
									Revision Requested on {existingBranchName}
								</span>
                                <p className="leading-relaxed">{editorNotes}</p>
                            </div>
                        )}

                        {errorMessage && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">
                                {errorMessage}
                            </div>
                        )}

                        {/* Shared Identity Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                <span>{isJournal ? "Corresponding Author Name *" : "Co-Author Name *"}</span>
                                <input
                                    required
                                    type="text"
                                    value={contributorName}
                                    onChange={(e) => setContributorName(e.target.value)}
                                    placeholder={isJournal ? "e.g. Dr. Amina Bello" : "e.g. Chinedu Okafor"}
                                    className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                />
                            </label>

                            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                <span>Email Address *</span>
                                <input
                                    required
                                    type="email"
                                    value={contributorEmail}
                                    onChange={(e) => setContributorEmail(e.target.value)}
                                    placeholder={isJournal ? "author@university.edu.ng" : "coauthor@email.com"}
                                    className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                />
                            </label>
                        </div>

                        {/* JOURNAL-ONLY FIELDS: Institution, Paper Title, Abstract & Keywords */}
                        {isJournal ? (
                            <>
                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Institution / Department *</span>
                                    <input
                                        required
                                        type="text"
                                        value={institution}
                                        onChange={(e) => setInstitution(e.target.value)}
                                        placeholder="e.g. Department of Biological Sciences, University of Lagos"
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Research Paper / Article Title *</span>
                                    <input
                                        required
                                        type="text"
                                        value={sectionTitle}
                                        onChange={(e) => setSectionTitle(e.target.value)}
                                        placeholder="Enter the full academic paper title"
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Structured Abstract *</span>
                                    <textarea
                                        required
                                        rows={4}
                                        value={abstract}
                                        onChange={(e) => setAbstract(e.target.value)}
                                        placeholder="Paste your 150–250 word abstract..."
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Keywords (Comma-separated)</span>
                                    <input
                                        type="text"
                                        value={keywords}
                                        onChange={(e) => setKeywords(e.target.value)}
                                        placeholder="e.g. Biodiversity, Coastal Ecology, West Africa"
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>
                            </>
                        ) : (
                            /* CO-AUTHOR BOOK FIELDS: Chapter Title & Optional Author Note */
                            <>
                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Chapter / Section Title *</span>
                                    <input
                                        required
                                        type="text"
                                        value={sectionTitle}
                                        onChange={(e) => setSectionTitle(e.target.value)}
                                        placeholder="e.g. Chapter 4: The Turning Point"
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>

                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Co-Author Short Bio / Contributor Note (Optional)</span>
                                    <input
                                        type="text"
                                        value={contributorBio}
                                        onChange={(e) => setContributorBio(e.target.value)}
                                        placeholder="e.g. Contributed Chapters 4 & 5 • Lagos, Nigeria"
                                        className="border border-slate-200 rounded-lg p-2.5 text-sm font-normal text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                    />
                                </label>
                            </>
                        )}

                        {/* Co-Authors can either Upload a File OR Write/Edit Directly in the Browser */}
                        {!isJournal && (
                            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
                                <button
                                    type="button"
                                    onClick={() => setEntryMode("upload")}
                                    className={`flex-1 py-1.5 rounded-md transition ${
                                        entryMode === "upload"
                                            ? "bg-white text-[#0a3d62] shadow-2xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    Upload Chapter File (.DOCX / .PDF)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEntryMode("write")}
                                    className={`flex-1 py-1.5 rounded-md transition ${
                                        entryMode === "write"
                                            ? "bg-white text-[#0a3d62] shadow-2xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    Write / Edit Chapter Online
                                </button>
                            </div>
                        )}

                        {isJournal || entryMode === "upload" ? (
                            <div className="flex flex-col gap-1.5">
								<span className="text-xs font-semibold text-slate-700">
									{isJournal
                                        ? "Upload Research Paper (.DOCX, .PDF, .EPUB, .TXT) *"
                                        : "Upload Chapter Draft (.DOCX, .PDF, .EPUB, .TXT) *"}
								</span>
                                <label className="border-2 border-dashed border-slate-300 hover:border-[#0a3d62] rounded-xl p-5 text-center cursor-pointer transition bg-slate-50/70">
                                    <input
                                        type="file"
                                        accept=".doc,.docx,.pdf,.epub,.txt,.md"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                    {isParsingFile ? (
                                        <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#0a3d62]">
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            <span>Extracting text, headings &amp; figures...</span>
                                        </div>
                                    ) : uploadedFileName ? (
                                        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                                            <FileText className="w-4 h-4" />
                                            <span>
												{uploadedFileName} ({wordCount.toLocaleString()} words parsed)
											</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1 text-xs text-slate-600">
                                            <Upload className="w-5 h-5 text-[#0a3d62]" />
                                            <span className="font-semibold">Click to select your file</span>
                                            <span className="text-[11px] text-slate-400">
												All figures, tables, and headings are preserved automatically
											</span>
                                        </div>
                                    )}
                                </label>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                                    <span>Write or Edit Your Chapter Draft *</span>
                                    <span className="text-[11px] font-normal text-slate-500">
										{wordCount.toLocaleString()} words
									</span>
                                </div>
                                <div
                                    ref={onlineEditorRef}
                                    contentEditable
                                    suppressContentEditableWarning
                                    onInput={(e) => {
                                        const html = e.currentTarget.innerHTML;
                                        setRawHtml(html);
                                        const words = (e.currentTarget.textContent || "")
                                            .trim()
                                            .split(/\s+/)
                                            .filter(Boolean).length;
                                        setWordCount(words);
                                    }}
                                    dangerouslySetInnerHTML={{ __html: rawHtml }}
                                    className="min-h-[260px] max-h-[460px] overflow-y-auto border border-slate-300 rounded-xl p-4 font-serif text-sm text-slate-900 leading-relaxed focus:border-[#0a3d62] focus:outline-none bg-white"
                                />
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting || isParsingFile || !rawHtml}
                            className="w-full bg-[#0a3d62] hover:bg-[#0c4671] disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-xs"
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>
								{isSubmitting
                                    ? "Aligning & Stashing Submission..."
                                    : isJournal
                                        ? "Submit Paper to Chief Editor"
                                        : "Stash Branch for Review"}
							</span>
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
