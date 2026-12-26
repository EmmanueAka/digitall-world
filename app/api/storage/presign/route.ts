// app/api/storage/presign/route.ts
import { NextResponse } from "next/server";
import { getR2UploadUrl } from "@/lib/r2Storage";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
    try {
        const { folder = "manuscript-media", fileName, contentType } = await req.json();

        if (!fileName || !folder) {
            return NextResponse.json(
                { error: "Missing fileName or folder" },
                { status: 400 }
            );
        }

        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        const cleanName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
        const ownerPrefix = user ? `users/${user.id}` : "guests";
        const filePath = `${ownerPrefix}/${folder}/${Date.now()}-${cleanName}`;

        const uploadUrl = await getR2UploadUrl(
            filePath,
            contentType || "application/octet-stream"
        );
        const publicUrl = `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/${filePath}`;

        return NextResponse.json({ uploadUrl, filePath, publicUrl });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Presign failed";
        console.error("R2 Presign Error:", error);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
