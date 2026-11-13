"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Search,
  Maximize,
  Minimize,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Layers,
  Image as ImageIcon,
  Library,
  Bookmark,
} from "lucide-react";
import * as D from "@radix-ui/react-dialog";
import Brand from "./Brand";
import {
  writePrefs,
  devicePrefs,
  applyPrefs,
  syncOffline,
} from "../lib/device";
const links = [
  { name: "PDF tools", href: "/categories/pdf/", Icon: Layers },
  { name: "Image studio", href: "/categories/image/", Icon: ImageIcon },
  { name: "Directory", href: "/directory/", Icon: Library },
  { name: "My toolkit", href: "/collection/", Icon: Bookmark },
];
type FSDoc = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type FSElement = HTMLElement & { webkitRequestFullscreen?: () => void };
export default function Navigation({ search }: { search: () => void }) {
  const [dark, setDark] = useState(false),
    [full, setFull] = useState(false),
    [menu, setMenu] = useState(false),
    [notice, setNotice] = useState("");
  const path = usePathname();
  useEffect(()=>setMenu(false),[path]);
  useEffect(() => {
    const update = () => {
        applyPrefs(devicePrefs());
        setDark(document.documentElement.dataset.theme === "dark");
      },
      fs = () => {
        setFull(
          !!(
            document.fullscreenElement ||
            (document as FSDoc).webkitFullscreenElement
          ),
        );
      },
      m = matchMedia("(prefers-color-scheme: dark)");
    update();
    fs();
    void syncOffline(devicePrefs().offline).catch(() => {});
    document.addEventListener("fullscreenchange", fs);
    document.addEventListener("webkitfullscreenchange", fs);
    m.addEventListener("change", update);
    window.addEventListener("storage", update);
    window.addEventListener("utlio-preferences", update);
    return () => {
      document.removeEventListener("fullscreenchange", fs);
      document.removeEventListener("webkitfullscreenchange", fs);
      m.removeEventListener("change", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("utlio-preferences", update);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(id);
  }, [notice]);
  async function fullscreen() {
    try {
      const doc = document as FSDoc,
        el = document.documentElement as FSElement;
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else doc.webkitExitFullscreen?.();
      } else if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else
        setNotice(
          "Fullscreen is unavailable in this browser. Open the installed app for a standalone window.",
        );
    } catch {
      setNotice(
        "This browser window could not enter fullscreen. Open the site in its own tab and try again.",
      );
    }
  }
  const list = links.map(({ name, href, Icon }) => (
    <a key={href} aria-current={path === href ? "page" : undefined} href={href}>
      <Icon size={15} />
      {name}
    </a>
  ));
  return (
    <header className="site-nav">
      <div className="nav-inner">
        <Brand />
        <nav aria-label="Main navigation" className="nav-desktop">
          {list}
        </nav>
        <div className="nav-actions">
          <button
            className="nav-find"
            aria-label="Find a tool"
            onClick={search}
          >
            <Search size={16} />
            <span>Find a tool</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="nav-action nav-theme"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={() => {
              try {
                writePrefs({ theme: dark ? "light" : "dark" });
              } catch {
                setNotice("This browser could not save the theme.");
              }
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="nav-action"
            title={full ? "Exit fullscreen" : "Enter fullscreen"}
            aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
            aria-pressed={full}
            onClick={fullscreen}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
          <a
            className="nav-action"
            title="Device settings"
            aria-label="Device settings"
            href="/settings/"
            aria-current={path === "/settings/" ? "page" : undefined}
          >
            <Settings />
          </a>
          <D.Root open={menu} onOpenChange={setMenu}>
            <D.Trigger asChild>
              <button
                className="nav-action nav-menu"
                aria-label="Open navigation"
              >
                <Menu />
              </button>
            </D.Trigger>
            <D.Portal>
              <D.Overlay className="overlay" />
              <D.Content className="nav-sheet" aria-describedby={undefined}>
                <div>
                  <D.Title>Workspace navigation</D.Title>
                  <D.Close className="nav-action" aria-label="Close navigation">
                    <X />
                  </D.Close>
                </div>
                <nav>
                  {list}
                  <a href="/settings/">
                    <Settings size={16} />
                    Device settings
                  </a>
                </nav>
              </D.Content>
            </D.Portal>
          </D.Root>
        </div>
      </div>
      {notice && (
        <p className="nav-notice" role="status">
          {notice}
        </p>
      )}
    </header>
  );
}
