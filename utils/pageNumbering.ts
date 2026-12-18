import { PageNumberFormat, PageNumberStyle } from "../components/studio/types";

function toRoman(num: number): string {
	if (num < 1) return String(num);
	const map: [number, string][] = [
		[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
		[100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
		[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
	];
	let result = "";
	let n = num;
	for (const [val, sym] of map) {
		while (n >= val) {
			result += sym;
			n -= val;
		}
	}
	return result;
}

export function formatPageNumber(
	pageNum: number,
	totalPages: number,
	style: PageNumberStyle,
	format: PageNumberFormat
): string {
	const raw =
		style === "roman"
			? toRoman(pageNum)
			: style === "roman-lower"
				? toRoman(pageNum).toLowerCase()
				: String(pageNum);

	const totalRaw =
		style === "roman"
			? toRoman(totalPages)
			: style === "roman-lower"
				? toRoman(totalPages).toLowerCase()
				: String(totalPages);

	switch (format) {
		case "page-x":
			return `Page ${raw}`;
		case "page-x-of-y":
			return `Page ${raw} of ${totalRaw}`;
		case "dash-x-dash":
			return `— ${raw} —`;
		case "number-only":
		default:
			return raw;
	}
}
