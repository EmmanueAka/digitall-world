import {createClient} from "@/utils/supabase/client";

const DB_NAME = "digitall_book_studio_db";
const STORE_NAME = "projects";
const ASSET_STORE = "media_assets";
const DB_VERSION = 2;

function openProjectDB(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		if (typeof window === "undefined" || !window.indexedDB) {
			reject(new Error("IndexedDB unavailable"));
			return;
		}

		const request = indexedDB.open(DB_NAME, DB_VERSION);

		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				db.createObjectStore(STORE_NAME);
			}
			if (!db.objectStoreNames.contains(ASSET_STORE)) {
				db.createObjectStore(ASSET_STORE, { keyPath: "id" });
			}
		};

		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

export async function loadProjectFromDB<T>(key: string): Promise<T | null> {
	try {
		const db = await openProjectDB();
		return await new Promise<T | null>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, "readonly");
			const store = tx.objectStore(STORE_NAME);
			const req = store.get(key);

			req.onsuccess = () => resolve((req.result as T) ?? null);
			req.onerror = () => reject(req.error);
		});
	} catch {
		try {
			const raw = localStorage.getItem(key);
			return raw ? (JSON.parse(raw) as T) : null;
		} catch {
			return null;
		}
	}
}

export async function saveProjectToDB<T>(key: string, payload: T): Promise<void> {
	try {
		const db = await openProjectDB();
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, "readwrite");
			const store = tx.objectStore(STORE_NAME);
			const req = store.put(payload, key);

			req.onsuccess = () => resolve();
			req.onerror = () => reject(req.error);
		});
		try {
			localStorage.removeItem(key);
		} catch {}
	} catch {
		try {
			localStorage.setItem(key, JSON.stringify(payload));
		} catch {}
	}
}

export async function loadProjectFromCloudOrLocal<T>(projectId: string): Promise<T | null> {
	const supabase = createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (user) {
		const { data, error } = await supabase
			.from("book_projects")
			.select("project_data")
			.eq("id", projectId)
			.eq("user_id", user.id)
			.maybeSingle();

		const row = data as { project_data?: T } | null;
		if (!error && row?.project_data && Object.keys(row.project_data).length > 0) {
			return row.project_data;
		}
	}
	return loadProjectFromDB<T>(`digitall_book_project_${projectId}`);
}


export async function saveProjectToCloudOrLocal<T extends Record<string, unknown>>(
	projectId: string,
	payload: T
): Promise<{ syncedToCloud: boolean }> {
	// Always keep a local backup first
	await saveProjectToDB(`digitall_book_project_${projectId}`, payload);

	const supabase = createClient();
	const { data: { user } } = await supabase.auth.getUser();

	if (!user) {
		return { syncedToCloud: false };
	}

	const { error } = await supabase.from("book_projects").upsert({
		id: projectId,
		user_id: user.id,
		book_title: (payload.bookTitle as string) || "Untitled Manuscript",
		subtitle: (payload.subtitle as string) || "",
		author_name: (payload.authorName as string) || "",
		allow_ai_learning: Boolean(payload.allowAiLearning),
		project_data: payload,
		is_published: Boolean(payload.isPublishedToStore),
		updated_at: new Date().toISOString(),
	});

	return { syncedToCloud: !error };
}
export async function deleteProjectEverywhere(
	projectId: string,
	r2urls: (string | null | undefined)[] = []
): Promise<{ success: boolean; error?: string}>{
	const supabase = createClient();
	const { data: { user }, } = await supabase.auth.getUser();

	if (user && r2urls.some(Boolean)){
		await fetch("/api/storage/delete", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ urls: r2urls }),
		}).catch( () => null);
	}

	if (user){
		const { error } = await supabase
			.from("book_projects")
			.delete()
			.eq("id", projectId)
			.eq("user_id", user.id)

		if(error){
			return { success: false, error: error.message };
		}
	}

	try {
		const db = await openProjectDB();
		const storeName = db.objectStoreNames[0];
		if (storeName){
			await new Promise<void>((resolve, reject) => {
				const tx = db.transaction(storeName, "readwrite");
				tx.objectStore(storeName).delete(`digitall_book_project_${projectId}`);
				tx.oncomplete = () => resolve();
				tx.onerror = () => reject(tx.error);
			})
		}
	}catch{

	}

	return { success: true};
}