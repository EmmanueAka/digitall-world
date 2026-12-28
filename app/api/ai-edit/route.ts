import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export interface AISuggestionPayload {
	id: string;
	category:
		| "Grammar & Punctuation"
		| "Tone, Mood & Expression"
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

export interface ChapterEditorialInsights {
	dominantMood: string;
	authorIntent: string;
	recommendedApproach: string;
	moodToneTags: string[];
	pacingScore: number;
	hookScore: number;
	engagementTip: string;
}

function sanitizeReplacementText(text: string): string {
	return text
		.replace(/<[^>]*>/g, "")
		.replace(/^\[+|\]+$/g, "")
		.trim();
}

async function fetchLearnedEditorialPatterns(): Promise<string> {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
	if (!url || !serviceKey) return "";

	try {
		const supabase = createSupabaseAdmin(url, serviceKey);
		const { data } = await supabase
			.from("editorial_telemetry")
			.select("detected_mood, before_snippet, after_snippet")
			.eq("event_type", "ai_edit_accepted")
			.not("before_snippet", "is", null)
			.not("after_snippet", "is", null)
			.order("created_at", { ascending: false })
			.limit(6);

		if (!data || data.length === 0) return "";

		const examples = data
			.map(
				(row, i) =>
					`${i + 1}. [${row.detected_mood || "Literary"}] "${row.before_snippet}" -> "${row.after_snippet}"`
			)
			.join("\n");

		return `\nLEARNED HOUSE EDITORIAL PREFERENCES (Author-approved past rewrites):\n${examples}\n`;
	} catch {
		return "";
	}
}

function analyzeChapterMoodAndPacing(text: string): ChapterEditorialInsights {
	const sentences = text
		.split(/(?<=[.!?])\s+/)
		.map((s) => s.trim())
		.filter(Boolean);
	const words = text.split(/\s+/).filter(Boolean);
	const wordCount = Math.max(1, words.length);

	const moodLexicons: Record<string, RegExp> = {
		"Suspenseful & Tense":
			/\b(shadow|whisper|sudden|danger|blood|silent|dark|fear|heart|pulse|secret|trap|watch)\b/gi,
		"Melancholic & Reflective":
			/\b(memory|tears|alone|silence|faded|sorrow|grief|distance|autumn|quiet|past|loss)\b/gi,
		"Inspiring & Uplifting":
			/\b(hope|rise|courage|vision|future|light|triumph|purpose|build|strength|grace|horizon)\b/gi,
		"Fast-Paced & Action":
			/\b(ran|burst|strike|leapt|shattered|sprint|crash|blade|fire|urgent|instantly|rushed)\b/gi,
		"Analytical & Authoritative":
			/\b(architecture|system|framework|principle|strategy|evidence|design|structure|pattern)\b/gi,
	};

	let dominantMood = "Balanced & Engaging";
	let topHits = 0;
	const detectedTags: string[] = [];

	for (const [mood, regex] of Object.entries(moodLexicons)) {
		const hits = (text.match(regex) || []).length;
		if (hits >= 2) detectedTags.push(mood.split(" ")[0]);
		if (hits > topHits) {
			topHits = hits;
			dominantMood = mood;
		}
	}

	const lengths = sentences.map((s) => s.split(/\s+/).length);
	const avgLen = lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length);
	const variance =
		lengths.reduce((acc, len) => acc + Math.pow(len - avgLen, 2), 0) /
		Math.max(1, lengths.length);
	const dialogueMatches = (text.match(/[“"][^”"]+[”"]/g) || []).length;
	const pacingBase = Math.min(35, Math.round(Math.sqrt(variance) * 3.5));
	const dialogueBonus = Math.min(15, dialogueMatches * 2);
	const pacingScore = Math.max(48, Math.min(97, 50 + pacingBase + dialogueBonus));

	const opening = words.slice(0, 120).join(" ");
	const hasOpeningDialogue = /[“"]/.test(opening);
	const hasSensoryOrAction =
		/\b(never|suddenly|before|why|how|blood|light|sound|voice|first|last)\b/i.test(opening);
	const hookScore = Math.max(
		52,
		Math.min(
			96,
			62 +
			(hasOpeningDialogue ? 14 : 0) +
			(hasSensoryOrAction ? 14 : 0) +
			(wordCount > 150 ? 4 : 0)
		)
	);

	let engagementTip =
		"Strong narrative momentum. Vary short punchy sentences at emotional peaks to heighten reader pull.";
	if (avgLen > 24) {
		engagementTip =
			"Sentences average over 24 words—break up dense paragraphs with crisp dialogue or short, high-impact beats.";
	} else if (dialogueMatches === 0 && wordCount > 250) {
		engagementTip =
			"No dialogue detected in this section—introducing a spoken exchange or vivid sensory scene will boost reader immersion.";
	} else if (hookScore < 72) {
		engagementTip =
			"Open the chapter closer to an immediate conflict, sensory detail, or provocative question to hook readers in the first 3 lines.";
	}

	let authorIntent = "Developing narrative flow and character perspective";
	let recommendedApproach = "Anchor abstract thoughts in concrete sensory details and vary sentence length to guide reader emotion";

	if (dominantMood === "Supenseful & Tense"){
		authorIntent = "Building tension and keeping the reader guessing";
		recommendedApproach = "Use shorter, clipped sentences as danger approaches and withhold full answers until the end of the scene.";
	}else if (dominantMood === "melancholic & Reflective"){
		authorIntent = "Evoking empathy and emotional resonance";
		recommendedApproach = "Show grief or nostalgia through small physical objects and quiet gestures rather than stating the emotion directly.";
	}else if (dominantMood === "Analytical & Authoritative"){
		authorIntent = "Teaching a framework and establishing credibility";
		recommendedApproach = "Lead with a bold claim, back it with a concrete real-world example, and close the section with an actionable takaway."
	}

	return {
		dominantMood,
		authorIntent,
		recommendedApproach,
		moodToneTags: detectedTags.length > 0 ? detectedTags.slice(0, 3) : ["Narrative"],
		pacingScore,
		hookScore,
		engagementTip,
	};
}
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
			const varied = sentence.replace(/^(The|In|As|When|It)\s+/i, "Moreover, $1 ");
			findings.push({
				id: `dup-${idx}`,
				category: "Originality & Plagiarism",
				page,
				original: sentence,
				replacement:
					varied !== sentence
						? varied
						: `Furthermore, ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`,
				reason:
					"Repeated passage detected earlier in your manuscript—varied to prevent self-plagiarism.",
			});
		} else {
			seenNormalized.set(norm, idx);
		}
	});

	return findings.slice(0, 6);
}

async function checkExternalWebMatches(text: string): Promise<{
	matches: AISuggestionPayload[];
	checkedCount: number;
}> {
	const sentences = text
		.split(/(?<=[.!?])\s+/)
		.map((s) => s.trim())
		.filter((s) => {
			const words = s.split(/\s+/);
			return words.length >= 10 && words.length <= 24 && !/^["“].*["”]$/.test(s);
		});

	const step = Math.max(1, Math.floor(sentences.length / 4));
	const samples = sentences.filter((_, i) => i % step === 0).slice(0, 4);
	const matches: AISuggestionPayload[] = [];

	for (let i = 0; i < samples.length; i++) {
		const candidate = samples[i];
		try {
			const query = encodeURIComponent(`"${candidate}"`);
			const searchUrl = `https://duckduckgo.com/html/?q=${query}`;
			const res = await fetch(searchUrl, {
				headers: { "User-Agent": "Mozilla/5.0" },
			});

			if (!res.ok) continue;
			const html = await res.text();

			const hasExactMatch =
				!html.includes("No results found") &&
				html.toLowerCase().includes(candidate.slice(0, 45).toLowerCase());

			if (hasExactMatch) {
				const urlMatch = html.match(/class="result__url"[^>]*href="([^"]+)"/i);
				const page = Math.max(1, Math.ceil((i * step + 1) / 12));

				matches.push({
					id: `plag-web-${i}-${Date.now()}`,
					category: "Originality & Plagiarism",
					page,
					original: candidate,
					replacement: `“${candidate}”`,
					reason:
						"Exact phrase match found on external web sources—wrapped in quotation marks for proper attribution.",
					sourceUrl: urlMatch?.[1]
						? urlMatch[1].startsWith("http")
							? urlMatch[1]
							: `https://${urlMatch[1]}`
						: undefined,
				});
			}
		} catch {
			// Skip if request times out
		}
	}

	return { matches, checkedCount: samples.length };
}
function runDeepEditorialRules(text: string): AISuggestionPayload[] {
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
			if (results.length >= 25) break;
			const original = match[0];
			const replacement = sanitizeReplacementText(buildReplacement(match));
			if (original && replacement && original !== replacement) {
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

	const vividMap: Record<string, string> = {
		sad: "sorrowful",
		happy: "elated",
		angry: "furious",
		scared: "terrified",
		tired: "exhausted",
		cold: "freezing",
		hot: "scorching",
		big: "immense",
		small: "minute",
		quiet: "hushed",
		loud: "deafening",
		important: "pivotal",
		good: "remarkable",
		bad: "catastrophic",
	};

	pushMatch(
		/\bvery\s+(sad|happy|angry|scared|tired|cold|hot|big|small|quiet|loud|important|good|bad)\b/gi,
		"Tone, Mood & Expression",
		(m) => {
			const word = m[1].toLowerCase();
			const vivid = vividMap[word] || word;
			return m[0][0] === "V" ? vivid.charAt(0).toUpperCase() + vivid.slice(1) : vivid;
		},
		"Replace weak 'very + adjective' phrasing with a stronger, more evocative word to deepen mood and expression."
	);

	const dialogueMap: Record<string, string> = {
		softly: "whispered",
		quietly: "murmured",
		loudly: "exclaimed",
		angrily: "snapped",
		sadly: "sighed",
		happily: "beamed",
	};

	pushMatch(
		/\bsaid\s+(softly|quietly|loudly|angrily|sadly|happily)\b/gi,
		"Tone, Mood & Expression",
		(m) => dialogueMap[m[1].toLowerCase()] || m[0],
		"Strengthen emotional expression by replacing flat adverbial dialogue tags with an expressive verb."
	);

	pushMatch(
		/\b(started|began)\s+to\s+([a-z]{3,})\b/gi,
		"Active Voice",
		(m) => `${m[2]}ed`,
		"Remove distancing filter verbs ('started/began to') so the action lands with stronger immediacy."
	);

	pushMatch(
		/\bin order to\b/gi,
		"Style & Clarity",
		(m) => (m[0][0] === "I" ? "To" : "to"),
		"Tighten wordy phrasing ('in order to' -> 'to') for crisp literary flow."
	);

	pushMatch(
		/\b([a-zA-Z]{2,})\s+\1\b/gi,
		"Grammar & Punctuation",
		(m) => m[1],
		"Remove duplicate consecutive word."
	);

	pushMatch(
		/"([^"\n]{3,90})"/g,
		"Book Typography",
		(m) => `“${m[1]}”`,
		"Convert straight typewriter quotes into typeset curly book quotation marks."
	);

	pushMatch(
		/(\w)\s?--\s?(\w)/g,
		"Book Typography",
		(m) => `${m[1]}—${m[2]}`,
		"Replace double hyphens with a print-ready em-dash (—)."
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
				insights: null,
			});
		}

		const baselineInsights = analyzeChapterMoodAndPacing(text);

		const [internalDups, webCheck, learnedPatterns] = await Promise.all([
			Promise.resolve(detectInternalDuplication(text)),
			checkExternalWebMatches(text),
			fetchLearnedEditorialPatterns(),
		]);

		let aiSuggestions: AISuggestionPayload[] = [];
		let finalInsights: ChapterEditorialInsights = baselineInsights;

		const geminiKey = process.env.GEMINI_API_KEY;
		const openAiKey = process.env.OPENAI_API_KEY;

		const editorialPrompt = `You are a master literary editor and Amazon KDP publishing specialist.
Perform a deep editorial review of the manuscript excerpt below covering:
1. "Tone, Mood & Expression": Elevate flat descriptions, emotional pacing, sensory imagery, and expressive voice to make the book captivating.
2. "Active Voice": Replace passive or weak filter verbs with vivid, direct action.
3. "Style & Clarity": Tighten wordiness and improve sentence rhythm.
4. "Grammar & Punctuation": Fix grammar, punctuation, and dialogue formatting.
5. "Book Typography": Convert straight quotes to curly quotes and "--" to em-dashes.
6. "Originality & Plagiarism": Flag unattributed quotes, lyrics, or cliché passages and provide a fresh paraphrase.
${learnedPatterns}
CRITICAL RULES:
- Return ONLY a valid JSON object with:
    1. "insights": {
       "dominantMood": string (2-4 words capturing emotional tone),
       "authorIntent": string (1 concise phrase describing what the author is trying to accomplish in this passage),
       "recommendedApproach": string (1-2 sentences of master book-editor craft advice on how to execute that intent more powerfully),
       "moodToneTags": string[],
       "pacingScore": number (0-100),
       "hookScore": number (0-100),
       "engagementTip": string
     }
  2.  "suggestions": array (up to 15 items fixing ALL spelling typos, grammar errors, weak phrasing, and flat tone)
- "original" MUST be an exact verbatim substring from the manuscript.
- "replacement" MUST be clean, ready-to-insert prose with NO brackets [...], NO angle brackets <...>, and NO meta-instructions.
- Each suggestion item must have: "id", "category", "page" (1 page ≈ 250 words), "original", "replacement", "reason".

Manuscript:
${text.slice(0, 15000)}`;

		if (geminiKey) {
			const geminiUrl = `https://googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?k=${geminiKey}`;
			const res = await fetch(geminiUrl, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					contents: [{ parts: [{ text: editorialPrompt }] }],
					generationConfig: {
						responseMimeType: "application/json",
						temperature: 0.3,
					},
				}),
			});

			if (res.ok) {
				const data = await res.json();
				const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
				const parsed = JSON.parse(rawText);
				if (Array.isArray(parsed.suggestions)) {
					aiSuggestions = parsed.suggestions.map((s: AISuggestionPayload) => ({
						...s,
						replacement: sanitizeReplacementText(s.replacement || ""),
					}));
				}
				if (parsed.insights && typeof parsed.insights.dominantMood === "string") {
					finalInsights = {
						...baselineInsights,
						...parsed.insights,
					};
				}
			}
		} else if (openAiKey) {
			const res = await fetch("https://openai.com/v1/chat/completions", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${openAiKey}`,
				},
				body: JSON.stringify({
					model: "gpt-4o-mini",
					response_format: { type: "json_object" },
					messages: [{ role: "user", content: editorialPrompt }],
					temperature: 0.3,
				}),
			});

			if (res.ok) {
				const data = await res.json();
				const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
				if (Array.isArray(parsed.suggestions)) {
					aiSuggestions = parsed.suggestions.map((s: AISuggestionPayload) => ({
						...s,
						replacement: sanitizeReplacementText(s.replacement || ""),
					}));
				}
				if (parsed.insights && typeof parsed.insights.dominantMood === "string") {
					finalInsights = {
						...baselineInsights,
						...parsed.insights,
					};
				}
			}
		}

		const heuristicSuggestions = runDeepEditorialRules(text);
		const combinedEditorial =
			aiSuggestions.length > 0 ? aiSuggestions : heuristicSuggestions;

		const allSuggestions = [
			...webCheck.matches,
			...internalDups,
			...combinedEditorial,
		];

		const plagiarismFlags = allSuggestions.filter(
			(s) => s.category === "Originality & Plagiarism"
		).length;
		const totalWords = Math.max(1, text.split(/\s+/).length);
		const penalty = Math.min(
			65,
			plagiarismFlags * 12 +
			Math.round((plagiarismFlags / Math.max(1, totalWords / 250)) * 5)
		);
		const originalityScore = Math.max(35, 100 - penalty);

		return NextResponse.json({
			suggestions: allSuggestions,
			originalityScore,
			checkedSentences: webCheck.checkedCount,
			insights: finalInsights,
		});
	} catch (err) {
		console.error("[ai-edit] Error:", err);
		return NextResponse.json(
			{ suggestions: [], originalityScore: 100, checkedSentences: 0, insights: null },
			{ status: 200 }
		);
	}
}
