"use client";

import React from "react";
import { PaperStock, TrimSize } from "../types";

interface TypographyPanelProps {
	trimSize: TrimSize;
	onTrimSizeChange: (size: TrimSize) => void;
	paperStock: PaperStock;
	onPaperStockChange: (stock: PaperStock) => void;
}

export default function TypographyPanel({
	                                        trimSize,
	                                        onTrimSizeChange,
	                                        paperStock,
	                                        onPaperStockChange,
                                        }: TypographyPanelProps) {
	return (
		<div className="p-4 flex flex-col gap-5">
			<div className="flex flex-col gap-1.5">
				<label
					htmlFor="inspector-trim-size"
					className="text-xs font-semibold uppercase tracking-wider text-slate-500"
				>
					Book Trim Size
				</label>
				<select
					id="inspector-trim-size"
					value={trimSize}
					onChange={(e) => onTrimSizeChange(e.target.value as TrimSize)}
					className="border border-slate-200 rounded-md text-sm p-2 text-slate-800 bg-white focus:border-[#0a3d62] focus:outline-none"
				>
					<option value='6" × 9"'>6&quot; × 9&quot; Trade Paperback</option>
					<option value='5.5" × 8.5"'>5.5&quot; × 8.5&quot; Digest Edition</option>
					<option value='8.5" × 11"'>8.5&quot; × 11&quot; Textbook / Manual</option>
				</select>
			</div>

			<div className="flex flex-col gap-1.5">
				<label
					htmlFor="inspector-paper-stock"
					className="text-xs font-semibold uppercase tracking-wider text-slate-500"
				>
					Interior Paper Stock
				</label>
				<select
					id="inspector-paper-stock"
					value={paperStock}
					onChange={(e) => onPaperStockChange(e.target.value as PaperStock)}
					className="border border-slate-200 rounded-md text-sm p-2 text-slate-800 bg-white focus:border-[#0a3d62] focus:outline-none"
				>
					<option value="60# Cream">60# Cream (Fiction / Non-Fiction)</option>
					<option value="50# White">50# Crisp White (Technical / Illustrated)</option>
				</select>
			</div>

			<div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col gap-2.5 text-xs">
				<span className="font-semibold text-slate-800">Auto-Typesetting Rules</span>
				<label className="flex items-center justify-between cursor-pointer">
					<span className="text-slate-700">Smart Curly Quotes &amp; Em-Dashes</span>
					<input type="checkbox" defaultChecked className="rounded text-[#0a3d62]" />
				</label>
				<label className="flex items-center justify-between cursor-pointer">
					<span className="text-slate-700">Widow &amp; Orphan Line Control</span>
					<input type="checkbox" defaultChecked className="rounded text-[#0a3d62]" />
				</label>
			</div>
		</div>
	);
}
