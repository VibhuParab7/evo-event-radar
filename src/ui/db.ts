// A very small notebook inside the browser (IndexedDB), so the app opens with no signal.
let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open("evo", 1); r.onupgradeneeded = () => { r.result.createObjectStore("kv"); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); };
}));
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await open(); return new Promise((ok, no) => { const t = d.transaction("kv", mode), r = fn(t.objectStore("kv")); t.oncomplete = () => ok(r.result as T); t.onerror = () => no(t.error); });
}
export const read = <T,>(k: string) => run<T | undefined>("readonly", (s) => s.get(k)).catch(() => undefined);
export const write = (k: string, v: unknown) => run<void>("readwrite", (s) => s.put(v, k)).catch(() => undefined);
export const wipe = () => run<void>("readwrite", (s) => s.clear()).catch(() => undefined);
