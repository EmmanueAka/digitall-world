// components/studio/AuthModal.tsx
"use client";

import React, { useState } from "react";
import { X, Cloud, Sparkles, Loader2, CheckCircle2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import {motion, AnimatePresence, type Variants} from "framer-motion";

interface AuthModalProps {
    isOpen: boolean;
    onClose: () => void;
    reasonTitle?: string;
    reasonDescription?: string;
    allowAiLearning: boolean;
    onAllowAiLearningChange: (val: boolean) => void;
    onAuthSuccess: () => Promise<void> | void;
}

const backdropVariant = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.2} },
    exit: { opacity: 0, transition: { duration: 0.15}},
};

const modalVariants: Variants = {
    hidden: { opacity: 0, scale: 0.95, y: 12 },
    visible: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { type: "spring", stiffness: 400, damping: 30 },
    },
    exit: {
        opacity: 0,
        scale: 0.95,
        y: 8,
        transition: { duration: 0.15, ease: "easeIn" },
    },
};

export default function AuthModal({
                                      isOpen,
                                      onClose,
                                      reasonTitle = "Save Your Book to the Cloud",
                                      reasonDescription = "Create a free Signs DigitAll Author Account so your manuscript, cover design, and formatting are safely backed up and accessible anywhere.",
                                      allowAiLearning,
                                      onAllowAiLearningChange,
                                      onAuthSuccess,
                                  }: AuthModalProps) {
    const [mode, setMode] = useState<"signup" | "login">("signup");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [fullName, setFullName] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [infoMsg, setInfoMsg] = useState<string | null>(null);

    if (!isOpen) return null;

    const supabase = createClient();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setInfoMsg(null);
        setIsLoading(true);

        try {
            if (mode === "signup") {
                const { data, error } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                    options: {
                        data: { full_name: fullName.trim() },
                    },
                });

                if (error) {
                    setErrorMsg(error.message);
                    return;
                }

                if (data.session) {
                    await onAuthSuccess();
                    onClose();
                } else {
                    setInfoMsg(
                        "Check your email inbox to confirm your account, then sign in to sync & download your project."
                    );
                }
            } else {
                const { error } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password,
                });

                if (error) {
                    setErrorMsg(error.message);
                    return;
                }

                await onAuthSuccess();
                onClose();
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleAuth = async () => {
        setErrorMsg(null);
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: window.location.href,
            },
        });
    };

    return (
        <AnimatePresence>
            {isOpen && (
        <motion.div
            variants={backdropVariant}
            initial="hidden"
            animate="visible"
            onClick={onClose}
            exit="exit"
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-2xs flex items-center justify-center p-4 transition-all duration-300 "
            role="dialog"
            aria-modal="true"
        >
            <motion.div
                variants={modalVariants}
                onClick={(e) => e.stopPropagation()}
                className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 bg-[#0a3d62] text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Cloud className="w-4 h-4 text-amber-400" />
                        <h2 className="text-sm font-bold">{reasonTitle}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close authentication modal"
                        className="text-white/75 hover:text-white p-1 rounded"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-6 flex flex-col gap-4">
                    <p className="text-xs text-slate-600 leading-relaxed">{reasonDescription}</p>

                    {/* Mode Switcher */}
                    <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => {
                                setMode("signup");
                                setErrorMsg(null);
                            }}
                            className={`py-1.5 rounded-md transition ${
                                mode === "signup"
                                    ? "bg-white text-[#0a3d62] shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Create Free Account
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setMode("login");
                                setErrorMsg(null);
                            }}
                            className={`py-1.5 rounded-md transition ${
                                mode === "login"
                                    ? "bg-white text-[#0a3d62] shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Sign In
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                        {mode === "signup" && (
                            <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-slate-700">Author / Pen Name</label>
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="e.g. Dr. Elena Vance"
                                    className="border border-slate-200 rounded-md px-3 py-2 text-xs text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                                />
                            </div>
                        )}

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-semibold text-slate-700">Email Address</label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="author@example.com"
                                className="border border-slate-200 rounded-md px-3 py-2 text-xs text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                            />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-semibold text-slate-700">Password</label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="At least 6 characters"
                                className="border border-slate-200 rounded-md px-3 py-2 text-xs text-slate-900 focus:border-[#0a3d62] focus:outline-none"
                            />
                        </div>

                        {/* Opt-in AI Editorial Learning Consent */}
                        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#f4fafe] border border-sky-200/80 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={allowAiLearning}
                                onChange={(e) => onAllowAiLearningChange(e.target.checked)}
                                className="mt-0.5 rounded border-slate-300 text-[#0a3d62]"
                            />
                            <span className="text-[11px] text-slate-700 leading-snug">
								<strong className="text-[#0a3d62] inline-flex items-center gap-1">
									<Sparkles className="w-3 h-3 text-amber-500" /> Help improve Signs DigitAll AI:
								</strong>{" "}
                                Allow anonymized structural &amp; edit patterns from this book to train better writing &amp; design suggestions.
							</span>
                        </label>

                        {errorMsg && (
                            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                                {errorMsg}
                            </p>
                        )}

                        {infoMsg && (
                            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 flex items-start gap-1.5">
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{infoMsg}</span>
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-[#0a3d62] hover:bg-[#0c4671] disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg text-xs transition flex items-center justify-center gap-1.5"
                        >
                            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {mode === "signup" ? "Create Account & Save Project" : "Sign In & Continue"}
                        </button>
                    </form>

                    <div className="relative flex items-center justify-center text-[10px] uppercase text-slate-400">
                        <span className="bg-white px-2 z-10">or</span>
                        <div className="absolute inset-x-0 border-t border-slate-200" />
                    </div>

                    <button
                        type="button"
                        onClick={handleGoogleAuth}
                        className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-2 rounded-lg text-xs transition"
                    >
                        Continue with Google
                    </button>
                </div>
            </motion.div>
        </motion.div>
            )}
        </AnimatePresence>
    );
}
