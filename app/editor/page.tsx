"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    BookOpen,
    Plus,
    LogIn,
    LogOut,
    Clock,
    Download,
    CheckCircle2,
    Loader2,
    FolderOpen,
    Trash, Home,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import AuthModal from "@/components/studio/AuthModal";
import type { User } from "@supabase/supabase-js";
import {deleteProjectEverywhere} from "@/utils/projectStorage";
import Link from "next/link";
import PipelineIntroBanner from "@/components/studio/PipelineIntroBanner";

interface SavedProjectRow {
    id: string;
    book_title: string;
    subtitle: string | null;
    author_name: string | null;
    is_published: boolean;
    export_zip_url: string | null;
    updated_at: string;
    source_file_url: string | null;
    export_epub_url: string | null;
}

export default function EditorHubPage() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [projects, setProjects] = useState<SavedProjectRow[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isAuthOpen, setIsAuthOpen] = useState(false);
    const [allowAiLearning, setAllowAiLearning] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const fetchUserProjects = async (activeUser: User | null) => {
        if (!activeUser) {
            setProjects([]);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        const supabase = createClient();
        const { data, error } = await supabase
            .from("book_projects")
            .select(
                "id, book_title, subtitle, author_name, is_published, export_zip_url, source_file_url, export_epub_url, updated_at"
            )
            .eq("user_id", activeUser.id)
            .order("updated_at", { ascending: false });

        if (!error && data) {
            setProjects(data as SavedProjectRow[]);
        }
        setIsLoading(false);
    };

    const handleDeleteProject = async (proj: SavedProjectRow) => {
        const confirmed = window.confirm(
            `Delete "${proj.book_title || "Untitled Manuscript"}" permanently? This removes your saved manuscript and exported files.`
        );
        if (!confirmed) return;

        setDeletingId(proj.id);
        const res = await deleteProjectEverywhere(proj.id, [
            proj.source_file_url,
            proj.export_zip_url,
            proj.export_epub_url,
        ]);

        if (res.success){
            setProjects((prev) => prev.filter((item) => item.id !== proj.id));
        }else {
            alert(`Could not delete project: ${res.error}`);
        }
        setDeletingId(null)
    }

    useEffect(() => {
        const supabase = createClient();

        supabase.auth.getUser().then(({ data }) => {
            const activeUser = data.user ?? null;
            setUser(activeUser);
            void fetchUserProjects(activeUser);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            const activeUser = session?.user ?? null;
            setUser(activeUser);
            void fetchUserProjects(activeUser);
        });

        return () => subscription.unsubscribe();
    }, []);

    const handleStartNewProject = () => {
        router.push(`/editor/book-${Date.now()}`);
    };

    const handleSignOut = async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        setUser(null);
        setProjects([]);
    };

    const handleStartCoAuthoredBook = async () => {
        const newId = `book-${Date.now()}`;
        if (user) {
            const supabase = createClient();
            await supabase.from("book_projects").upsert(
                {
                    id: newId,
                    user_id: user.id,
                    book_title: "Untitled Co-Authored Book",
                    pipeline_enabled: true,
                    pipeline_mode: "co-author",
                    submission_slug: `coauthor-${newId.slice(-6)}`,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: "id" }
            );
        }
        router.push(`/editor/${newId}?tab=submissions`);
    };


    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            {/* Top Studio Hub Header */}
            <header className="bg-[#0a3d62] text-white px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                        <Link href='/'>
                            <span className=' bg-secondary/80 p-1.5 flex items-center rounded-full transition-transform duration-400 hover:scale-105 active:scale-100  hover:secondary/50 '>
                                <Home className='w-5 h-5 text-amber-400'/>
                            </span>
                        </Link>
                    <BookOpen className="w-5 h-5 text-amber-400" />
                    <span className="font-bold tracking-wide text-sm sm:text-base">
						Signs DigitAll Publishing Studio
					</span>
                </div>

                <div className="flex items-center gap-2.5">
                    {user ? (
                        <>
							<span className="hidden md:inline text-xs text-white/80">
								{user.email}
							</span>
                            <button
                                type="button"
                                onClick={handleSignOut}
                                className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-md border border-white/15 transition cursor-pointer"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                Sign Out
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setIsAuthOpen(true)}
                            className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-md border border-white/15 transition cursor-pointer"
                        >
                            <LogIn className="w-3.5 h-3.5 text-amber-300" />
                            Log In to Continue
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleStartNewProject}
                        className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-3.5 py-2 rounded-md transition cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Start New Project
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <section className="max-w-5xl mx-auto px-4 sm:px-8 py-8">
                {isLoading ? (
                    <div className="flex items-center justify-center py-24 text-slate-500 gap-2 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0a3d62]" />
                        <span>Checking your studio session...</span>
                    </div>
                ) : !user ? (
                    /* Guest Entry Card: Continue Previous Work vs Start New */
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-2xs max-w-2xl mx-auto text-center flex flex-col items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-[#f4fafe] border border-sky-200 flex items-center justify-center text-[#0a3d62]">
                            <FolderOpen className="w-6 h-6" />
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                            Welcome to the Book Publishing Studio
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg">
                            Log in to pick up right where you stopped across any device, or jump straight into a new manuscript as a guest.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                            <button
                                type="button"
                                onClick={() => setIsAuthOpen(true)}
                                className="inline-flex items-center gap-2 bg-[#0a3d62] hover:bg-[#0c4671] text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg transition cursor-pointer"
                            >
                                <LogIn className="w-4 h-4 text-amber-300" />
                                Log In to Continue Where You Stopped
                            </button>
                            <button
                                type="button"
                                onClick={handleStartNewProject}
                                className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg transition cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                                Start New Project
                            </button>
                        </div>
                    </div>
                ) : (
                    /* Signed-In Author Workspace: Previous Working Files + New Project */
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                                    Continue Where You Stopped
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                    Select any saved manuscript below to resume editing, or start a fresh book.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {/* Card 1: Always allow starting a new project */}
                            <button
                                type="button"
                                onClick={handleStartNewProject}
                                className="min-h-[180px] rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0a3d62] bg-white hover:bg-[#f4fafe]/40 p-5 flex flex-col items-center justify-center gap-2 text-center transition cursor-pointer group"
                            >
                                <div className="w-10 h-10 rounded-full bg-slate-100 group-hover:bg-[#0a3d62] text-slate-600 group-hover:text-white flex items-center justify-center transition">
                                    <Plus className="w-5 h-5" />
                                </div>
                                <span className="text-sm font-bold text-slate-900 group-hover:text-[#0a3d62]">
									Start New Book Project
								</span>
                                <span className="text-xs text-slate-500">
									Upload a .docx/.pdf or write from scratch
								</span>
                            </button>

                            {/* Saved Cloud Manuscripts */}
                            {projects.map((proj) => (
                                <div
                                    key={proj.id}
                                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between gap-4 hover:border-[#0a3d62]/60 transition"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            {proj.is_published ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
													<CheckCircle2 className="w-3 h-3" /> Published
												</span>
                                            ) : (
                                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
													In Progress
												</span>
                                            )}
                                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
												<Clock className="w-3 h-3" />
                                                {new Date(proj.updated_at).toLocaleDateString()}
											</span>
                                        </div>

                                        <h2 className="font-bold text-base text-slate-900 line-clamp-1">
                                            {proj.book_title || "Untitled Manuscript"}
                                        </h2>
                                        {proj.subtitle && (
                                            <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                                {proj.subtitle}
                                            </p>
                                        )}
                                        {proj.author_name && (
                                            <p className="text-xs text-slate-600 mt-1.5">
                                                By {proj.author_name}
                                            </p>
                                        )}
                                    </div>

                                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => router.push(`/editor/${proj.id}`)}
                                            className="flex-1 bg-[#0a3d62] hover:bg-[#0c4671] text-white text-xs font-semibold py-2 px-3 rounded-lg transition cursor-pointer"
                                        >
                                            Resume Editing
                                        </button>
                                        <button type='button'
                                                onClick={() => void handleDeleteProject(proj)}
                                                title="Delete Project"
                                                disabled={deletingId === proj.id}
                                                className='rounded-full p-1.5 border border-slate-200 text-slate-500 hover:rose-500 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50 transition cursor-pointer'>

                                            {deletingId === proj.id ? (
                                                <Loader2 className='w-4 h-4 animate-spin text-rose-600' />
                                            ):(
                                            <Trash className="w-4 h-4"/>
                                            )}
                                        </button>

                                        {proj.export_zip_url && (
                                            <a
                                                href={proj.export_zip_url}
                                                download
                                                title="Download Latest Print Package (.ZIP)"
                                                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0a3d62] hover:bg-slate-50 transition"
                                            >
                                                <Download className="w-4 h-4" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </section>

            <AuthModal
                isOpen={isAuthOpen}
                onClose={() => setIsAuthOpen(false)}
                reasonTitle="Log In to Continue Your Books"
                reasonDescription="Sign in to view and resume all your saved manuscripts, cover designs, and print packages."
                allowAiLearning={allowAiLearning}
                onAllowAiLearningChange={setAllowAiLearning}
                onAuthSuccess={async () => {
                    const supabase = createClient();
                    const { data } = await supabase.auth.getUser();
                    const activeUser = data.user ?? null;
                    setUser(activeUser);
                    await fetchUserProjects(activeUser);
                }}
            />
            <PipelineIntroBanner onStartCoAuthoredBook={() => {
                if(!user) {
                    setIsAuthOpen(true);
                    return;
                }
                void handleStartCoAuthoredBook()
            }} />
        </main>
    );
}
