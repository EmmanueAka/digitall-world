// lib/r2Storage.ts
import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const r2Client = new S3Client({
    region: "auto",
    endpoint:
        process.env.R2_ENDPOINT ||
        `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
});

const BUCKET = process.env.R2_BUCKET_NAME!;

export async function getR2UploadUrl(filePath: string, contentType: string) {
    const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: filePath,
        ContentType: contentType,
    });
    return await getSignedUrl(r2Client, command, { expiresIn: 300 });
}

export async function getR2DownloadUrl(filePath: string, expiresInSeconds = 3600) {
    const command = new GetObjectCommand({
        Bucket: BUCKET,
        Key: filePath,
    });
    return await getSignedUrl(r2Client, command, { expiresIn: expiresInSeconds });
}

export async function deleteR2File(filePath: string) {
    const command = new DeleteObjectCommand({
        Bucket: BUCKET,
        Key: filePath,
    });
    await r2Client.send(command);
}
