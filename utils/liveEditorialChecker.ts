// utils/liveEditorialChecker.ts
import type { AISuggestion } from "@/components/studio/types";
import Typo from "typo-js";

const COMMON_MISSPELLINGS: Record<string, string> = {
    recorgnise: "recognise",
    recorgnize: "recognize",
    recognse: "recognise",
    teh: "the",
    hte: "the",
    adn: "and",
    nad: "and",
    taht: "that",
    wiht: "with",
    wich: "which",
    whihc: "which",
    becuase: "because",
    beacuse: "because",
    recieve: "receive",
    beleive: "believe",
    acheive: "achieve",
    percieve: "perceive",
    definately: "definitely",
    definitly: "definitely",
    seperate: "separate",
    occured: "occurred",
    occurence: "occurrence",
    untill: "until",
    thier: "their",
    wierd: "weird",
    freind: "friend",
    grammer: "grammar",
    tommorow: "tomorrow",
    tomorow: "tomorrow",
    accomodate: "accommodate",
    embarass: "embarrass",
    enviroment: "environment",
    goverment: "government",
    independant: "independent",
    neccessary: "necessary",
    occassion: "occasion",
    posession: "possession",
    priviledge: "privilege",
    publically: "publicly",
    realy: "really",
    refered: "referred",
    religous: "religious",
    rythm: "rhythm",
    succesful: "successful",
    suprise: "surprise",
    truely: "truly",
    writting: "writing",
    alot: "a lot",
    everytime: "every time",
    incase: "in case",
    infact: "in fact",
};

let dictionaryInstance: Typo | null;
let isDictionaryLoading = false

export async function getEnglishDictionary(): Promise<Typo | null> {
    if (dictionaryInstance) return dictionaryInstance;
    if (isDictionaryLoading || typeof window === "undefined") return null;

    isDictionaryLoading = true;
    try {
        const [affRes, dicRes] = await Promise.all([
            fetch("/dictionaries/en_US/en_US.aff"),
            fetch("/dictionaries/en_US/en_US.dic"),
        ]);
        if (!affRes.ok || !dicRes.ok) {
            throw new Error(
                `Dictionary request failed (aff: ${affRes.status}, dic: ${dicRes.status})`
            );
        }
        const [affData, dicData] = await Promise.all([affRes.text(), dicRes.text()]);
        dictionaryInstance = new Typo("en_US", affData, dicData);
    } catch (error) {
        console.error("[live-editorial-check] Failed to load the English dictionary:", error);
    } finally {
        isDictionaryLoading = false;
    }
    return dictionaryInstance;
}



function matchCase(source: string, target: string): string {
    if (source === source.toUpperCase()) return target.toUpperCase();
    if (source[0] === source[0].toUpperCase()) {
        return target.charAt(0).toUpperCase() + target.slice(1);
    }
    return target;
}

export async function runInstantLiveChecks(text: string): Promise<AISuggestion[]> {
    if (!text.trim()) return [];
    const results: AISuggestion[] = [];
    const flaggedOffsets = new Set<string>();
    const addMatches = (
        regex: RegExp,
        category: AISuggestion["category"],
        buildReplacement: (m: RegExpExecArray) => string,
        reason: string
    ) => {
        let m: RegExpExecArray | null;
        while ((m = regex.exec(text)) !== null) {
            if (results.length >= 40) break;
            const original = m[0];
            const replacement = buildReplacement(m);
            if (original && replacement && original !== replacement) {
                flaggedOffsets.add(`${m.index}-${original}`)
                results.push({
                    id: `live-${category}-${m.index}-${original}`,
                    category,
                    page: 1,
                    original,
                    replacement,
                    reason,
                });
            }
        }
    };

    // 1. Dictionary Spelling & Typo Checker (catches "recorgnise", "teh", "definately", etc.)
    addMatches(
        /\b([a-zA-Z]{3,})\b/g,
        "Grammar & Punctuation",
        (m) => {
            const lower = m[1].toLowerCase();
            const fixed = COMMON_MISSPELLINGS[lower];
            return fixed ? matchCase(m[1], fixed) : m[0];
        },
        "Spelling error detected—click to apply the correct spelling."
    );

    // 2. Lowercase standalone pronoun "i" & contractions ("i", "i'm", "i've", "i'll", "i'd")
    addMatches(
        /\bi(?:'(m|ve|ll|d))?\b/g,
        "Grammar & Punctuation",
        (m) => (m[1] ? `I'${m[1]}` : "I"),
        "The personal pronoun 'I' should always be capitalized."
    );

    // 3. Repeated consecutive words ("the the")
    addMatches(
        /\b([a-zA-Z]{2,})\s+\1\b/gi,
        "Grammar & Punctuation",
        (m) => m[1],
        "Duplicate consecutive word detected."
    );

    // 4. Subject-Verb Agreement & Modal Grammar ("they was", "he don't", "should of", "a apple")
    addMatches(
        /\b(they|we|you)\s+was\b/gi,
        "Grammar & Punctuation",
        (m) => `${m[1]} were`,
        "Use 'were' with plural/second-person subjects ('they/we/you')."
    );

    addMatches(
        /\b(he|she|it)\s+don['’]t\b/gi,
        "Grammar & Punctuation",
        (m) => `${m[1]} doesn't`,
        "Use 'doesn't' with singular third-person subjects ('he/she/it')."
    );

    addMatches(
        /\b(should|could|would|must|might)\s+of\b/gi,
        "Grammar & Punctuation",
        (m) => `${m[1]} have`,
        "Use 'have' instead of 'of' after modal verbs."
    );

    addMatches(
        /\b(a)\s+([aeiouAEIOU][a-zA-Z]{2,})\b/g,
        "Grammar & Punctuation",
        (m) => `${m[1] === "A" ? "An" : "an"} ${m[2]}`,
        "Use 'an' before words starting with a vowel sound."
    );

    // 5. Punctuation & Spacing Typos (" ,", " .", double spaces)
    addMatches(
        /\s+([,.!?;:])/g,
        "Grammar & Punctuation",
        (m) => m[1],
        "Remove extra space before punctuation mark."
    );

    addMatches(
        /([a-zA-Z]{2,}) {2,}([a-zA-Z]{2,})/g,
        "Book Typography",
        (m) => `${m[1]} ${m[2]}`,
        "Replace double spaces with a single space."
    );

    // 6. Weak "very + adjective" -> vivid pacing/mood upgrade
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
        good: "remarkable",
        bad: "catastrophic",
    };
    addMatches(
        /\bvery\s+(sad|happy|angry|scared|tired|cold|hot|big|small|quiet|loud|good|bad)\b/gi,
        "Tone, Mood & Expression",
        (m) => {
            const vivid = vividMap[m[1].toLowerCase()] || m[1];
            return m[0][0] === "V" ? vivid.charAt(0).toUpperCase() + vivid.slice(1) : vivid;
        },
        "Replace weak 'very + adjective' phrasing with a vivid word to deepen mood."
    );

    // 7. Wordy phrasing & Book Typography ("in order to", "--", straight quotes)
    addMatches(
        /\bin order to\b/gi,
        "Style & Clarity",
        (m) => (m[0][0] === "I" ? "To" : "to"),
        "Tighten wordy phrasing ('in order to' → 'to')."
    );

    addMatches(
        /(\w)\s?--\s?(\w)/g,
        "Book Typography",
        (m) => `${m[1]}—${m[2]}`,
        "Convert double hyphens to a print-ready em-dash (—)."
    );

    const dict = await getEnglishDictionary();
    if (dict) {
        const wordRegex = /\b([a-zA-Z]{2,})\b/g;
        let m: RegExpExecArray | null;
        let wordsChecked = 0;
        let spellErrorsFound = 0;

        while ((m = wordRegex.exec(text)) !== null) {
            if (results.length >= 30 || wordsChecked >= 1500 || spellErrorsFound >= 10) break;
            wordsChecked++;
            const word = m[1];
            // Skip capitalized proper nouns/acronyms to avoid slow suggest() scans
            if (word[0] === word[0].toUpperCase()) continue;

            const key = `${m.index}-${word}`;
            if (flaggedOffsets.has(key)) continue;

            if (!dict.check(word)) {
                spellErrorsFound++;
                const suggestions = dict.suggest(word, 1);
                const topFix = suggestions[0];
                if (topFix && topFix !== word) {
                    flaggedOffsets.add(key);
                    results.push({
                        id: `live-spell-${m.index}-${word}`,
                        category: "Grammar & Punctuation",
                        page: 1,
                        original: word,
                        replacement: topFix,
                        reason: `Possible spelling error — did you mean "${topFix}"?`,
                    });
                }
            }
        }
    }

    return results;
}
