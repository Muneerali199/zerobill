"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Server,
  Square,
  Terminal,
  Unplug,
  X,
} from "lucide-react";
import {
  LOCAL_ENGINE_COMMAND,
  LOCAL_ENGINE_URL,
} from "@/lib/local-engine";
import type {
  LocalEngineApp,
  LocalEngineStatus,
  ToolRunState,
} from "@/lib/local-engine";
import { cn } from "@/lib/utils";

interface LocalEngineDialogProps {
  status: LocalEngineStatus;
  pingInfo: {
    ramGB: number;
    dockerRunning: boolean;
    runningApps: LocalEngineApp[];
  };
  toolStates: Record<string, ToolRunState>;
  authError: string | null;
  pairingBusy: boolean;
  onClose: () => void;
  onPair: (token: string) => Promise<boolean>;
  onRefresh: () => Promise<void>;
  onStop: (toolId: string) => Promise<void>;
  onDisconnect: () => void;
}

const STATUS_META: Record<
  LocalEngineStatus,
  { label: string; dot: string; badge: string }
> = {
  checking: {
    label: "Checking",
    dot: "bg-[#A1A1AA]",
    badge: "border-white/[0.12] bg-white/[0.04] text-[#A1A1AA]",
  },
  connected: {
    label: "Connected",
    dot: "bg-[#4ADE80]",
    badge: "border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80]",
  },
  unpaired: {
    label: "Pairing needed",
    dot: "bg-[#FACC15]",
    badge: "border-[#FACC15]/35 bg-[#FACC15]/10 text-[#FACC15]",
  },
  disconnected: {
    label: "Not running",
    dot: "bg-[#F87171]",
    badge: "border-[#F87171]/30 bg-[#F87171]/10 text-[#F87171]",
  },
};

export function LocalEngineDialog({
  status,
  pingInfo,
  toolStates,
  authError,
  pairingBusy,
  onClose,
  onPair,
  onRefresh,
  onStop,
  onDisconnect,
}: LocalEngineDialogProps) {
  const [tokenInput, setTokenInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_ENGINE_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePair = async (event: FormEvent) => {
    event.preventDefault();
    if (pairingBusy) return;
    const ok = await onPair(tokenInput);
    if (ok) {
      setTokenInput("");
      onClose();
    }
  };

  const meta = STATUS_META[status];
  const activeTasks = Object.entries(toolStates).filter(
    ([, state]) => state.status === "starting" || state.status === "stopping"
  );
  const errorStates = Object.entries(toolStates).filter(
    ([, state]) => state.status === "error" && state.error
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close local engine dialog"
        onClick={onClose}
        className="zb-backdrop-in absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="local-engine-title"
        className="zb-dialog-in relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/[0.1] bg-[#0b0b0e] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.95)] sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#FACC15]/25 bg-[#FACC15]/10 text-[#FACC15]">
              <Server className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="local-engine-title"
                className="text-lg font-semibold tracking-tight text-white"
              >
                OssVault Local Engine
              </h2>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase",
                    meta.badge
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      meta.dot,
                      status === "connected" && "animate-pulse"
                    )}
                  />
                  {meta.label}
                </span>
                <span className="font-mono text-[10px] text-[#6F6F78]">
                  {LOCAL_ENGINE_URL.replace(/^https?:\/\//, "")}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-m-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {status === "checking" && (
            <div className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#FACC15]" />
              <p className="mt-4 text-sm font-medium text-white">
                Looking for the local engine…
              </p>
              <p className="mt-1 text-xs text-[#8F8F98]">
                Checking {LOCAL_ENGINE_URL}
              </p>
            </div>
          )}

          {status === "disconnected" && (
            <div>
              <h3 className="text-[15px] font-semibold text-white">
                Run open-source tools on your laptop
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#A1A1AA]">
                Start the tiny OssVault engine once in your terminal. Keep it
                open while you use the site — this browser connects
                automatically.
              </p>

              <div className="mt-4 rounded-2xl border border-[#FACC15]/25 bg-[#FACC15]/[0.05] p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-[#FACC15] uppercase">
                    <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                    1. Run this command
                  </p>
                  <button
                    type="button"
                    onClick={copyCommand}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] text-[#D4D4D8] transition-colors hover:border-[#FACC15]/40 hover:text-white"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-[#4ADE80]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-xl border border-white/[0.06] bg-[#060607] p-3 font-mono text-[12.5px] leading-relaxed text-[#FACC15]">
                  <code>
                    <span className="text-[#8F8F98]">$ </span>
                    {LOCAL_ENGINE_COMMAND}
                  </code>
                </pre>
                <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#8F8F98]">
                  Keep that terminal open. The engine prints your pairing link
                  and token — this browser pairs automatically if you open the
                  link.
                </p>
              </div>

              <ol className="mt-4 space-y-2.5">
                <li className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#C7C7CE]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.03] font-mono text-[10px] text-[#FACC15]">
                    2
                  </span>
                  <span>
                    Wait for the top-bar badge to turn{" "}
                    <span className="font-medium text-[#4ADE80]">green</span>.
                    If it says pairing needed, paste the token below.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#C7C7CE]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.03] font-mono text-[10px] text-[#FACC15]">
                    3
                  </span>
                  <span>
                    Click{" "}
                    <span className="font-medium text-white">
                      Run in Browser
                    </span>{" "}
                    on any Docker-ready tool: it streams the local setup and
                    opens the live open-source app in a new tab. Tools without
                    a one-click image show Open Website with setup steps.
                  </span>
                </li>
              </ol>

              <p className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-[11.5px] leading-relaxed text-[#8F8F98]">
                Engine already running in Chrome or Edge? Click the site controls
                icon in the address bar and allow local network access for
                ossvault.xyz, then retry.
              </p>

              {authError && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#F87171]/25 bg-[#F87171]/[0.08] p-3 text-[12px] leading-relaxed text-[#FCA5A5]">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  {authError}
                </p>
              )}

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#08080a] transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60"
              >
                {refreshing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                I&apos;ve started it — Retry connection
              </button>

              <p className="mt-4 text-center text-[11.5px] leading-relaxed text-[#8F8F98]">
                Needs Node.js 18+ and Docker Desktop only for Docker tools.
                Everything runs on 127.0.0.1 — nothing is exposed to the
                internet.
              </p>
            </div>
          )}

          {status === "unpaired" && (
            <div>
              <h3 className="text-[15px] font-semibold text-white">
                Pair this browser with your terminal
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#A1A1AA]">
                The local engine is running, but this browser tab is not
                paired yet. Copy the token printed by{" "}
                <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[11.5px] text-[#FACC15]">
                  {LOCAL_ENGINE_COMMAND}
                </code>
                .
              </p>

              <form onSubmit={handlePair} className="mt-4">
                <label
                  htmlFor="local-engine-token"
                  className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase"
                >
                  Pairing token
                </label>
                <input
                  id="local-engine-token"
                  type="text"
                  value={tokenInput}
                  onChange={(event) => setTokenInput(event.target.value)}
                  placeholder="Paste token from terminal"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={pairingBusy}
                  aria-invalid={Boolean(authError)}
                  className="mt-2 h-11 w-full rounded-xl border border-white/[0.12] bg-[#08080a] px-3.5 font-mono text-[13px] text-white outline-none transition-colors placeholder:text-[#5f5f68] focus:border-[#FACC15]/60 disabled:opacity-60"
                />
                {authError && (
                  <p className="mt-2 flex items-start gap-2 text-[12px] leading-relaxed text-[#FCA5A5]">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={pairingBusy || !tokenInput.trim()}
                  className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#08080a] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pairingBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Connect
                </button>
              </form>

              <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 text-[12px] leading-relaxed text-[#A1A1AA]">
                <p className="font-medium text-[#D4D4D8]">Where to find it</p>
                <p className="mt-1">
                  In the terminal running{" "}
                  <code className="font-mono text-[#FACC15]">
                    {LOCAL_ENGINE_COMMAND}
                  </code>
                  , copy the{" "}
                  <span className="font-medium text-white">Token</span> line or
                  open its{" "}
                  <span className="font-medium text-white">Pairing</span> link.
                  The token is kept for this browser session only.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 text-[12.5px] font-semibold text-[#D4D4D8] transition-colors hover:border-[#FACC15]/40 hover:text-white disabled:opacity-60"
              >
                {refreshing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Re-check connection
              </button>
            </div>
          )}

          {status === "connected" && (
            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
                    Your machine
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                    {pingInfo.ramGB > 0 ? `${pingInfo.ramGB} GB RAM` : "Local PC"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
                    Docker
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-sm font-semibold",
                      pingInfo.dockerRunning
                        ? "text-[#4ADE80]"
                        : "text-[#FACC15]"
                    )}
                  >
                    {pingInfo.dockerRunning ? "Running" : "Not detected"}
                  </p>
                </div>
              </div>

              {!pingInfo.dockerRunning && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#FACC15]/25 bg-[#FACC15]/[0.06] p-3 text-[12px] leading-relaxed text-[#FDE68A]">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  Docker Desktop is not running. Start Docker to run Docker-based
                  tools locally; tools without a local container show Open Website
                  with setup steps.
                </p>
              )}

              {activeTasks.length > 0 && (
                <section className="mt-4">
                  <h3 className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                    In progress
                  </h3>
                  <div className="mt-2 space-y-2">
                    {activeTasks.map(([slug, state]) => (
                      <div
                        key={slug}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#FACC15]/20 bg-[#FACC15]/[0.04] p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-white">
                            {state.name || slug}
                          </p>
                          <p
                            className="mt-0.5 truncate font-mono text-[10.5px] text-[#8F8F98]"
                            title={state.log}
                          >
                            {state.log ||
                              (state.status === "stopping"
                                ? "Stopping…"
                                : "Starting…")}
                          </p>
                        </div>
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FACC15]" />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                    Running apps
                  </h3>
                  <span className="rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-[#8F8F98] tabular-nums">
                    {pingInfo.runningApps.length}
                  </span>
                </div>

                {pingInfo.runningApps.length === 0 ? (
                  <div className="mt-2 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.015] px-4 py-5 text-center">
                    <p className="text-[13px] text-[#A1A1AA]">
                      No apps running right now.
                    </p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#8F8F98]">
                      Pick any Docker-ready tool and press{" "}
                      <span className="text-[#D4D4D8]">Run in Browser</span>.
                      It streams the local setup, opens the app in a new tab,
                      and frees RAM when you stop.
                    </p>
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    {pingInfo.runningApps.map((app) => {
                      const stopping =
                        toolStates[app.toolId]?.status === "stopping";
                      return (
                        <div
                          key={app.toolId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-white">
                              {app.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#8F8F98]">
                              localhost:{app.port}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <a
                              href={app.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-2.5 text-[11.5px] font-semibold text-[#4ADE80] transition-colors hover:bg-[#4ADE80] hover:text-[#08080a]"
                            >
                              Open
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </a>
                            <button
                              type="button"
                              onClick={() => void onStop(app.toolId)}
                              disabled={stopping}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-[11.5px] font-semibold text-[#D4D4D8] transition-colors hover:border-[#F87171]/40 hover:text-[#FCA5A5] disabled:cursor-wait disabled:opacity-60"
                            >
                              {stopping ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Square className="h-3 w-3" aria-hidden="true" />
                              )}
                              Stop
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {errorStates.length > 0 && (
                <section className="mt-4">
                  <h3 className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                    Recent issues
                  </h3>
                  <div className="mt-2 space-y-2">
                    {errorStates.slice(0, 3).map(([slug, state]) => (
                      <p
                        key={slug}
                        className="rounded-xl border border-[#F87171]/20 bg-[#F87171]/[0.06] p-3 text-[12px] leading-relaxed text-[#FCA5A5]"
                      >
                        <span className="font-semibold text-white">
                          {state.name || slug}:{" "}
                        </span>
                        {state.error}
                      </p>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#0a0a0d] px-5 py-3.5 sm:px-6">
          <p className="text-[11px] leading-relaxed text-[#8F8F98]">
            Runs privately on 127.0.0.1. Keep the terminal open; stop it with
            Ctrl+C.
          </p>
          {status === "connected" && (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-[#8F8F98] transition-colors hover:text-[#FCA5A5]"
            >
              <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
              Forget token
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
