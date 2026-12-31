"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
    GitBranch,
    GraduationCap,
    Check,
    X,
    Copy,
    Loader2,
    UserPlus,
    GitMerge,
    BadgeCheck,
    Eye,
    MessageSquareWarning,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export interface StashedSubmission {
    id: string;
    collaborator_id?: string | null;
    branch_name: string;
    submission_type: "co-author-branch" | "journal-paper";
    contributor_name: string;
    contributor_email: string;
    institution: string | null;
    section_title: string;
    abstract: string | null;
    aligned_html: string;
    word_count: number;
    fee_status: "waived" | "unpaid" | "paid";
    payment_reference: string | null;
    status: "stashed" | "in_review" | "changes_requested" | "approved" | "merged" | "rejected";
    editor_notes?: string | null;
    created_at: string;
}

interface SubmissionsPanelProps {
    projectId: string;
    bookTitle: string;
    onMergeSubmissionChapter: (sub: StashedSubmission) => void;
}

export default function SubmissionsPanel({
                                             projectId,
                                             bookTitle,
                                             onMergeSubmissionChapter,
                                         }: SubmissionsPanelProps) {
    const safeProjectId = String(projectId || "default-project");

    const [pipelineEnabled, setPipelineEnabled] = useState(false);
    const [pipelineMode, setPipelineMode] = useState<"co-author" | "journal">("co-author");
    const [submissionSlug, setSubmissionSlug] = useState("");
    const [feeAmount, setFeeAmount] = useState("0");
    const [feeCurrency, setFeeCurrency] = useState("NGN");
    const [isSavingConfig, setIsSavingConfig] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);

    const [inviteName, setInviteName] = useState("");
    const [inviteEmail, setInviteEmail] = useState("");
    const [lastInviteLink, setLastInviteLink] = useState("");
    const [isInviting, setIsInviting] = useState(false);
    const [inviteError, setInviteError] = useState<string | null>(null);
    const [copiedInvite, setCopiedInvite] = useState(false);

    const [submissions, setSubmissions] = useState<StashedSubmission[]>([]);
    const [isLoadingQueue, setIsLoadingQueue] = useState(true);
    const [mergingId, setMergingId] = useState<string | null>(null);

    const [previewSubmission, setPreviewSubmission] = useState<StashedSubmission | null>(null);

    const [revisionTarget, setRevisionTarget] = useState<StashedSubmission | null>(null);
    const [editorFeedback, setEditorFeedback] = useState("");
    const [isSendingRevision, setIsSendingRevision] = useState(false);
    const [copiedRevisionId, setCopiedRevisionId] = useState<string | null>(null);

    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => {
            setToastMessage((prev) => (prev === msg ? null : prev));
        }, 3500);
    };
    const applyFetchedData = useCallback(
        (
            proj: {
                pipeline_enabled?: boolean;
                pipeline_mode?: string;
                submission_slug?: string | null;
                submission_fee_amount?: number | null;
                submission_fee_currency?: string | null;
            } | null,
            subs: StashedSubmission[] | null
        ) => {
            if (proj) {
                setPipelineEnabled(Boolean(proj.pipeline_enabled));
                if (proj.pipeline_mode === "journal" || proj.pipeline_mode === "co-author") {
                    setPipelineMode(proj.pipeline_mode);
                }
                setSubmissionSlug(
                    proj.submission_slug ||
                    `${bookTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${safeProjectId.slice(0, 6)}`
                );
                setFeeAmount(String(proj.submission_fee_amount ?? 0));
                setFeeCurrency(proj.submission_fee_currency || "NGN");
            }

            if (Array.isArray(subs)) {
                setSubmissions(subs);
            }
            setIsLoadingQueue(false);
        },
        [safeProjectId, bookTitle]
    );

    const loadPipelineAndQueue = useCallback(async () => {
        setIsLoadingQueue(true);
        const supabase = createClient();

        const [{ data: proj }, { data: subs }] = await Promise.all([
            supabase
                .from("book_projects")
                .select(
                    "pipeline_enabled, pipeline_mode, submission_slug, submission_fee_amount, submission_fee_currency"
                )
                .eq("id", safeProjectId)
                .maybeSingle(),
            supabase
                .from("manuscript_submissions")
                .select("*")
                .eq("project_id", safeProjectId)
                .order("created_at", { ascending: false }),
        ]);

        applyFetchedData(proj, subs as StashedSubmission[] | null);
    }, [safeProjectId, applyFetchedData]);

    useEffect(() => {
        let isMounted = true;
        const supabase = createClient();

        Promise.all([
            supabase
                .from("book_projects")
                .select(
                    "pipeline_enabled, pipeline_mode, submission_slug, submission_fee_amount, submission_fee_currency"
                )
                .eq("id", safeProjectId)
                .maybeSingle(),
            supabase
                .from("manuscript_submissions")
                .select("*")
                .eq("project_id", safeProjectId)
                .order("created_at", { ascending: false }),
        ]).then(([{ data: proj }, { data: subs }]) => {
            if (!isMounted) return;
            applyFetchedData(proj, subs as StashedSubmission[] | null);
        });

        return () => {
            isMounted = false;
        };
    }, [safeProjectId, applyFetchedData]);

    const handleSavePipelineSettings = async (nextEnabled = pipelineEnabled) => {
        setIsSavingConfig(true);
        try {
            const supabase = createClient();
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                alert("Please log in to your Author Account before activating the submission pipeline.");
                setPipelineEnabled(false);
                return;
            }

            const cleanSlug =
                submissionSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-") ||
                `${(bookTitle || "pub")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                    .slice(0, 24)}-${safeProjectId.slice(0, 6)}`;
            setSubmissionSlug(cleanSlug);

            const { error } = await supabase.from("book_projects").upsert(
                {
                    id: safeProjectId,
                    user_id: user.id,
                    book_title: bookTitle || "Untitled Manuscript",
                    pipeline_enabled: nextEnabled,
                    pipeline_mode: nextEnabled ? pipelineMode : "solo",
                    submission_slug: cleanSlug,
                    submission_fee_amount: parseFloat(feeAmount || "0") || 0,
                    submission_fee_currency: feeCurrency,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: "id" }
            );

            if (error) {
                console.error("[Pipeline] Failed to save settings:", error.message);
            } else {
                showToast("Pipeline settings saved!");
            }
        } finally {
            setIsSavingConfig(false);
        }
    };

    const handleInviteCoAuthor = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteEmail.trim() || !inviteName.trim()) return;

        setIsInviting(true);
        setInviteError(null);
        setLastInviteLink("");

        try {
            const supabase = createClient();
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                setInviteError("Please sign in to your Author Account before inviting co-authors.");
                return;
            }

            const activeSlug =
                submissionSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-") ||
                `${(bookTitle || "pub")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                    .slice(0, 24)}-${safeProjectId.slice(0, 6)}`;

            if (!submissionSlug) setSubmissionSlug(activeSlug);

            await supabase.from("book_projects").upsert(
                {
                    id: safeProjectId,
                    user_id: user.id,
                    book_title: bookTitle || "Untitled Manuscript",
                    pipeline_enabled: true,
                    pipeline_mode: "co-author",
                    submission_slug: activeSlug,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: "id" }
            );

            const { data, error } = await supabase
                .from("project_collaborators")
                .upsert(
                    {
                        project_id: safeProjectId,
                        invited_email: inviteEmail.trim().toLowerCase(),
                        display_name: inviteName.trim(),
                        role: "co-author",
                        status: "invited",
                    },
                    { onConflict: "project_id,invited_email" }
                )
                .select("invite_token")
                .single();

            if (error) {
                setInviteError(error.message);
                return;
            }

            if (data?.invite_token && typeof window !== "undefined") {
                const origin =
                    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || window.location.origin;
                const link = `${origin}/submit/${activeSlug}?invite=${data.invite_token}`;
                setLastInviteLink(link);
                void navigator.clipboard?.writeText(link).catch(() => null);
                showToast(`Co-author invite link created & copied for ${inviteName.trim()}!`);
                setInviteName("");
                setInviteEmail("");
            }
        } catch (err) {
            setInviteError(err instanceof Error ? err.message : "Could not generate invite link.");
        } finally {
            setIsInviting(false);
        }
    };
    const handleRequestChanges = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!revisionTarget || !editorFeedback.trim()) return;

        setIsSendingRevision(true);
        try {
            const supabase = createClient();
            const { error } = await supabase
                .from("manuscript_submissions")
                .update({
                    status: "changes_requested",
                    editor_notes: editorFeedback.trim(),
                    updated_at: new Date().toISOString(),
                })
                .eq("id", revisionTarget.id);

            if (!error) {
                setSubmissions((prev) =>
                    prev.map((item) =>
                        item.id === revisionTarget.id
                            ? {
                                ...item,
                                status: "changes_requested",
                                editor_notes: editorFeedback.trim(),
                            }
                            : item
                    )
                );
                showToast(`Revision request sent for "${revisionTarget.section_title}"`);
                setRevisionTarget(null);
                setEditorFeedback("");
            }
        } finally {
            setIsSendingRevision(false);
        }
    };

    const copyRevisionLink = (sub: StashedSubmission) => {
        if (typeof window === "undefined") return;
        const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || window.location.origin;
        const link = `${origin}/submit/${submissionSlug}?branch=${sub.id}`;
        navigator.clipboard.writeText(link);
        setCopiedRevisionId(sub.id);
        showToast("Revision link copied to clipboard!");
        setTimeout(() => setCopiedRevisionId(null), 2000);
    };

    const handleApproveAndMerge = async (sub: StashedSubmission) => {
        setMergingId(sub.id);
        try {
            onMergeSubmissionChapter(sub);

            const supabase = createClient();
            await supabase
                .from("manuscript_submissions")
                .update({
                    status: "merged",
                    merged_at: new Date().toISOString(),
                })
                .eq("id", sub.id);

            setSubmissions((prev) =>
                prev.map((item) => (item.id === sub.id ? { ...item, status: "merged" } : item))
            );
            showToast(
                sub.submission_type === "journal-paper"
                    ? `Accepted "${sub.section_title}" into journal & updated TOC!`
                    : `Merged "${sub.section_title}" into its own chapter pane!`
            );
        } finally {
            setMergingId(null);
        }
    };

    const handleRejectSubmission = async (subId: string) => {
        const supabase = createClient();
        await supabase
            .from("manuscript_submissions")
            .update({ status: "rejected" })
            .eq("id", subId);

        setSubmissions((prev) =>
            prev.map((item) => (item.id === subId ? { ...item, status: "rejected" } : item))
        );
    };

    const siteOrigin =
        process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
        (typeof window !== "undefined" ? window.location.origin : "");
    const portalUrl = submissionSlug ? `${siteOrigin}/submit/${submissionSlug}` : "";

    return (
        <div className="p-4 flex flex-col gap-4 overflow-y-auto text-xs">
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-12 right-5 z-50 bg-slate-900 text-white border border-slate-700 shadow-2xl rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs font-medium animate-in fade-in slide-in-from-bottom-2 duration-200"
                >
					<span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
						<Check className="w-3.5 h-3.5" />
					</span>
                    <span>{toastMessage}</span>
                </div>
            )}

            <div className="bg-[#f4fafe] border border-sky-200/80 rounded-lg p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
					<span className="font-bold uppercase tracking-wider text-[#0a3d62] flex items-center gap-1.5">
						{pipelineMode === "journal" ? (
                            <GraduationCap className="w-4 h-4" />
                        ) : (
                            <GitBranch className="w-4 h-4" />
                        )}
                        Contributor &amp; Journal Pipeline
					</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                        <input
                            type="checkbox"
                            checked={pipelineEnabled}
                            onChange={(e) => {
                                setPipelineEnabled(e.target.checked);
                                void handleSavePipelineSettings(e.target.checked);
                            }}
                            className="rounded border-slate-300 text-[#0a3d62]"
                        />
                        Active
                    </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                    <button
                        type="button"
                        onClick={() => setPipelineMode("co-author")}
                        className={`py-1.5 px-2 rounded border font-semibold transition ${
                            pipelineMode === "co-author"
                                ? "bg-[#0a3d62] text-white border-[#0a3d62]"
                                : "bg-white text-slate-600 border-slate-200"
                        }`}
                    >
                        Co-Author Branch
                    </button>
                    <button
                        type="button"
                        onClick={() => setPipelineMode("journal")}
                        className={`py-1.5 px-2 rounded border font-semibold transition ${
                            pipelineMode === "journal"
                                ? "bg-[#0a3d62] text-white border-[#0a3d62]"
                                : "bg-white text-slate-600 border-slate-200"
                        }`}
                    >
                        Journal / Volume
                    </button>
                </div>

                {pipelineMode === "journal" && (
                    <div className="grid grid-cols-[80px_1fr] gap-1.5">
                        <select
                            value={feeCurrency}
                            onChange={(e) => setFeeCurrency(e.target.value)}
                            aria-label="Fee Currency"
                            className="bg-white border border-slate-200 rounded px-2 py-1.5 text-slate-700"
                        >
                            <option value="NGN">NGN</option>
                            <option value="USD">USD</option>
                        </select>
                        <input
                            type="number"
                            min="0"
                            value={feeAmount}
                            onChange={(e) => setFeeAmount(e.target.value)}
                            placeholder="Submission Fee (0 = Free)"
                            className="bg-white border border-slate-200 rounded px-2 py-1.5 text-slate-800"
                        />
                    </div>
                )}

                <button
                    type="button"
                    disabled={isSavingConfig}
                    onClick={() => void handleSavePipelineSettings(pipelineEnabled)}
                    className="w-full py-1.5 rounded bg-[#0a3d62] hover:bg-[#0c4671] text-white font-semibold transition"
                >
                    {isSavingConfig ? "Saving Pipeline..." : "Save Pipeline Settings"}
                </button>

                {pipelineEnabled && submissionSlug && pipelineMode === "journal" && (
                    <div className="flex flex-col gap-1 pt-1.5 border-t border-sky-200/60">
						<span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
							Public Journal Submission Portal
						</span>
                        <div className="flex items-center gap-1.5">
                            <input
                                readOnly
                                value={portalUrl}
                                className="flex-1 bg-white border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-600 truncate"
                            />
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText(portalUrl);
                                    setCopiedLink(true);
                                    showToast("Journal portal link copied!");
                                    setTimeout(() => setCopiedLink(false), 2000);
                                }}
                                className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-50 text-[#0a3d62] font-semibold inline-flex items-center gap-1"
                            >
                                {copiedLink ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                    <Copy className="w-3 h-3" />
                                )}
                                {copiedLink ? "Copied" : "Copy"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
            {pipelineMode === "co-author" && pipelineEnabled && (
                <form
                    onSubmit={handleInviteCoAuthor}
                    className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col gap-2"
                >
					<span className="font-bold text-slate-800 flex items-center gap-1.5">
						<UserPlus className="w-3.5 h-3.5 text-[#0a3d62]" />
						Invite Co-Author
					</span>
                    <input
                        required
                        type="text"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        placeholder="Co-Author Name"
                        className="border border-slate-200 rounded px-2 py-1.5"
                    />
                    <input
                        required
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="Co-Author Email"
                        className="border border-slate-200 rounded px-2 py-1.5"
                    />
                    <button
                        type="submit"
                        disabled={isInviting}
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                        {isInviting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>
							{isInviting ? "Creating Branch Invite..." : "Generate Co-Author Branch Invite"}
						</span>
                    </button>

                    {inviteError && (
                        <div className="bg-rose-50 border border-rose-200 rounded p-2 text-[11px] text-rose-700">
                            {inviteError}
                        </div>
                    )}

                    {lastInviteLink && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5 flex flex-col gap-1.5 text-[11px] text-emerald-950">
                            <div className="flex items-center justify-between font-bold text-emerald-800">
                                <span>✓ Co-Author Branch Invite Created</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard.writeText(lastInviteLink);
                                        setCopiedInvite(true);
                                        showToast("Invite link copied!");
                                        setTimeout(() => setCopiedInvite(false), 2000);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-emerald-300 text-[#0a3d62] hover:bg-emerald-100/50"
                                >
                                    {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                    <span>{copiedInvite ? "Copied" : "Copy Link"}</span>
                                </button>
                            </div>
                            <p className="text-[10px] break-all text-slate-700 bg-white/80 p-1.5 rounded border border-emerald-200/70">
                                {lastInviteLink}
                            </p>
                        </div>
                    )}
                </form>
            )}

            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
					<span className="font-bold uppercase tracking-wider text-slate-500">
						Stashed Branches &amp; Papers ({submissions.length})
					</span>
                    <button
                        type="button"
                        onClick={() => void loadPipelineAndQueue()}
                        className="text-[#0a3d62] hover:underline font-semibold"
                    >
                        Refresh
                    </button>
                </div>

                {isLoadingQueue ? (
                    <div className="py-6 flex justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                    </div>
                ) : submissions.length === 0 ? (
                    <div className="border border-dashed border-slate-200 rounded-lg p-4 text-center text-slate-500">
                        No stashed branches or journal submissions yet. Share your portal link to receive
                        contributions.
                    </div>
                ) : (
                    submissions.map((sub) => (
                        <div
                            key={sub.id}
                            className="border border-slate-200 rounded-lg p-3 bg-white flex flex-col gap-2 shadow-2xs"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
									<span className="text-[10px] font-mono text-[#0a3d62] bg-[#f4fafe] px-1.5 py-0.5 rounded">
										{sub.branch_name}
									</span>
                                    <h4 className="font-bold text-slate-900 mt-1 leading-snug">{sub.section_title}</h4>
                                    <p className="text-[11px] text-slate-600">
                                        By <strong>{sub.contributor_name}</strong>
                                        {sub.institution ? ` • ${sub.institution}` : ""}
                                    </p>
                                </div>
                                <span
                                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded shrink-0 ${
                                        sub.status === "merged"
                                            ? "bg-emerald-50 text-emerald-700"
                                            : sub.status === "rejected"
                                                ? "bg-rose-50 text-rose-700"
                                                : sub.status === "changes_requested"
                                                    ? "bg-orange-50 text-orange-700 border border-orange-200"
                                                    : "bg-amber-50 text-amber-800"
                                    }`}
                                >
									{sub.status.replace("_", " ")}
								</span>
                            </div>

                            {sub.editor_notes && sub.status === "changes_requested" && (
                                <div className="bg-orange-50/80 border border-orange-200 rounded p-2 text-[11px] text-orange-950 flex flex-col gap-1.5">
                                    <p>
                                        <strong>Requested Changes:</strong> {sub.editor_notes}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => copyRevisionLink(sub)}
                                        className="self-start inline-flex items-center gap-1 text-[10px] font-bold text-[#0a3d62] hover:underline"
                                    >
                                        {copiedRevisionId === sub.id ? (
                                            <>
                                                <Check className="w-3 h-3 text-emerald-600" />
                                                <span>Revision Link Copied</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="w-3 h-3" />
                                                <span>Copy Revision Link for Author</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                                <span>{sub.word_count.toLocaleString()} words</span>
                                {sub.fee_status === "paid" && (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
										<BadgeCheck className="w-3 h-3" />
										Fee Paid ({sub.payment_reference})
									</span>
                                )}
                            </div>

                            {sub.status !== "merged" && sub.status !== "rejected" && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewSubmission(sub)}
                                        className="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"
                                    >
                                        <Eye className="w-3.5 h-3.5" />
                                        Read
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRevisionTarget(sub);
                                            setEditorFeedback(sub.editor_notes || "");
                                        }}
                                        title="Request Changes from Author"
                                        className="px-2 py-1.5 rounded bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 font-semibold inline-flex items-center gap-1"
                                    >
                                        <MessageSquareWarning className="w-3.5 h-3.5" />
                                        Revise
                                    </button>
                                    <button
                                        type="button"
                                        disabled={mergingId === sub.id}
                                        onClick={() => void handleApproveAndMerge(sub)}
                                        className="flex-1 bg-[#0a3d62] hover:bg-[#0c4671] text-white font-semibold py-1.5 px-2 rounded inline-flex items-center justify-center gap-1"
                                    >
                                        <GitMerge className="w-3.5 h-3.5" />
                                        {mergingId === sub.id
                                            ? "Merging..."
                                            : sub.submission_type === "journal-paper"
                                                ? "Accept Paper"
                                                : "Merge Chapter"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleRejectSubmission(sub.id)}
                                        title="Reject Submission"
                                        className="px-2 py-1.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
            {previewSubmission && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-2xs flex items-center justify-center p-4"
                >
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
                            <div className="min-w-0">
								<span className="text-[10px] font-mono bg-white border border-slate-200 text-[#0a3d62] px-2 py-0.5 rounded">
									{previewSubmission.branch_name}
								</span>
                                <h3 className="text-sm font-bold text-slate-900 truncate mt-1">
                                    {previewSubmission.section_title}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewSubmission(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto flex-1 font-serif text-sm text-slate-800 leading-relaxed [&_img]:max-w-full [&_img]:mx-auto [&_img]:my-3 [&_p]:mb-3">
                            <div dangerouslySetInnerHTML={{ __html: previewSubmission.aligned_html }} />
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPreviewSubmission(null)}
                                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={mergingId === previewSubmission.id}
                                onClick={async () => {
                                    const target = previewSubmission;
                                    setPreviewSubmission(null);
                                    await handleApproveAndMerge(target);
                                }}
                                className="px-4 py-2 rounded-lg bg-[#0a3d62] hover:bg-[#0c4671] text-white font-semibold inline-flex items-center gap-1.5"
                            >
                                <GitMerge className="w-4 h-4" />
                                {previewSubmission.submission_type === "journal-paper"
                                    ? "Accept Paper & Add to Volume"
                                    : "Merge Chapter into Book"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {revisionTarget && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-2xs flex items-center justify-center p-4"
                >
                    <form
                        onSubmit={handleRequestChanges}
                        className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-5 flex flex-col gap-3"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <MessageSquareWarning className="w-4 h-4 text-orange-600" />
                                Request Branch Changes
                            </h3>
                            <button
                                type="button"
                                onClick={() => setRevisionTarget(null)}
                                className="p-1 rounded text-slate-400 hover:text-slate-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-[11px] text-slate-600">
                            Branch:{" "}
                            <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                                {revisionTarget.branch_name}
                            </code>{" "}
                            — <strong>{revisionTarget.contributor_name}</strong>
                        </p>

                        <textarea
                            required
                            rows={4}
                            value={editorFeedback}
                            onChange={(e) => setEditorFeedback(e.target.value)}
                            placeholder="Describe the edits, citations, or structural adjustments needed before merging..."
                            className="border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                        />

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setRevisionTarget(null)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSendingRevision}
                                className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold"
                            >
                                {isSendingRevision ? "Saving..." : "Send Revision Request"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
