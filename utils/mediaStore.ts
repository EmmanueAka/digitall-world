const DB_NAME = "digitall_book_studio_db";
const ASSET_STORE = "media_assets";
const PROJECT_STORE = "projects";
const DB_VERSION = 2;

export interface MediaAssetRecord {
	id: string;
	blob: Blob;
	mimeType: string;
	width: number;
	height: number;
	createdAt: number;
}

const objectUrlCache = new Map<string, string>();

function openStudioDB(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(PROJECT_STORE)) {
				db.createObjectStore(PROJECT_STORE);
			}
			if (!db.objectStoreNames.contains(ASSET_STORE)) {
				db.createObjectStore(ASSET_STORE, { keyPath: "id" });
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

/**
 * Downscales oversized images (max 900px) and compresses to lightweight WebP (~70-85% smaller).
 */
export async function compressImageToBlob(
	source: Blob | HTMLCanvasElement,
	maxDim = 900,
	quality = 0.82
): Promise<{ blob: Blob; width: number; height: number }> {
	const canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d")!;

	if (source instanceof HTMLCanvasElement) {
		const scale = Math.min(1, maxDim / Math.max(source.width || 1, source.height || 1));
		canvas.width = Math.max(1, Math.round(source.width * scale));
		canvas.height = Math.max(1, Math.round(source.height * scale));
		ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
	} else {
		try {
			const bitmap = await createImageBitmap(source);
			const scale = Math.min(1, maxDim / Math.max(bitmap.width || 1, bitmap.height || 1));
			canvas.width = Math.max(1, Math.round(bitmap.width * scale));
			canvas.height = Math.max(1, Math.round(bitmap.height * scale));
			ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
			bitmap.close();
		} catch {
			// Fallback via <img> element if createImageBitmap rejects the format
			const fallbackUrl = URL.createObjectURL(source);
			try {
				const img = await new Promise<HTMLImageElement>((resolve, reject) => {
					const el = new Image();
					el.onload = () => resolve(el);
					el.onerror = reject;
					el.src = fallbackUrl;
				});
				const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
				canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
				canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
				ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
			} catch {
				// Return original blob untouched if browser cannot decode
				return { blob: source, width: 400, height: 300 };
			} finally {
				URL.revokeObjectURL(fallbackUrl);
			}
		}
	}

	const blob = await new Promise<Blob>((resolve) => {
		canvas.toBlob((b) => resolve(b && b.size > 0 ? b : source instanceof Blob ? source : new Blob()), "image/webp", quality);
	});

	return { blob, width: canvas.width, height: canvas.height };
}


/**
 * Saves a compressed image Blob to IndexedDB and returns a fast blob: URL + mediaId.
 */
export async function storeMediaAsset(
	source: Blob | HTMLCanvasElement,
	folder?: string
): Promise<{ mediaId: string; objectUrl: string }> {
	const { blob, width, height } = await compressImageToBlob(source);
	const mediaId = `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

	try {
		const db = await openStudioDB();
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(ASSET_STORE, "readwrite");
			tx.objectStore(ASSET_STORE).put({
				id: mediaId,
				blob,
				mimeType: blob.type || "image/webp",
				width,
				height,
				createdAt: Date.now(),
			} satisfies MediaAssetRecord);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	} catch {
		// Ignore IndexedDB quota errors
	}

	const localBlobUrl = URL.createObjectURL(blob);
	objectUrlCache.set(mediaId, localBlobUrl);

	// Upload to R2 in the background so opening/uploading never blocks the UI
	void uploadBlobToCloudflareR2(blob, `${mediaId}.webp`, folder || "manuscript-media").then(
		(r2Url) => {
			if (r2Url) {
				objectUrlCache.set(mediaId, r2Url);
			}
		}
	);

	return { mediaId, objectUrl: localBlobUrl };
}


/**
 * Rehydrates all `data-media-id` <img> tags inside saved chapter HTML on page reload.
 */
export async function resolveMediaUrlsInHtml(html: string): Promise<string> {
	if (!html.includes("data-media-id")) return html;

	const db = await openStudioDB();
	const parser = new DOMParser();
	const doc = parser.parseFromString(html, "text/html");
	const imgs = Array.from(doc.querySelectorAll("img[data-media-id]"));

	for (const img of imgs) {
		const currentSrc = img.getAttribute("src") || "";
		// Skip images already stored on Cloudflare R2 or remote HTTPS URLs
		if (currentSrc.startsWith("https://")) continue;

		const mediaId = img.getAttribute("data-media-id");
		if (!mediaId) continue;

		let url = objectUrlCache.get(mediaId);
		if (!url) {
			const record = await new Promise<MediaAssetRecord | undefined>((resolve) => {
				const tx = db.transaction(ASSET_STORE, "readonly");
				const req = tx.objectStore(ASSET_STORE).get(mediaId);
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => resolve(undefined);
			});
			if (record?.blob) {
				// Automatically migrate legacy local IndexedDB image up to Cloudflare R2
				const migratedR2Url = await uploadBlobToCloudflareR2(record.blob, `${mediaId}.webp`);
				url = migratedR2Url || URL.createObjectURL(record.blob);
				objectUrlCache.set(mediaId, url);
			}
		}

		if (url) img.setAttribute("src", url);
	}

	return doc.body.innerHTML;
}


export async function uploadBlobToCloudflareR2(
	blob: Blob,
	fileName = "asset.webp",
	folder = "manuscript-media"
): Promise<string | null> {
	const contentType = blob.type || "application/octet-stream";

	try {
		const presignRes = await fetch("/api/storage/presign", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ fileName, contentType, folder }),
		});

		if (presignRes.ok) {
			const { uploadUrl, publicUrl } = (await presignRes.json()) as {
				uploadUrl?: string;
				publicUrl?: string;
			};

			if (publicUrl && uploadUrl) {
				const uploadRes = await fetch(uploadUrl, {
					method: "PUT",
					headers: { "Content-Type": contentType },
					body: blob,
				});

				if (uploadRes.ok) {
					return publicUrl;
				}
			}
		}
	} catch (err) {
		console.warn("[R2 Upload] Direct PUT failed, falling back to server upload:", err);
	}

	// Fallback: upload via Next.js API route
	try {
		const formData = new FormData();
		formData.append("file", blob, fileName);
		formData.append("fileName", fileName);
		formData.append("folder", folder);

		const serverRes = await fetch("/api/storage/upload", {
			method: "POST",
			body: formData,
		});

		if (!serverRes.ok) {
			console.error("[R2 Upload] Server upload failed:", serverRes.status);
			return null;
		}

		const { publicUrl } = (await serverRes.json()) as { publicUrl?: string };
		return publicUrl ?? null;
	} catch (err) {
		console.error("[R2 Upload] Fallback upload error:", err);
		return null;
	}
}
