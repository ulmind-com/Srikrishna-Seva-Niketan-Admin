import type { QueryClient } from "@tanstack/react-query";

const DB_NAME = "ssn-admin-cache";
const DB_VERSION = 1;
const STORE_NAME = "queries";
const MAX_AGE_MS = 15 * 60_000; // 15 minutes
const MAX_ENTRIES = 160;

interface CachedEntry {
  key: string;
  queryKey: readonly unknown[];
  data: unknown;
  dataUpdatedAt: number;
  storedAt: number;
}

const SKIP_PREFIXES = new Set(["auth", "staff-portal", "live-alerts"]);

function shouldPersistKey(queryKey: readonly unknown[]): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) return false;
  const head = String(queryKey[0] ?? "");
  return !SKIP_PREFIXES.has(head);
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("storedAt", "storedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

let _dbPromise: Promise<IDBDatabase | null> | null = null;
function getDb(): Promise<IDBDatabase | null> {
  if (!_dbPromise) _dbPromise = openCacheDb();
  return _dbPromise;
}

function serializeKey(queryKey: readonly unknown[]): string {
  try {
    return JSON.stringify(queryKey);
  } catch {
    return String(queryKey.join(":"));
  }
}

async function trimOverflow(db: IDBDatabase): Promise<void> {
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const countReq = store.count();
    countReq.onsuccess = () => {
      const excess = countReq.result - MAX_ENTRIES;
      if (excess <= 0) return;
      const idx = store.index("storedAt");
      let deleted = 0;
      idx.openCursor().onsuccess = (ev) => {
        const cursor = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor && deleted < excess) {
          cursor.delete();
          deleted += 1;
          cursor.continue();
        }
      };
    };
  } catch {
    // non-fatal
  }
}

/** Hydrate React Query cache immediately on app startup from IndexedDB. */
export async function hydrateQueryCache(qc: QueryClient): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const now = Date.now();
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const entries = (req.result as CachedEntry[]) ?? [];
        for (const item of entries) {
          if (now - item.storedAt > MAX_AGE_MS) {
            store.delete(item.key);
            continue;
          }
          if (!shouldPersistKey(item.queryKey)) continue;
          // Never overwrite data already fetched live in this session
          if (qc.getQueryData(item.queryKey) === undefined) {
            qc.setQueryData(item.queryKey, item.data, {
              updatedAt: item.dataUpdatedAt,
            });
          }
        }
        resolve();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Subscribe to React Query cache updates and batch-persist settled queries to IndexedDB off the critical path. */
export function attachQueryPersister(qc: QueryClient): () => void {
  const pendingWrites = new Map<string, CachedEntry>();
  const pendingDeletes = new Set<string>();
  let flushTimer: ReturnType<typeof setTimeout> | null = null;

  const flush = async () => {
    flushTimer = null;
    if (pendingWrites.size === 0 && pendingDeletes.size === 0) return;

    const db = await getDb();
    if (!db) {
      pendingWrites.clear();
      pendingDeletes.clear();
      return;
    }

    const writes = Array.from(pendingWrites.values());
    const deletes = Array.from(pendingDeletes.values());
    pendingWrites.clear();
    pendingDeletes.clear();

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      for (const entry of writes) {
        store.put(entry);
      }
      for (const k of deletes) {
        store.delete(k);
      }
      tx.oncomplete = () => {
        if (writes.length > 0) void trimOverflow(db);
      };
    } catch {
      // Ignore quota/serialization issues cleanly
    }
  };

  const scheduleFlush = () => {
    if (flushTimer !== null) return;
    flushTimer = setTimeout(() => {
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(() => void flush(), { timeout: 600 });
      } else {
        void flush();
      }
    }, 250);
  };

  const unsub = qc.getQueryCache().subscribe((event) => {
    const query = event.query;
    const qk = query.queryKey;
    if (!shouldPersistKey(qk)) return;

    if (event.type === "updated" && event.action.type === "success") {
      if (query.state.data === undefined) return;
      const key = serializeKey(qk);
      pendingDeletes.delete(key);
      pendingWrites.set(key, {
        key,
        queryKey: qk,
        data: query.state.data,
        dataUpdatedAt: query.state.dataUpdatedAt || Date.now(),
        storedAt: Date.now(),
      });
      scheduleFlush();
    } else if (event.type === "removed") {
      const key = serializeKey(qk);
      pendingWrites.delete(key);
      pendingDeletes.add(key);
      scheduleFlush();
    }
  });

  return () => {
    unsub();
    if (flushTimer !== null) clearTimeout(flushTimer);
  };
}

/** Wipe persisted IndexedDB cache (called on logout / auth reset). */
export async function clearPersistentCache(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
  } catch {
    // non-fatal
  }
}
