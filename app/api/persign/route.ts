// app/api/storage/presign/route.ts
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient } from "@/utils/supabase/server";

const r2Client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
});

export async function POST(req: Request) {
    try {
        const { fileName, contentType, folder = "manuscript-media" } = await req.json();

        if (!fileName || !contentType) {
            return NextResponse.json({ error: "Missing fileName or contentType" }, { status: 400 });
        }

        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        const ownerPrefix = user ? `users/${user.id}` : "guests";
        const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
        const objectKey = `${ownerPrefix}/${folder}/${Date.now()}-${safeName}`;

        const command = new PutObjectCommand({
            Bucket: process.env.R2_BUCKET_NAME!,
            Key: objectKey,
            ContentType: contentType,
        });

        const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 300 });
        const publicUrl = `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/${objectKey}`;

        return NextResponse.json({ uploadUrl, publicUrl, objectKey });
    } catch (error) {
        console.error("[R2 Presign Error]:", error);
        return NextResponse.json({ error: "Failed to generate R2 upload URL" }, { status: 500 });
    }
}
