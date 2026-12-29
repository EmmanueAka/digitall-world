"use client";

import React, { useState } from "react";
import { X, Globe, FileDown, Download, CheckCircle2,Loader2 } from "lucide-react";
import { TrimSize } from "./types";

interface PublishModalProps {
	isOpen: boolean;
	onClose: () => void;
	bookTitle: string;
	retailPrice: string;
	onRetailPriceChange: (price: string) => void;
	trimSize: TrimSize;
	estimatedPages: number;
	spineWidth: string;
	isPublishedToStore: boolean;
	onConfirmPublish: () => void;
	isAuthenticated: boolean;
	allowAiLearning: boolean;
	onAllowAiLearningChange: (val: boolean) => void;
	onRequireAuth: (resumeAction: () => Promise<void> | void) => void;
	onDownloadFile: (format: "PDF" | "EPUB" | "DOCX" | "TXT") => void;
}

export default function PublishModal({
										 allowAiLearning,
										 onAllowAiLearningChange,
										onRequireAuth,
	                                     isOpen,
	                                     onClose,
	                                     bookTitle,
	                                     retailPrice,
	                                     onRetailPriceChange,
	                                     trimSize,
	                                     estimatedPages,
	                                     spineWidth,
	                                     isPublishedToStore,
	                                     onConfirmPublish,
	                                     onDownloadFile,
										 isAuthenticated,
                                     }: PublishModalProps) {
	const [publishTab, setPublishTab] = useState<"store" | "download">("store");
	const [exportingFormat, setExportingFormat] = useState<"PDF" | "EPUB" | "DOCX" | "TXT" | null>(null);
	const [isPublishing, setIsPublishing] = useState(false);

	if (!isOpen) return null;

	const runExport = async (format: "PDF" | "EPUB" | "DOCX" | "TXT") => {
		if (exportingFormat) return;
		setExportingFormat(format);
		try {
			await onDownloadFile(format);
		} finally {
			setExportingFormat(null);
		}
	};

	const handleProtectedDownload = (format: "PDF" | "EPUB" | "DOCX" | "TXT") => {
		if (!isAuthenticated) {
			onRequireAuth(() => runExport(format));
			return;
		}
		void runExport(format);
	};

	const runPublish = async () => {
		if (isPublishing) return;
		setIsPublishing(true);
		try {
			await onConfirmPublish();
		} finally {
			setIsPublishing(false);
		}
	};


	const handleProtectedPublish = () => {
		if(!isAuthenticated){
			onRequireAuth(() => runPublish());
			return
		}
		void runPublish();
	}

	const numericPrice = parseFloat(retailPrice || "0");
	const estimatedRoyalty = (isNaN(numericPrice) ? 0 : numericPrice * 0.7).toFixed(2);

	return (
		<div
			className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-2xs flex items-center justify-center p-4"
			role="dialog"
			aria-modal="true"
			aria-labelledby="publish-modal-title"
		>
			<div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
				{/* Modal Header */}
				<div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
					<h2 id="publish-modal-title" className="text-base font-bold text-slate-900">
						Publish &amp; Export Studio
					</h2>
					<button
						type="button"
						onClick={onClose}
						aria-label="Close modal"
						className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100 transition"
					>
						<X className="w-5 h-5" />
					</button>
				</div>

				{/* Mode Switcher Tabs */}
				<div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-sm font-medium">
					<button
						type="button"
						onClick={() => setPublishTab("store")}
						className={`py-3 flex items-center justify-center gap-2 border-b-2 transition ${
							publishTab === "store"
								? "border-[#0a3d62] text-[#0a3d62] bg-white"
								: "border-transparent text-slate-500 hover:text-slate-800"
						}`}
					>
						<Globe className="w-4 h-4" />
						<span>Publish to Bookstore</span>
					</button>
					<button
						type="button"
						onClick={() => setPublishTab("download")}
						className={`py-3 flex items-center justify-center gap-2 border-b-2 transition ${
							publishTab === "download"
								? "border-[#0a3d62] text-[#0a3d62] bg-white"
								: "border-transparent text-slate-500 hover:text-slate-800"
						}`}
					>
						<FileDown className="w-4 h-4" />
						<span>Download Files</span>
					</button>
				</div>

				{/* Tab 1: Publish Directly to Bookstore */}
				{publishTab === "store" && (
					<div className="p-6 flex flex-col gap-4">
						<p className="text-xs text-slate-600 leading-relaxed">
							List <strong className="text-slate-900">{bookTitle}</strong> directly in the Signs DigitAll Bookstore for readers to purchase as an eBook or Print-on-Demand paperback.
						</p>

						<div className="grid grid-cols-2 gap-3">
							<div className="flex flex-col gap-1">
								<label htmlFor="store-list-price" className="text-xs font-semibold text-slate-700">
									List Price (USD)
								</label>
								<input
									id="store-list-price"
									type="number"
									step="0.01"
									min="0"
									value={retailPrice}
									onChange={(e) => onRetailPriceChange(e.target.value)}
									className="border border-slate-200 rounded-md p-2 text-sm font-medium text-slate-900 focus:border-[#0a3d62] focus:outline-none"
								/>
							</div>
							<div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-700">
                  Est. Author Royalty (70%)
                </span>
								<div className="border border-emerald-200 bg-emerald-50/70 rounded-md p-2 text-sm font-semibold text-emerald-700 tabular-nums">
									${estimatedRoyalty} / sale
								</div>
							</div>
						</div>

						<div className="bg-[#f4fafe] border border-sky-200/70 rounded-lg p-3.5 text-xs text-slate-700 flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 font-semibold text-[#0a3d62]">
								<CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
								<span>Bookstore Distribution Package Included</span>
							</div>
							<span>
                • Trim &amp; Specs: {trimSize} ({estimatedPages} pages, {spineWidth}&quot; spine)
              </span>
							<span>• Free Platform ISBN: 978-1-958420-04-2 assigned automatically</span>
						</div>

						<button
							type="button"
							disabled={isPublishing}
							onClick={handleProtectedPublish}
							className="w-full bg-[#0a3d62] hover:bg-[#0c4671] disabled:opacity-70 text-white font-medium py-2.5 rounded-lg text-sm transition mt-1 shadow-xs flex items-center justify-center gap-2"
						>
							{isPublishing && <Loader2 className="w-4 h-4 animate-spin" />}
							<span>
								{isPublishing
									? "Publishing to Bookstore..."
									: isPublishedToStore
										? "Update Bookstore Listing"
										: "Publish to Signs DigitAll Store"}
							</span>
						</button>

					</div>
				)}

				{/* Tab 2: Download Print & Digital Files */}
				{/* Tab 2: Download Print & Digital Files */}
				{publishTab === "download" && (
					<div className="p-6 flex flex-col gap-3">
						{!isAuthenticated && (
							<div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
								<strong>Free Author Account Required:</strong> Selecting any export format below will prompt you to create a free login so your project is safely saved before downloading.
							</div>
						)}

						{exportingFormat && (
							<div
								role="status"
								aria-live="polite"
								className="bg-[#f4fafe] border border-sky-200 rounded-lg p-3 flex items-center gap-2.5 text-xs text-[#0a3d62]"
							>
								<Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#0a3d62]" />
								<span>
									Generating <strong>{exportingFormat}</strong> export package, please wait...
								</span>
							</div>
						)}

						<p className="text-xs text-slate-600 mb-1">
							Export your formatted interior manuscript and wraparound cover files for external printing or personal distribution.
						</p>

						<button
							type="button"
							disabled={Boolean(exportingFormat)}
							onClick={() => handleProtectedDownload("PDF")}
							className="flex items-center justify-between p-3.5 border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/40 disabled:opacity-50 rounded-lg text-left transition group cursor-pointer"
						>
							<div>
								<p className="text-sm font-semibold text-slate-900 group-hover:text-[#0a3d62]">
									Print Package: Covers (JPG) + Interior (PDF) (.ZIP)
								</p>
								<p className="text-xs text-slate-500">
									Front &amp; back covers as JPG images + exact {trimSize} formatted interior PDF
								</p>
							</div>
							{exportingFormat === "PDF" ? (
								<Loader2 className="w-4 h-4 text-[#0a3d62] animate-spin shrink-0" />
							) : (
								<Download className="w-4 h-4 text-[#0a3d62] shrink-0" />
							)}
						</button>

						<button
							type="button"
							disabled={Boolean(exportingFormat)}
							onClick={() => handleProtectedDownload("EPUB")}
							className="flex items-center justify-between p-3.5 border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/40 disabled:opacity-50 rounded-lg text-left transition group"
						>
							<div>
								<p className="text-sm font-semibold text-slate-900 group-hover:text-[#0a3d62]">
									Reflowable eBook (EPUB 3.0)
								</p>
								<p className="text-xs text-slate-500">
									Compatible with Kindle, Apple Books, and Kobo
								</p>
							</div>
							{exportingFormat === "EPUB" ? (
								<Loader2 className="w-4 h-4 text-[#0a3d62] animate-spin shrink-0" />
							) : (
								<Download className="w-4 h-4 text-[#0a3d62] shrink-0" />
							)}
						</button>

						<button
							type="button"
							disabled={Boolean(exportingFormat)}
							onClick={() => handleProtectedDownload("DOCX")}
							className="flex items-center justify-between p-3.5 border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/40 disabled:opacity-50 rounded-lg text-left transition group"
						>
							<div>
								<p className="text-sm font-semibold text-slate-900 group-hover:text-[#0a3d62]">
									Edited Manuscript (.DOCX)
								</p>
								<p className="text-xs text-slate-500">
									Editable Word document with headings and page breaks
								</p>
							</div>
							{exportingFormat === "DOCX" ? (
								<Loader2 className="w-4 h-4 text-[#0a3d62] animate-spin shrink-0" />
							) : (
								<Download className="w-4 h-4 text-[#0a3d62] shrink-0" />
							)}
						</button>

						<button
							type="button"
							disabled={Boolean(exportingFormat)}
							onClick={() => handleProtectedDownload("TXT")}
							className="flex items-center justify-between p-3.5 border border-slate-200 hover:border-[#0a3d62] hover:bg-[#f4fafe]/40 disabled:opacity-50 rounded-lg text-left transition group"
						>
							<div>
								<p className="text-sm font-semibold text-slate-900 group-hover:text-[#0a3d62]">
									Plain Text Manuscript (.TXT)
								</p>
								<p className="text-xs text-slate-500">Clean universal text backup</p>
							</div>
							{exportingFormat === "TXT" ? (
								<Loader2 className="w-4 h-4 text-[#0a3d62] animate-spin shrink-0" />
							) : (
								<Download className="w-4 h-4 text-[#0a3d62] shrink-0" />
							)}
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
