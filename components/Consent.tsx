"use client";
import {clearOptionalCookies} from '../lib/storage-settings';
import { useEffect, useState } from "react";
const ga = process.env.NEXT_PUBLIC_GA_ID,
  ads = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
type Choice = "allow" | "decline" | "";
export function Consent({ settings = false }: { settings?: boolean }) {
  const [choice, setChoice] = useState<Choice>(""),
    [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setChoice((localStorage.getItem("utlio:consent") as Choice) || "");
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (choice !== "allow") return;
    function script(id: string, src: string) {
      if (document.getElementById(id)) return;
      const el = document.createElement("script");
      el.id = id;
      el.async = true;
      el.src = src;
      el.crossOrigin = "anonymous";
      document.head.append(el);
    }
    if (ga && /^G-[A-Z0-9]+$/.test(ga)) {
      const win = window as Window & {
        dataLayer?: unknown[];
        gtag?: (...args: unknown[]) => void;
      };
      win.dataLayer ??= [];
      win.gtag ??= function () {
        win.dataLayer!.push(arguments);
      };
      win.gtag("js", new Date());
      win.gtag("config", ga);
      script("utlio-ga", "https://www.googletagmanager.com/gtag/js?id=" + ga);
    }
    if (ads && /^ca-pub-\d+$/.test(ads))
      script(
        "utlio-ads",
        "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
          ads,
      );
  }, [choice]);
  if (!ready) return null;
  if (!ga && !ads)
    return settings ? (
      <p>
        Optional analytics and advertising are disabled in this installation.
      </p>
    ) : null;
  if (choice && !settings) return null;
  const save = (value: Choice) => {
    try {
      localStorage.setItem("utlio:consent", value);
    } catch {}
    if(value==='decline')clearOptionalCookies();
    setChoice(value);
    if (settings) location.reload();
  };
  return (
    <aside className="consent">
      <strong>Optional cookies</strong>
      {settings && (
        <p>
          Current choice:{" "}
          {choice === "allow"
            ? "Allowed"
            : choice === "decline"
              ? "Declined"
              : "Undecided"}
          .
        </p>
      )}
      <p>
        Allow configured analytics and advertising services to load? Your choice
        is saved on this device.
      </p>
      <button className="secondary" onClick={() => save("decline")}>
        Decline
      </button>{" "}
      <button className="secondary" onClick={() => save("allow")}>
        Allow
      </button>
    </aside>
  );
}
export function AdSlot() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      setOn(localStorage.getItem("utlio:consent") === "allow");
    } catch {}
  }, []);
  useEffect(() => {
    if (on && ads && process.env.NEXT_PUBLIC_ADSENSE_SLOT) {
      const win = window as Window & { adsbygoogle?: object[] };
      (win.adsbygoogle ??= []).push({});
    }
  }, [on]);
  if (!on || !ads || !process.env.NEXT_PUBLIC_ADSENSE_SLOT) return null;
  return (
    <aside aria-label="Advertisement" className="adslot">
      <small>Advertisement</small>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={ads}
        data-ad-slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
