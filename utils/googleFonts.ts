export interface BookFontOption {
	name: string;
	category: "Book Serif" | "Modern Sans" | "Classic Display" | "Monospace";
	cssFamily: string;
}

export const BOOK_GOOGLE_FONTS: BookFontOption[] = [
	// Book Serifs (Ideal for novels, non-fiction & academic books)
	{ name: "Merriweather", category: "Book Serif", cssFamily: "'Merriweather', Georgia, serif" },
	{ name: "Lora", category: "Book Serif", cssFamily: "'Lora', Georgia, serif" },
	{ name: "EB Garamond", category: "Book Serif", cssFamily: "'EB Garamond', Garamond, serif" },
	{ name: "Libre Baskerville", category: "Book Serif", cssFamily: "'Libre Baskerville', Georgia, serif" },
	{ name: "Playfair Display", category: "Book Serif", cssFamily: "'Playfair Display', Georgia, serif" },
	{ name: "Crimson Pro", category: "Book Serif", cssFamily: "'Crimson Pro', Georgia, serif" },
	{ name: "Cormorant Garamond", category: "Book Serif", cssFamily: "'Cormorant Garamond', Garamond, serif" },
	{ name: "Spectral", category: "Book Serif", cssFamily: "'Spectral', Georgia, serif" },
	{ name: "Source Serif 4", category: "Book Serif", cssFamily: "'Source Serif 4', Georgia, serif" },
	{ name: "PT Serif", category: "Book Serif", cssFamily: "'PT Serif', Georgia, serif" },
	{ name: "Noto Serif", category: "Book Serif", cssFamily: "'Noto Serif', Georgia, serif" },
	{ name: "Bitter", category: "Book Serif", cssFamily: "'Bitter', Georgia, serif" },
	{ name: "Vollkorn", category: "Book Serif", cssFamily: "'Vollkorn', Georgia, serif" },
	{ name: "Cardo", category: "Book Serif", cssFamily: "'Cardo', Georgia, serif" },
	{ name: "Alegreya", category: "Book Serif", cssFamily: "'Alegreya', Georgia, serif" },
	{ name: "Newsreader", category: "Book Serif", cssFamily: "'Newsreader', Georgia, serif" },
	{ name: "Literata", category: "Book Serif", cssFamily: "'Literata', Georgia, serif" },
	{ name: "Bodoni Moda", category: "Book Serif", cssFamily: "'Bodoni Moda', Georgia, serif" },

	// Modern Sans-Serif (Ideal for workbooks, guides & business books)
	{ name: "Inter", category: "Modern Sans", cssFamily: "'Inter', system-ui, sans-serif" },
	{ name: "Open Sans", category: "Modern Sans", cssFamily: "'Open Sans', system-ui, sans-serif" },
	{ name: "Lato", category: "Modern Sans", cssFamily: "'Lato', system-ui, sans-serif" },
	{ name: "Montserrat", category: "Modern Sans", cssFamily: "'Montserrat', system-ui, sans-serif" },
	{ name: "Poppins", category: "Modern Sans", cssFamily: "'Poppins', system-ui, sans-serif" },
	{ name: "Raleway", category: "Modern Sans", cssFamily: "'Raleway', system-ui, sans-serif" },
	{ name: "Work Sans", category: "Modern Sans", cssFamily: "'Work Sans', system-ui, sans-serif" },
	{ name: "DM Sans", category: "Modern Sans", cssFamily: "'DM Sans', system-ui, sans-serif" },
	{ name: "Plus Jakarta Sans", category: "Modern Sans", cssFamily: "'Plus Jakarta Sans', system-ui, sans-serif" },
	{ name: "Nunito", category: "Modern Sans", cssFamily: "'Nunito', system-ui, sans-serif" },
	{ name: "Source Sans 3", category: "Modern Sans", cssFamily: "'Source Sans 3', system-ui, sans-serif" },
	{ name: "Mulish", category: "Modern Sans", cssFamily: "'Mulish', system-ui, sans-serif" },

	// Classic & Editorial Display (Ideal for chapter titles & poetry)
	{ name: "Cinzel", category: "Classic Display", cssFamily: "'Cinzel', Georgia, serif" },
	{ name: "Abril Fatface", category: "Classic Display", cssFamily: "'Abril Fatface', Georgia, serif" },
	{ name: "Prata", category: "Classic Display", cssFamily: "'Prata', Georgia, serif" },
	{ name: "Yeseva One", category: "Classic Display", cssFamily: "'Yeseva One', Georgia, serif" },
	{ name: "Philosopher", category: "Classic Display", cssFamily: "'Philosopher', Georgia, serif" },
	{ name: "Fraunces", category: "Classic Display", cssFamily: "'Fraunces', Georgia, serif" },

	// Monospace (Ideal for technical manuals, scripts & code books)
	{ name: "JetBrains Mono", category: "Monospace", cssFamily: "'JetBrains Mono', monospace" },
	{ name: "Fira Code", category: "Monospace", cssFamily: "'Fira Code', monospace" },
	{ name: "IBM Plex Mono", category: "Monospace", cssFamily: "'IBM Plex Mono', monospace" },
	{ name: "Courier Prime", category: "Monospace", cssFamily: "'Courier Prime', monospace" },
];

const loadedFonts = new Set<string>();
const loadingFonts = new Set<string>();
let cachedFullFontList: BookFontOption[] | null = null;

/**
 * Dynamically injects a Google Fonts stylesheet (including Regular, Bold, and Italic)
 * into <head> on demand so any selected font renders immediately.
 */
export function loadGoogleFont(fontName: string): void {
	if (
		typeof document === "undefined" ||
		!fontName ||
		loadedFonts.has(fontName) ||
		loadingFonts.has(fontName)
	) {
		return;
	}

	const encodedFamily = encodeURIComponent(fontName).replace(/%20/g, "+");
	const host = ["fonts", "googleapis", "com"].join(".");
	const href = `https://${host}/css2?family=${encodedFamily}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;

	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = href;
	loadingFonts.add(fontName);
	link.onload = () => {
		loadingFonts.delete(fontName);
		loadedFonts.add(fontName);
	};
	link.onerror = () => {
		loadingFonts.delete(fontName);
		link.remove();
		console.error(`[google-fonts] Failed to load stylesheet for "${fontName}".`);
	};
	document.head.appendChild(link);
}


/**
 * Fetches the full live Google Fonts catalog via /api/google-fonts (no API key needed)
 * and merges it with BOOK_GOOGLE_FONTS.
 */
export async function fetchAllGoogleFonts(): Promise<BookFontOption[]> {
	if (cachedFullFontList) return cachedFullFontList;

	try {
		const res = await fetch("/api/google-fonts");
		if (!res.ok) return BOOK_GOOGLE_FONTS;

		const data = await res.json();
		const items: Array<{ family: string; category?: string }> = Array.isArray(data.fonts)
			? data.fonts
			: Array.isArray(data.familyMetadataList)
				? data.familyMetadataList
				: [];

		if (items.length === 0) return BOOK_GOOGLE_FONTS;

		const catMap: Record<string, BookFontOption["category"]> = {
			serif: "Book Serif",
			"sans serif": "Modern Sans",
			"sans-serif": "Modern Sans",
			display: "Classic Display",
			handwriting: "Classic Display",
			monospace: "Monospace",
		};

		const seen = new Set(BOOK_GOOGLE_FONTS.map((f) => f.name.toLowerCase()));
		const dynamicFonts: BookFontOption[] = [];

		for (const item of items) {
			if (!item.family || seen.has(item.family.toLowerCase())) continue;
			seen.add(item.family.toLowerCase());

			const category = catMap[(item.category || "").toLowerCase()] || "Book Serif";
			const fallback =
				category === "Modern Sans"
					? "sans-serif"
					: category === "Monospace"
						? "monospace"
						: "serif";

			dynamicFonts.push({
				name: item.family,
				category,
				cssFamily: `'${item.family}', ${fallback}`,
			});
		}

		cachedFullFontList = [...BOOK_GOOGLE_FONTS, ...dynamicFonts];
		return cachedFullFontList;
	} catch {
		return BOOK_GOOGLE_FONTS;
	}
}

