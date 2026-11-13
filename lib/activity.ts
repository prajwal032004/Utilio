interface Usage {
  slug: string;
  days: Record<string, number>;
}
let db: Promise<IDBDatabase> | undefined;
function database() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("utlio-activity", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("visits", { keyPath: "slug" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
const cutoff = () =>
  new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
export async function recordVisit(slug: string) {
  const db = await database(),
    store = db.transaction("visits", "readwrite").objectStore("visits"),
    req = store.get(slug);
  const today = new Date().toISOString().slice(0, 10);
  req.onsuccess = () => {
    const record: Usage = req.result || { slug, days: {} };
    for (const day of Object.keys(record.days))
      if (day < cutoff()) delete record.days[day];
    record.days[today] = (record.days[today] || 0) + 1;
    store.put(record);
  };
}
export async function frequent() {
  const db = await database();
  return new Promise<string[]>((resolve, reject) => {
    const req = db.transaction("visits").objectStore("visits").getAll();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const scores = (req.result as Usage[]).map((row) => ({
        slug: row.slug,
        n: Object.entries(row.days)
          .filter(([day]) => day >= cutoff())
          .reduce((s, [, n]) => s + n, 0),
      }));
      resolve(
        scores
          .filter((s) => s.n > 1)
          .sort((a, b) => b.n - a.n)
          .slice(0, 3)
          .map((s) => s.slug),
      );
    };
  });
}
export async function clearActivity() {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("visits", "readwrite");
    tx.objectStore("visits").clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
