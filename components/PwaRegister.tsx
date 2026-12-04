"use client";

import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Registers the service worker and shows an "Install app" button where the browser supports it. */
export default function PwaRegister() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!prompt || hidden) return null;
  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:w-80 z-50 card shadow-lg p-4 flex items-center gap-3">
      <img src="/icon-192.png" alt="" width={40} height={40} className="rounded-lg" />
      <div className="flex-1">
        <p className="text-sm font-semibold">Install ProjectBridge</p>
        <p className="text-xs text-[#7a857e]">Use it like an app on your phone.</p>
      </div>
      <button
        className="btn btn-primary btn-sm"
        onClick={async () => {
          await prompt.prompt();
          setPrompt(null);
        }}
      >
        Install
      </button>
      <button className="btn btn-ghost btn-sm !px-1.5" aria-label="Dismiss" onClick={() => setHidden(true)}>✕</button>
    </div>
  );
}
