"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Terminal, X, Zap } from "lucide-react";
import { useLocalEngine } from "@/components/LocalEngineProvider";
import { LOCAL_ENGINE_COMMAND } from "@/lib/local-engine";

const NOTICE_SEEN_KEY = "ossvault.localEngine.update.v1.seen";

export function LocalEngineNotice() {
  const { openDialog } = useLocalEngine();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(NOTICE_SEEN_KEY) === "1") return;
    } catch {
      // Storage can be unavailable in strict privacy modes; show the notice.
    }
    setVisible(true);
  }, []);

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(NOTICE_SEEN_KEY, "1");
    } catch {
      // Storage can be unavailable in strict privacy modes.
    }
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") markSeen();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, markSeen]);

  if (!visible) return null;

  return (
    <aside
      aria-label="New feature: Run in Browser"
      className="fixed top-[76px] right-3 z-30 w-[calc(100%-24px)] max-w-[360px] rounded-2xl border border-[#FACC15]/30 bg-[#101013]/95 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:top-[88px] sm:right-6"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FACC15]/30 bg-[#FACC15]/10 text-[#FACC15]">
          <Zap className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center rounded-full border border-[#FACC15]/30 bg-[#FACC15]/10 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-[#FACC15] uppercase">
                New update
              </span>
              <p className="mt-1.5 text-[13.5px] font-semibold leading-snug text-white">
                Run tools on your laptop in 1 click
              </p>
            </div>
            <button
              type="button"
              onClick={markSeen}
              aria-label="Dismiss update notification"
              className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#8F8F98] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-1.5 text-[12px] leading-relaxed text-[#A1A1AA]">
            Start the engine once with{" "}
            <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10.5px] text-[#FACC15]">
              {LOCAL_ENGINE_COMMAND}
            </code>
            , then press{" "}
            <span className="font-medium text-[#E4E4E7]">
              Run in Browser
            </span>{" "}
            on any Docker-ready tool to stream the local setup and open the app
            in a new tab. No signup; everything runs privately on your PC.
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                markSeen();
                openDialog();
              }}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-[12px] font-bold text-[#08080a] transition-colors hover:bg-white"
            >
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              Try it now
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={markSeen}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] px-3 text-[12px] font-semibold text-[#A1A1AA] transition-colors hover:border-white/[0.2] hover:text-white"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
