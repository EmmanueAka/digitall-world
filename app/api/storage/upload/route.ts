import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Client } from "@/lib/r2Storage";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as Blob | null;
        const fileName = (formData.get("fileName") as string) || "asset.bin";
        const folder = (formData.get("folder") as string) || "manuscript-media";

        if (!file) {
            return NextResponse.json({ error: "Missing file" }, { status: 400 });
        }

        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        const cleanName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
        const ownerPrefix = user ? `users/${user.id}` : "guests";
        const filePath = `${ownerPrefix}/${folder}/${Date.now()}-${cleanName}`;

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        await r2Client.send(
            new PutObjectCommand({
                Bucket: process.env.R2_BUCKET_NAME!,
                Key: filePath,
                Body: buffer,
                ContentType: file.type || "application/octet-stream",
            })
        );

        const publicUrl = `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/${filePath}`;
        return NextResponse.json({ filePath, publicUrl });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Upload failed";
        console.error("R2 Server Upload Error:", error);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
