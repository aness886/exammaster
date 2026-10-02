/**
 * Offline tolerance for a running paper.
 *
 * When a run starts, its questions (prompt + options, no keys) are written to
 * IndexedDB. If the network drops mid-paper the runner falls back to that copy,
 * so the student keeps answering instead of losing the attempt. Answers are
 * still saved server-side whenever the connection allows.
 */

const DB_NAME = "quizpharm-offline";
const STORE = "papers";
const VERSION = 1;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, VERSION);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export type CachedPaper = {
  id: string;
  title: string;
  savedAt: number;
  questions: { _id: string; prompt: string; options: string[]; multi: boolean }[];
};

/** Store the paper for a run. Never stores an answer key. */
export async function cachePaper(paper: CachedPaper): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      // Keep only the handful of most recent runs.
      const store = tx.objectStore(STORE);
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const keys = keysReq.result as string[];
        for (const k of keys.slice(0, Math.max(0, keys.length - 4))) store.delete(k);
      };
      store.put(paper);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
  db.close();
}

export async function readCachedPaper(id: string): Promise<CachedPaper | null> {
  const db = await openDb();
  if (!db) return null;
  const out = await new Promise<CachedPaper | null>((resolve) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve((req.result as CachedPaper) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  db.close();
  return out;
}

export async function dropCachedPaper(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
  } catch {
    // Best effort only.
  }
  db.close();
}