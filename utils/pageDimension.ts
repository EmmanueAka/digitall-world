import { TrimSize } from "../components/studio/types";

export interface PageGeometry {
	widthPx: number;
	heightPx: number;
	marginX: number;
	marginY: number;
	contentHeightPx: number;
}

const DPI = 96;

export function getPageGeometry(trimSize?: TrimSize): PageGeometry {
	const safeTrim = trimSize || '6" × 9"';
	const matches = safeTrim.match(/([\d.]+)\s*"?\s*[×x]\s*([\d.]+)/i);
	const widthInches = matches ? parseFloat(matches[1]) : 6;
	const heightInches = matches ? parseFloat(matches[2]) : 9;

	const widthPx = Math.round(widthInches * DPI);
	const heightPx = Math.round(heightInches * DPI);

	// Proportional margins: ~0.55" on pocket sizes up to ~0.85" on A4/Letter
	const marginXInches = Math.min(0.85, Math.max(0.55, widthInches * 0.11));
	const marginYInches = Math.min(0.85, Math.max(0.6, heightInches * 0.08));

	const marginX = Math.round(marginXInches * DPI);
	const marginY = Math.round(marginYInches * DPI);

	return {
		widthPx,
		heightPx,
		marginX,
		marginY,
		contentHeightPx: heightPx - marginY * 2,
	};
}
