"use client";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
export default function Install() {
  const [ev, set] = useState<InstallEvent>();
  useEffect(() => {
    const handle = (e: Event) => {
      e.preventDefault();
      set(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", handle);
    return () => window.removeEventListener("beforeinstallprompt", handle);
  }, []);
  return ev ? (
    <Button
      onClick={async () => {
        try {
          await ev.prompt();
          await ev.userChoice;
        } finally {
          set(undefined);
        }
      }}
    >
      Install UTLIO
    </Button>
  ) : null;
}
