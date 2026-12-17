"use client";

import React from "react";
import { Sparkles, CheckCircle2, Check, X } from "lucide-react";
import { AISuggestion } from "../types";

interface AIEditPanelProps {
	suggestions: AISuggestion[];
	onRunAIScan: () => void;
	onAcceptSuggestion: (suggestion: AISuggestion) => void;
	onDismissSuggestion: (id: string) => void;
}

export default function AIEditPanel({
	                                    suggestions,
	                                    onRunAIScan,
	                                    onAcceptSuggestion,
	                                    onDismissSuggestion,
                                    }: AIEditPanelProps) {
	return (
		<div className="p-4 flex flex-col gap-4 overflow-y-auto">
			<div className="bg-[#f4fafe] border border-sky-200/70 rounded-lg p-3.5 flex flex-col gap-2">
				<div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0a3d62]">
            AI Copy-Editor
          </span>
					<Sparkles className="w-4 h-4 text-amber-500" />
				</div>
				<p className="text-xs text-slate-600 leading-relaxed">
					Review AI-suggested improvements for active voice, punctuation, and flow—or edit directly on the page.
				</p>
				<button
					type="button"
					onClick={onRunAIScan}
					className="w-full bg-[#0a3d62] hover:bg-[#0c4671] text-white text-xs font-medium py-2 rounded-md transition"
				>
					Re-Scan Active Chapter
				</button>
			</div>

			{suggestions.length === 0 ? (
				<div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-lg">
					<CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
					<p className="text-sm font-medium text-slate-800">All suggestions resolved!</p>
					<p className="text-xs text-slate-500 mt-1">
						Your chapter looks clean and ready for publishing.
					</p>
				</div>
			) : (
				<div className="flex flex-col gap-3">
					{suggestions.map((sug) => (
						<div
							key={sug.id}
							className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col gap-2.5 shadow-2xs"
						>
							<div className="flex items-center justify-between">
                <span className="bg-[#f4fafe] text-[#0a3d62] text-xs font-medium px-2 py-0.5 rounded">
                  {sug.category}
                </span>
								<span className="text-xs text-slate-400">p. {sug.page}</span>
							</div>
							<p className="text-xs text-slate-500">{sug.reason}</p>
							<div className="text-xs bg-slate-50 p-2 rounded border border-slate-100">
								<span className="line-through text-slate-400 block">{sug.original}</span>
								<span className="font-semibold text-[#0a3d62]">{sug.replacement}</span>
							</div>
							<div className="flex items-center gap-2 pt-1">
								<button
									type="button"
									onClick={() => onAcceptSuggestion(sug)}
									className="flex-1 inline-flex items-center justify-center gap-1 bg-[#0a3d62] hover:bg-[#0c4671] text-white text-xs font-medium py-1.5 rounded transition"
								>
									<Check className="w-3.5 h-3.5" /> Apply
								</button>
								<button
									type="button"
									onClick={() => onDismissSuggestion(sug.id)}
									className="inline-flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium px-3 py-1.5 rounded transition"
								>
									<X className="w-3.5 h-3.5" /> Ignore
								</button>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
