import { NextResponse } from "next/server";

export const revalidate = 86400; // Cache for 24 hours

export async function GET() {
	try {
		const res = await fetch("https://google.com", {
			next: { revalidate: 86400 },
		});
		if (!res.ok) {
			return NextResponse.json({ familyMetadataList: [] }, { status: 200 });
		}

		// Google prefixes the metadata response with ")]}'\n" to prevent XSSI
		const rawText = await res.text();
		const cleanedJson = rawText.replace(/^\)\]\}'\s*/, "");
		const data = JSON.parse(cleanedJson);

		const list = Array.isArray(data.familyMetadataList)
			? data.familyMetadataList.map((item: { family: string; category?: string }) => ({
				family: item.family,
				category: item.category || "Serif",
			}))
			: [];

		return NextResponse.json({ fonts: list });
	} catch {
		return NextResponse.json({ fonts: [] }, { status: 200 });
	}
}
