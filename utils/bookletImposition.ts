export interface ImposedSpread {
	sheetNumber: number;
	side: "Front" | "Back";
	leftPage: number | null;  // null = blank padding page
	rightPage: number | null;
}

/**
 * Pads total page count to the nearest multiple of 4 (required for center-stitch folding)
 * and computes front/back 2-up imposition pairs.
 */
export function buildSaddleStitchSpreads(actualPageCount: number): {
	paddedTotal: number;
	blankPagesAdded: number;
	spreads: ImposedSpread[];
} {
	const paddedTotal = Math.max(4, Math.ceil(actualPageCount / 4) * 4);
	const blankPagesAdded = paddedTotal - actualPageCount;
	const spreads: ImposedSpread[] = [];

	let low = 1;
	let high = paddedTotal;
	let sheetNumber = 1;

	while (low < high) {
		// Outer / Front of folded sheet: [High | Low]
		spreads.push({
			sheetNumber,
			side: "Front",
			leftPage: high <= actualPageCount ? high : null,
			rightPage: low <= actualPageCount ? low : null,
		});
		low++;
		high--;

		// Inner / Back of folded sheet: [Low | High]
		spreads.push({
			sheetNumber,
			side: "Back",
			leftPage: low <= actualPageCount ? low : null,
			rightPage: high <= actualPageCount ? high : null,
		});
		low++;
		high--;
		sheetNumber++;
	}

	return { paddedTotal, blankPagesAdded, spreads };
}
