const DB_NAME = "digitall_book_studio_db";
const STORE_NAME = "projects";
const DB_VERSION = 1;

function openProjectDB(): Promise<IDBDatabase>{
	return new Promise((resolve, reject) => {
		if (typeof  window === "undefined" || !window.indexedDB){
			reject(new Error("IndexedDB unavailable"));
			return;
		}

		const request = indexedDB.open(DB_NAME, DB_VERSION);

		request.onupgradeneeded = () => {
			const db = request.result;
			if(!db.objectStoreNames.contains(STORE_NAME)){
				db.createObjectStore(STORE_NAME)
			}
		};

		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.result);
	});
}


export async function loadProjectFromDB<T>(key: string): Promise<T | null>{
	try{
		const db = await openProjectDB();
		return await new Promise<T | null>((resolve, reject) => {
			const txt = db.transaction(STORE_NAME, "readonly");
			const store = tx.objectStoreNames(STORE_NAME);
			const req = store.get(key);

			req.onsuccess = () => resolve((req.result as T) ?? null);
			req.onerror = () => reject(req.error)
		});

	}catch{
		try {
			const raw = localStorage.getItem(key);
			return raw ? (JSON.parse(raw) as T) : null;
		}catch{
			return null
		}
	}
}

export async function saveProjectToDB<T>(key: string, payload: T): Promise<void>{
	try {
		const db = await openProjectDB();
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, "readwrite");
			const store = tx.objectStore(STORE_NAME);
			const req = store.put(key, payload);

			req.onsuccess = () => resolve();
			req.onerror = () => reject(req.error)
		})

		try {
			localStorage.removeItem(key);
		}catch{}
	}catch {
		try {
			localStorage.setItem(key, JSON.stringify(payload));
		}catch {}
	}
}