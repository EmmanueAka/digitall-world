import { NextRequest, NextResponse } from "next/server";

export interface AISuggestionPayload {
	id: string;
	category:
		| "Grammar & Punctuation"
		| "Style & Clarity"
		| "Active Voice"
		| "Book Typography"
		| "Originality & Plagiarism";
	page: number;
	original: string;
	replacement: string;
	reason: string;
	sourceUrl?: string;
}

/**
 * 1. Internal Plagiarism & Duplicate Passage Scanner (N-gram & sentence overlap)
 */
function detectInternalDuplication(text: string): AISuggestionPayload[] {
	const findings: AISuggestionPayload[] = [];
	const sentences = text
		.split(/(?<=[.!?])\s+/)
		.map((s) => s.trim())
		.filter((s) => s.split(/\s+/).length >= 8);

	const seenNormalized = new Map<string, number>();

	sentences.forEach((sentence, idx) => {
		const norm = sentence.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ");
		const firstIndex = seenNormalized.get(norm);

		if (firstIndex !== undefined) {
			const page = Math.max(1, Math.ceil((idx + 1) / 12));
			findings.push({
				id: `dup-${idx}`,
				category: "Originality & Plagiarism",
				page,
				original: sentence,
				replacement: `[Rewrite or vary this repeated passage: ${sentence}]`,
				reason: "Duplicate sentence detected earlier in your manuscript (self-plagiarism / repetition).",
			});
		} else {
			seenNormalized.set(norm, idx);
		}
	});

	return findings.slice(0, 8);
}

/**
 * 2. External Web / Published Source Similarity Check (Zero API key required via DuckDuckGo HTML fallback)
 */
async function checkExternalWebMatches(text: string): Promise<{
	matches: AISuggestionPayload[];
	checkedCount: number;
}> {
	const sentences = text
		.split(/(?<=[.!?])\s+/)
		.map((s) => s.trim())
		.filter((s) => {
			const words = s.split(/\s+/);
			// Check substantive sentences (10–24 words) that aren't already wrapped in quotation marks
			return words.length >= 10 && words.length <= 24 && !/^["“].*["”]$/.test(s);
		});

	// Sample up to 5 evenly spaced sentences across the manuscript for fast response times
	const step = Math.max(1, Math.floor(sentences.length / 5));
	const samples = sentences.filter((_, i) => i % step === 0).slice(0, 5);
	const matches: AISuggestionPayload[] = [];

	for (let i = 0; i < samples.length; i++) {
		const candidate = samples[i];
		try {
			const query = encodeURIComponent(`"${candidate}"`);
			const searchUrl = ["https:", "", "https://duckduckgo.com", "html", `?q=${query}`].join("/");
			const res = await fetch(searchUrl, {
				headers: { "User-Agent": "Mozilla/5.0" },
			});

			if (!res.ok) continue;
			const html = await res.text();

			// Check if search results contain an exact snippet match without "No results found"
			const hasExactMatch =
				!html.includes("No results found") &&
				html.toLowerCase().includes(candidate.slice(0, 45).toLowerCase());

			if (hasExactMatch) {
				const urlMatch = html.match(/class="result__url"[^>]*href="([^"]+)"/i);
				const page = Math.max(1, Math.ceil(((i * step) + 1) / 12));

				matches.push({
					id: `plag-web-${i}-${Date.now()}`,
					category: "Originality & Plagiarism",
					page,
					original: candidate,
					replacement: `“${candidate}” (Add citation or paraphrase in your own words)`,
					reason:
						"Exact phrase match found on external web sources—cite the source or paraphrase before KDP submission.",
					sourceUrl: urlMatch?.[1]
						? urlMatch[1].startsWith("http")
							? urlMatch[1]
							: `https://${urlMatch[1]}`
						: undefined,
				});
			}
		} catch {
			// Continue checking remaining sentences if one request times out
		}
	}

	return { matches, checkedCount: samples.length };
}

/**
 * 3. Built-in Copy-Editing & Typography Rules
 */
function runHeuristicCopyEdit(text: string): AISuggestionPayload[] {
	const results: AISuggestionPayload[] = [];
	const estimatePage = (charIdx: number) => {
		const prefixWords = text.slice(0, charIdx).split(/\s+/).filter(Boolean).length;
		return Math.max(1, Math.ceil(prefixWords / 250));
	};

	const pushMatch = (
		regex: RegExp,
		category: AISuggestionPayload["category"],
		buildReplacement: (match: RegExpExecArray) => string,
		reason: string
	) => {
		let match: RegExpExecArray | null;
		while ((match = regex.exec(text)) !== null) {
			if (results.length >= 20) break;
			const original = match[0];
			const replacement = buildReplacement(match);
			if (original !== replacement) {
				results.push({
					id: `sug-${results.length + 1}-${match.index}`,
					category,
					page: estimatePage(match.index),
					original,
					replacement,
					reason,
				});
			}
		}
	};

	pushMatch(
		/\b([a-zA-Z]{2,})\s+\1\b/gi,
		"Grammar & Punctuation",
		(m) => m[1],
		"Duplicate consecutive word detected."
	);
	pushMatch(
		/"([^"\n]{3,80})"/g,
		"Book Typography",
		(m) => `“${m[1]}”`,
		"Convert straight quotes into professional book typographic quotes."
	);
	pushMatch(
		/(\w)\s?--\s?(\w)/g,
		"Book Typography",
		(m) => `${m[1]}—${m[2]}`,
		"Replace double hyphens with a typeset em-dash (—)."
	);
	pushMatch(
		/\bin order to\b/gi,
		"Style & Clarity",
		(m) => (m[0][0] === "I" ? "To" : "to"),
		"Tighten wordy phrasing ('in order to' -> 'to')."
	);

	return results;
}

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const text = typeof body?.text === "string" ? body.text.trim() : "";
		if (!text) {
			return NextResponse.json({
				suggestions: [],
				originalityScore: 100,
				checkedSentences: 0,
			});
		}

		// Run internal duplication + external web similarity check in parallel with copy-editing
		const [internalDups, webCheck] = await Promise.all([
			Promise.resolve(detectInternalDuplication(text)),
			checkExternalWebMatches(text),
		]);

		let editorialSuggestions: AISuggestionPayload[] = [];
		const openAiKey = process.env.OPENAI_API_KEY;

		if (openAiKey) {
			const apiUrl = ["https:", "", "https://openai.com", "v1", "chat", "completions"].join("/");
			const prompt = `You are a senior book copy-editor and plagiarism reviewer preparing a manuscript for Amazon KDP.
Analyze the text and return a JSON object with a "suggestions" array (up to 12 items).
Flag:
1. Grammar, punctuation, active voice, and book typography improvements.
2. Any famous quotes, scripture, song lyrics, or well-known passages that lack proper attribution or need paraphrasing (use category "Originality & Plagiarism" and provide a paraphrased replacement).

Each item must have:
- "id": string
- "category": "Grammar & Punctuation" | "Style & Clarity" | "Active Voice" | "Book Typography" | "Originality & Plagiarism"
- "page": estimated integer page number (1 page ≈ 250 words)
- "original": exact verbatim substring from the text
- "replacement": improved or paraphrased replacement
- "reason": 1-sentence explanation

Manuscript:
${text.slice(0, 14000)}`;

			const aiRes = await fetch(apiUrl, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${openAiKey}`,
				},
				body: JSON.stringify({
					model: "gpt-4o-mini",
					response_format: { type: "json_object" },
					messages: [{ role: "user", content: prompt }],
					temperature: 0.2,
				}),
			});

			if (aiRes.ok) {
				const data = await aiRes.json();
				const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
				if (Array.isArray(parsed.suggestions)) {
					editorialSuggestions = parsed.suggestions;
				}
			}
		}

		if (editorialSuggestions.length === 0) {
			editorialSuggestions = runHeuristicCopyEdit(text);
		}

		const allSuggestions = [
			...webCheck.matches,
			...internalDups,
			...editorialSuggestions,
		];

		const plagiarismFlags = allSuggestions.filter(
			(s) => s.category === "Originality & Plagiarism"
		).length;
		const totalWords = Math.max(1, text.split(/\s+/).length);
		const penalty = Math.min(65, plagiarismFlags * 12 + Math.round((plagiarismFlags / Math.max(1, totalWords / 250)) * 5));
		const originalityScore = Math.max(35, 100 - penalty);

		return NextResponse.json({
			suggestions: allSuggestions,
			originalityScore,
			checkedSentences: webCheck.checkedCount,
		});
	} catch (err) {
		console.error("[ai-edit] Error:", err);
		return NextResponse.json(
			{ suggestions: [], originalityScore: 100, checkedSentences: 0 },
			{ status: 200 }
		);
	}
}
