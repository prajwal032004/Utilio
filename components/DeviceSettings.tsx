"use client";
import { useEffect, useState } from "react";
import { Monitor, Database, History, ShieldCheck } from "lucide-react";
import {
  devicePrefs,
  defaults,
  writePrefs,
  clearCaches,
  modelCache,
  applicationCache,
  syncOffline,
  type DevicePrefs,
} from "../lib/device";
import { clearActivity } from "../lib/activity";
import { readList, saveList } from "../lib/local";
import {clearOptionalCookies} from '../lib/storage-settings';
import { Consent } from "./Consent";
export default function DeviceSettings() {
  const [prefs, setPrefs] = useState<DevicePrefs>(defaults),
    [mounted, setMounted] = useState(false),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false),
    [storage, setStorage] = useState(""),
    [history, setHistory] = useState(0),
    [saved, setSaved] = useState(0);
  function refresh() {
    setPrefs(devicePrefs());
    setHistory(readList("recent").length);
    setSaved(readList("saved").length);
    navigator.storage
      ?.estimate?.()
      .then((s) => {
        if (s.usage !== undefined)
          setStorage(
            (s.usage / 1048576).toLocaleString(undefined, {
              maximumFractionDigits: 1,
            }) + " MB",
          );
      })
      .catch(() => {});
  }
  useEffect(() => {
    setMounted(true);
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("utlio-preferences", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("utlio-preferences", refresh);
    };
  }, []);
  async function action(fn: () => Promise<void> | void, note: string) {
    setBusy(true);
    try {
      await fn();
      refresh();
      setMsg(note);
    } catch {
      setMsg(
        "Your browser could not complete that change. Check site storage permissions and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const update = (v: Partial<DevicePrefs>) =>
    action(async () => {
      const next = writePrefs(v);
      if ("offline" in v) await syncOffline(next.offline);
    }, "Preference saved on this device.");
  return (
    <div className="device-grid" aria-busy={busy}>
      <section>
        <h2>
          <Monitor />
          Appearance
        </h2>
        <label className="setting-row"><span><strong>PDF preview fit</strong><small>Choose how documents open in the dedicated reader and tool previews.</small></span><select disabled={!mounted||busy} value={prefs.pdfFit} onChange={e=>void update({pdfFit:e.target.value as DevicePrefs['pdfFit']})}><option value="page">Fit page</option><option value="width">Fit width</option></select></label>
        <label className="setting-row">
          <span>
            <strong>Colour theme</strong>
            <small>
              System follows your device’s light or dark appearance.
            </small>
          </span>
          <select
            disabled={!mounted || busy}
            value={prefs.theme}
            onChange={(e) =>
              void update({ theme: e.target.value as DevicePrefs["theme"] })
            }
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label className="setting-row">
          <span>
            <strong>Motion</strong>
            <small>
              Reduce movement in previews, menus and page transitions.
            </small>
          </span>
          <select
            disabled={!mounted || busy}
            value={prefs.motion}
            onChange={(e) =>
              void update({ motion: e.target.value as DevicePrefs["motion"] })
            }
          >
            <option value="system">Follow device</option>
            <option value="reduce">Reduced</option>
          </select>
        </label>
      </section>
      <section>
        <h2>
          <History />
          Activity and bookmarks
        </h2>
        <label className="setting-row">
          <span>
            <strong>Remember tool visits</strong>
            <small>
              Show recent and frequently used tools on this browser profile.
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={prefs.history}
            disabled={!mounted || busy}
            onChange={(e) => void update({ history: e.target.checked })}
          />
        </label>
        <div className="setting-row">
          <span>
            <strong>Local history</strong>
            <small>
              {history} recently used tools. Clearing history also resets visit
              counts.
            </small>
          </span>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                saveList("recent", []);
                await clearActivity();
              }, "Tool history cleared.")
            }
          >
            Clear history
          </button>
        </div>
        <div className="setting-row">
          <span>
            <strong>Saved toolkit</strong>
            <small>
              {saved} bookmarks. Manage your bookmarks and collections together.
            </small>
          </span>
          <a className="secondary" href="/collection/">
            Open toolkit
          </a>
        </div>
      </section>
      <section>
        <h2>
          <Database />
          Offline and cache
        </h2>
        <label className="setting-row">
          <span>
            <strong>Offline application cache</strong>
            <small>
              Store the app shell and visited tools locally. Turning this off
              clears this cache and takes full effect after open UTLIO tabs
              close.
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={prefs.offline}
            disabled={!mounted || busy}
            onChange={(e) => void update({ offline: e.target.checked })}
          />
        </label>
        <div className="setting-row">
          <span>
            <strong>Browser storage</strong>
            <small>
              {storage ? "Estimated site usage: " + storage + ". " : ""}Refresh
              downloaded app assets on your next online visit.
            </small>
          </span>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await clearCaches(applicationCache);
              }, "Cached app assets cleared. Online visits can cache them again.")
            }
          >
            Clear app cache
          </button>
        </div>
        <div className="setting-row">
          <span>
            <strong>Downloaded models</strong>
            <small>
              Remove the dedicated subject-model cache. The offline app cache
              can also contain local inference assets.
            </small>
          </span>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await clearCaches(modelCache);
                if ("caches" in window)
                  for (const name of (await caches.keys()).filter(
                    applicationCache,
                  )) {
                    const c = await caches.open(name);
                    await Promise.all(
                      (await c.keys())
                        .filter((r) =>
                          /^\/(ai-runtime|ai-models|background-engine|portrait-engine)\//.test(
                            new URL(r.url).pathname,
                          ),
                        )
                        .map((r) => c.delete(r)),
                    );
                  }
              }, "Cached model files cleared.")
            }
          >
            Clear model cache
          </button>
        </div>
      </section>
      <section>
        <h2>
          <ShieldCheck />
          Cookies and privacy
        </h2>
        <p>
          UTLIO stores these preferences in this browser profile. Private
          browsing and clearing site data can reset them.
        </p>
        <Consent settings /><div className="setting-row"><span><strong>Optional site cookies</strong><small>Clear accessible analytics and advertising cookies for this site. Browser privacy settings manage third-party and HTTP-only cookies.</small></span><button disabled={busy} className="secondary" onClick={()=>void action(()=>{clearOptionalCookies()},'Optional site cookies cleared where accessible.')}>Clear cookies</button></div>
        <p>
          <a href="/cookies/">Read the cookies and storage guide ↗</a>
        </p>
      </section>
      <div className="settings-foot">
        <button
          className="secondary"
          disabled={busy}
          onClick={() =>
            void action(async () => {
              writePrefs(defaults);
              await syncOffline(defaults.offline);
            }, "Default appearance, history and offline preferences restored.")
          }
        >
          Restore default preferences
        </button>
        <span role="status">{msg}</span>
      </div>
    </div>
  );
}
