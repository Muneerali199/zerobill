"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ExternalLink,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import type { RunExperience } from "@/lib/local-engine";
import { cn } from "@/lib/utils";

const STAGES = [
  { label: "Prepare workspace", short: "01" },
  { label: "Download repo + image", short: "02" },
  { label: "Start local server", short: "03" },
  { label: "Open live app here", short: "04" },
];

function phaseStage(phase: RunExperience["phase"]): number {
  if (phase === "pull") return 1;
  if (phase === "wait") return 2;
  if (phase === "running") return 3;
  return 0;
}

function lineClass(line: string): string {
  if (/error|failed|panic|denied|cannot|not found/i.test(line)) {
    return "text-[#FB7185]";
  }
  if (/pull|download|extract|clone|fetch|creating|recreat|network/i.test(line)) {
    return "text-[#FDE68A]";
  }
  if (/ready|running|started|done|live|created|healthy|complete/i.test(line)) {
    return "text-[#4ADE80]";
  }
  if (/^\$|^→/.test(line)) return "text-[#67E8F9]";
  return "text-[#C7C7D1]";
}

interface RunInBrowserOverlayProps {
  session: RunExperience | null;
  onClose: () => void;
  onRetry: (tool: { slug: string; name: string }) => void;
}

export function RunInBrowserOverlay({
  session,
  onClose,
  onRetry,
}: RunInBrowserOverlayProps) {
  const [now, setNow] = useState(() => Date.now());
  const terminalRef = useRef<HTMLDivElement>(null);

  const starting = session?.status === "starting";

  useEffect(() => {
    if (!starting) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [starting]);

  useEffect(() => {
    if (!session) return;
    const node = terminalRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [session?.logs.length, session]);

  useEffect(() => {
    if (!session) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [session, onClose]);

  useEffect(() => {
    if (
      session?.status === "success" &&
      session.popupOpened &&
      !session.popupBlocked
    ) {
      const id = setTimeout(onClose, 5000);
      return () => clearTimeout(id);
    }
  }, [session?.status, session?.popupOpened, session?.popupBlocked, session, onClose]);

  const elapsed = useMemo(() => {
    if (!session) return "00:00";
    const end = session.status === "starting" ? now : Date.now();
    const seconds = Math.max(0, Math.floor((end - session.startedAt) / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }, [session, now]);

  if (!session) return null;

  const activeStage =
    session.status === "success" ? 3 : phaseStage(session.phase);
  const progress = Math.max(4, Math.min(100, session.progress));
  const success = session.status === "success";
  const failed = session.status === "error";
  const logs = session.logs.slice(-90);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Run ${session.name} in Browser`}
    >
      <button
        type="button"
        aria-label="Close setup view"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#050507]/88 backdrop-blur-xl"
      />

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-28 h-80 w-80 rounded-full bg-[#FACC15]/25 blur-[100px] animate-pulse" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#8B5CF6]/30 blur-[110px]" />
        <div className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-[#22D3EE]/20 blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.35) 1px, transparent 1px)",
            backgroundSize: "38px 38px",
            maskImage:
              "radial-gradient(ellipse 80% 70% at 50% 35%, black 15%, transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 80% 70% at 50% 35%, black 15%, transparent 78%)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#08080b]/95 shadow-[0_40px_120px_rgba(0,0,0,.75)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close setup view"
          className="absolute right-3.5 top-3.5 z-20 grid h-8 w-8 place-items-center rounded-full border border-white/[0.1] bg-black/40 text-[#A1A1AA] backdrop-blur transition-colors hover:border-white/25 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="grid lg:grid-cols-[minmax(0,1.06fr)_minmax(0,.94fr)]">
          <div className="min-w-0 p-5 sm:p-7 lg:p-8">
            <div className="flex flex-wrap items-center gap-2 pr-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/25 bg-[#FACC15]/[0.08] px-2.5 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#FACC15]">
                <span className="grid h-4 w-4 place-items-center rounded-md bg-[#FACC15] text-[9px] font-black text-[#08080a]">
                  Z
                </span>
                Run in Browser
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em]",
                  success &&
                    "border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80]",
                  failed &&
                    "border-[#FB7185]/30 bg-[#FB7185]/10 text-[#FB7185]",
                  !success &&
                    !failed &&
                    "border-white/[0.1] bg-white/[0.03] text-[#D4D4D8]"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full bg-current",
                    starting && "animate-ping"
                  )}
                />
                {success
                  ? "Live on localhost"
                  : failed
                    ? "Setup failed"
                    : session.phase === "pull"
                      ? "Downloading & starting"
                      : session.phase === "wait"
                        ? "Waiting for app"
                        : "Preparing locally"}
              </span>
            </div>

            <h2 className="mt-4 text-[30px] font-extrabold leading-[.98] tracking-[-0.045em] text-white sm:text-[42px]">
              {success ? (
                <>
                  Launching{" "}
                  <span className="bg-gradient-to-r from-[#FACC15] via-[#F472B6] to-[#22D3EE] bg-clip-text text-transparent">
                    {session.name}
                  </span>
                </>
              ) : failed ? (
                <>
                  Setup hit a{" "}
                  <span className="bg-gradient-to-r from-[#FB7185] to-[#F97316] bg-clip-text text-transparent">
                    snag
                  </span>
                </>
              ) : (
                <>
                  Booting{" "}
                  <span className="bg-gradient-to-r from-[#FACC15] via-[#F472B6] to-[#22D3EE] bg-clip-text text-transparent">
                    {session.name}
                  </span>
                </>
              )}
            </h2>
            <p className="mt-3 max-w-[52ch] text-[12.5px] leading-relaxed text-[#B4B4BE] sm:text-[13.5px]">
              {success
                ? session.popupBlocked
                  ? `${session.name} is live on localhost. Your browser blocked the new tab, so open it below.`
                  : `${session.name} is live on localhost — opening it in your new tab now.`
                : failed
                  ? session.error ||
                    "The local engine could not finish starting this app."
                  : "Downloading the open-source app, starting it in Docker on localhost, and opening it in a fresh browser tab. No hosted SaaS. No signup."}
            </p>

            <div className="mt-5">
              <div className="mb-2 flex items-end justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#FACC15]">
                  {success
                    ? "Ready — opening browser"
                    : failed
                      ? "Interrupted"
                      : session.phase === "pull"
                        ? "Downloading repo + dependencies"
                        : session.phase === "wait"
                          ? "Starting local server"
                          : "Preparing workspace"}
                </span>
                <span
                  className={cn(
                    "bg-gradient-to-b from-white to-[#A1A1AA] bg-clip-text font-extrabold leading-none tracking-[-0.05em] text-transparent tabular-nums",
                    "text-[38px] sm:text-[48px]",
                    failed && "from-[#FB7185] to-[#F97316]"
                  )}
                >
                  {success ? 100 : Math.round(progress)}%
                </span>
              </div>
              <div className="relative h-2.5 overflow-hidden rounded-full border border-white/[0.08] bg-white/[0.06]">
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-500 ease-out",
                    failed
                      ? "bg-gradient-to-r from-[#FB7185] to-[#F97316]"
                      : "bg-gradient-to-r from-[#FACC15] via-[#FB7185] to-[#22D3EE]"
                  )}
                  style={{ width: `${success ? 100 : progress}%` }}
                >
                  {!failed && (
                    <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-pulse" />
                  )}
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#71717A]">
                <span>
                  Elapsed <strong className="text-[#E4E4E7]">{elapsed}</strong>
                </span>
                <span className="hidden sm:inline">
                  Engine <strong className="text-[#E4E4E7]">localhost:4545</strong>
                </span>
                <span>
                  Mode <strong className="text-[#E4E4E7]">Local Docker</strong>
                </span>
              </div>
            </div>

            <ol className="mt-5 grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
              {STAGES.map((stage, index) => {
                const done = success || index < activeStage;
                const active = !success && !failed && index === activeStage;
                return (
                  <li
                    key={stage.label}
                    className={cn(
                      "flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 transition-all",
                      done &&
                        "border-[#4ADE80]/20 bg-[#4ADE80]/[0.055] text-[#4ADE80]",
                      active &&
                        "border-[#FACC15]/40 bg-[#FACC15]/[0.075] text-[#FACC15] shadow-[0_8px_28px_rgba(250,204,21,.08)]",
                      !done &&
                        !active &&
                        "border-white/[0.08] bg-white/[0.018] text-[#71717A]"
                    )}
                  >
                    <span className="font-mono text-[9px] opacity-70">
                      {stage.short}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold">
                      {stage.label}
                    </span>
                    <span className="font-mono text-[10px]">
                      {done ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : active ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        "○"
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {success && session.url && (
                <a
                  href={session.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4ADE80] px-4 text-[12.5px] font-extrabold text-[#052E16] transition-colors hover:bg-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open localhost:{session.port ?? ""}
                </a>
              )}
              {failed && (
                <button
                  type="button"
                  onClick={() => onRetry({ slug: session.slug, name: session.name })}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#FACC15] px-4 text-[12.5px] font-extrabold text-[#08080A] transition-colors hover:bg-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try Again
                </button>
              )}
              {starting && (
                <span className="inline-flex items-center gap-2 text-[11.5px] font-medium text-[#8F8F98]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
                  Streaming setup — a new tab opens when ready
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.03] px-4 text-[12px] font-semibold text-[#D4D4D8] transition-colors hover:border-white/25 hover:text-white"
              >
                {success ? "Done" : failed ? "Close" : "Hide"}
              </button>
            </div>
          </div>

          <aside className="flex min-h-[280px] min-w-0 flex-col border-t border-white/[0.09] bg-[#050507] lg:border-l lg:border-t-0">
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-white/[0.02] py-3 pl-3.5 pr-12">
              <span className="inline-flex gap-1" aria-hidden="true">
                <i className="h-2 w-2 rounded-full bg-[#FB7185]" />
                <i className="h-2 w-2 rounded-full bg-[#FACC15]" />
                <i className="h-2 w-2 rounded-full bg-[#4ADE80]" />
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[#A1A1AA]">
                ossvault@localhost: ~/run/{session.slug}
              </span>
              <span
                className={cn(
                  "rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-bold tracking-[0.12em]",
                  success &&
                    "border-[#4ADE80]/25 bg-[#4ADE80]/[0.08] text-[#4ADE80]",
                  failed &&
                    "border-[#FB7185]/25 bg-[#FB7185]/[0.08] text-[#FB7185]",
                  starting &&
                    "border-[#4ADE80]/25 bg-[#4ADE80]/[0.08] text-[#4ADE80]"
                )}
              >
                {success ? "LIVE" : failed ? "STOPPED" : "STREAMING"}
              </span>
            </div>

            <div
              ref={terminalRef}
              role="log"
              aria-live="polite"
              className="max-h-[230px] min-h-[220px] flex-1 overflow-auto px-3.5 py-3.5 font-mono text-[11px] leading-[1.65] sm:max-h-[52vh] sm:text-[11.5px]"
            >
              {logs.length === 0 ? (
                <p className="text-[#71717A]">
                  $ npx ossvault run {session.slug}
                </p>
              ) : (
                logs.map((line, index) => (
                  <p
                    key={`${index}-${line.slice(0, 24)}`}
                    className={cn(
                      "whitespace-pre-wrap break-words py-px",
                      lineClass(line)
                    )}
                  >
                    {line}
                    {index === logs.length - 1 && starting && (
                      <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-[#FACC15] align-middle" />
                    )}
                  </p>
                ))
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#71717A]">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  failed
                    ? "bg-[#FB7185]"
                    : "animate-pulse bg-[#4ADE80]"
                )}
              />
              live setup stream · download → compose up → localhost
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
