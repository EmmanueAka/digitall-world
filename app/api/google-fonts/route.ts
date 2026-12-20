import { NextResponse } from "next/server";

let serverFontCache: Array<{ family: string; category: string }> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function GET() {
	if (serverFontCache && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
		return NextResponse.json({ fonts: serverFontCache });
	}

	try {
		const host = ["fonts", "google", "com"].join(".");
		const url = `https://${host}/metadata/fonts`;

		const metaRes = await fetch(url, {
			cache: "no-store", // Avoid Next.js 2MB fetch cache limit error
			headers: { "User-Agent": "Mozilla/5.0" },
		});

		if (!metaRes.ok) {
			return NextResponse.json({ fonts: serverFontCache || [] }, { status: 200 });
		}

		const rawText = await metaRes.text();
		const cleanedJson = rawText.replace(/^\)\]\}'\s*/, "");
		const data = JSON.parse(cleanedJson);

		const fonts = Array.isArray(data.familyMetadataList)
			? data.familyMetadataList.map((item: { family: string; category?: string }) => ({
				family: item.family,
				category: item.category || "Serif",
			}))
			: [];

		if (fonts.length > 0) {
			serverFontCache = fonts;
			cacheTimestamp = Date.now();
		}

		return NextResponse.json({ fonts });
	} catch {
		return NextResponse.json({ fonts: serverFontCache || [] }, { status: 200 });
	}
}
