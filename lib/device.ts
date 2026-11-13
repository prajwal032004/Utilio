export interface DevicePrefs {
  theme: "system" | "light" | "dark";
  motion: "system" | "reduce";
  history: boolean;
  offline: boolean;
  pdfFit:'page'|'width';
}
export const defaults: DevicePrefs = {
  theme: "system",
  motion: "system",
  history: true,
  offline: true,
  pdfFit:'page',
};
export function devicePrefs(): DevicePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem("utlio:device") || "{}") || {},
      theme = raw.theme || localStorage.getItem("utlio:theme");
    return {
      theme: theme === "dark" || theme === "light" ? theme : "system",
      motion: raw.motion === "reduce" ? "reduce" : "system",
      history: raw.history !== false,
      offline: raw.offline !== false,
      pdfFit:raw.pdfFit==='width'?'width':'page',
    };
  } catch {
    return { ...defaults };
  }
}
export function applyPrefs(p: DevicePrefs) {
  document.documentElement.dataset.theme =
    p.theme === "system"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : p.theme;
  document.documentElement.dataset.motion = p.motion;
}
export function writePrefs(change: Partial<DevicePrefs>) {
  const next = { ...devicePrefs(), ...change };
  localStorage.setItem("utlio:device", JSON.stringify(next));
  localStorage.setItem("utlio:theme", next.theme);
  applyPrefs(next);
  window.dispatchEvent(new Event("utlio-preferences"));
  return next;
}
export const applicationCache = (name: string) =>
  /^utlio-[a-f0-9]+$/.test(name);
export const modelCache = (name: string) => name.startsWith("utlio.ai.");
export async function clearCaches(matches: (name: string) => boolean) {
  if (!("caches" in window)) return 0;
  const keys = (await caches.keys()).filter(matches);
  await Promise.all(keys.map((k) => caches.delete(k)));
  return keys.length;
}
export async function syncOffline(enabled: boolean) {
  if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production")
    return;
  const path = new URL("/sw.js", location.origin).href;
  if (enabled) {
    await navigator.serviceWorker.register("/sw.js");
    return;
  }
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs
      .filter((r) =>
        [r.active, r.waiting, r.installing].some((w) => w?.scriptURL === path),
      )
      .map((r) => r.unregister()),
  );
  await clearCaches(applicationCache);
}
