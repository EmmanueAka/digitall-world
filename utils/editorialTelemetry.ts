// utils/editorialTelemetry.ts
import { createClient } from "@/utils/supabase/client";

export type TelemetryEventType =
    | "ai_edit_accepted"
    | "ai_edit_rejected"
    | "manual_diff"
    | "design_choice"
    | "store_outcome";

interface TelemetryPayload {
    allowAiLearning: boolean;
    genre?: string;
    detectedMood?: string;
    eventType: TelemetryEventType;
    beforeSnippet?: string;
    afterSnippet?: string;
    designSnapshot?: Record<string, unknown>;
}

function scrubPiiFromSnippet(text?: string): string | null {
    if (!text) return null;
    return text
        .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, "[EMAIL]")
        .replace(/\b\d{4,}\b/g, "[NUM]")
        .replace(/(?<=[a-z,;:]\s+)[A-Z][a-z]{2,}\b/g, "[NAME]")
        .slice(0, 600);
}

export async function logEditorialTelemetry({
                                                allowAiLearning,
                                                genre = "General",
                                                detectedMood,
                                                eventType,
                                                beforeSnippet,
                                                afterSnippet,
                                                designSnapshot,
                                            }: TelemetryPayload): Promise<void> {
    if (!allowAiLearning) return;

    try {
        const supabase = createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase.from("editorial_telemetry").insert({
            genre,
            detected_mood: detectedMood || null,
            event_type: eventType,
            before_snippet: scrubPiiFromSnippet(beforeSnippet),
            after_snippet: scrubPiiFromSnippet(afterSnippet),
            design_snapshot: designSnapshot || null,
        });

        if (error && process.env.NODE_ENV === "development") {
            console.error("[Telemetry] Insert error:", error.message);
        } else if (process.env.NODE_ENV === "development") {
            console.log(`[Telemetry] Logged ${eventType}:`, detectedMood || "General");
        }
    } catch {
        // Non-blocking: never interrupt the writer
    }
}
