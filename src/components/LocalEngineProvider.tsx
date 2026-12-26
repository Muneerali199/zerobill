"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  LOCAL_ENGINE_URL,
  clearPairHashFromUrl,
  hasPairHash,
  parsePairTokenFromHash,
  readNdjsonStream,
  readStoredToken,
  writeStoredToken,
  PAIRING_TOKEN_PATTERN,
} from "@/lib/local-engine";
import type {
  LocalEngineApp,
  LocalEnginePing,
  LocalEngineRunEvent,
  LocalEngineStatus,
  RunExperience,
  RunPhase,
  ToolRunState,
} from "@/lib/local-engine";
import { buildRunTabHtml } from "@/lib/run-tab";
import { LocalEngineDialog } from "@/components/LocalEngineDialog";
import { LocalEngineNotice } from "@/components/LocalEngineNotice";
import { RunInBrowserOverlay } from "@/components/RunInBrowserOverlay";

const PING_INTERVAL_MS = 5000;
const PING_TIMEOUT_MS = 2500;
const SYNC_CHANNEL = "ossvault-local-engine";

type ProbeResult =
  | { kind: "ok"; data: LocalEnginePing }
  | { kind: "unpaired" }
  | { kind: "disconnected" };

export interface LocalEngineContextValue {
  status: LocalEngineStatus;
  dialogOpen: boolean;
  openDialog: () => void;
  closeDialog: () => void;
  pingInfo: {
    ramGB: number;
    dockerRunning: boolean;
    runningApps: LocalEngineApp[];
  };
  toolStates: Record<string, ToolRunState>;
  authError: string | null;
  pairingBusy: boolean;
  runTool: (tool: { slug: string; name: string }) => Promise<void>;
  runExperience: RunExperience | null;
  dismissRunExperience: () => void;
  stopTool: (toolId: string) => Promise<void>;
  pairWithToken: (token: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  disconnect: () => void;
}

const LocalEngineContext = createContext<LocalEngineContextValue | null>(null);

export function useLocalEngine(): LocalEngineContextValue {
  const value = useContext(LocalEngineContext);
  if (!value) {
    throw new Error("useLocalEngine must be used inside LocalEngineProvider");
  }
  return value;
}

async function probeEngine(candidate: string | null): Promise<ProbeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = {};
    if (candidate) headers["X-OssVault-Token"] = candidate;
    const res = await fetch(`${LOCAL_ENGINE_URL}/ping`, {
      method: "GET",
      headers,
      signal: controller.signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (res.status === 401) return { kind: "unpaired" };
    if (!res.ok) return { kind: "disconnected" };
    const data = (await res.json()) as LocalEnginePing;
    if (!data || data.status !== "ok") return { kind: "disconnected" };
    return { kind: "ok", data };
  } catch {
    return { kind: "disconnected" };
  } finally {
    clearTimeout(timeout);
  }
}

export function LocalEngineProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LocalEngineStatus>("checking");
  const statusRef = useRef<LocalEngineStatus>("checking");
  const setEngineStatus = useCallback((next: LocalEngineStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pingInfo, setPingInfo] = useState<{
    ramGB: number;
    dockerRunning: boolean;
    runningApps: LocalEngineApp[];
  }>({ ramGB: 0, dockerRunning: false, runningApps: [] });
  const [toolStates, setToolStates] = useState<
    Record<string, ToolRunState>
  >({});
  const [runExperience, setRunExperience] = useState<RunExperience | null>(
    null
  );
  const dismissRunExperience = useCallback(() => {
    setRunExperience(null);
  }, []);

  const tokenRef = useRef<string | null>(null);
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const [tokenLoaded, setTokenLoaded] = useState(false);
  const fromPairLinkRef = useRef(false);
  const pollInFlightRef = useRef(false);
  const activeRunsRef = useRef<Set<string>>(new Set());
  const stoppingRef = useRef<Set<string>>(new Set());

  const openDialog = useCallback(() => setDialogOpen(true), []);
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const reconcileApps = useCallback((apps: LocalEngineApp[]) => {
    setToolStates((prev) => {
      const live = new Map(apps.map((app) => [app.toolId, app]));
      const next: Record<string, ToolRunState> = {};
      let changed = false;

      for (const [slug, state] of Object.entries(prev)) {
        if (live.has(slug)) continue;
        if (state.status === "running" || state.status === "stopping") {
          changed = true;
          continue;
        }
        next[slug] = state;
      }

      for (const [slug, app] of live) {
        const existing = prev[slug];
        if (
          existing?.status === "running" &&
          existing.app?.url === app.url &&
          existing.app?.port === app.port
        ) {
          next[slug] = existing;
          continue;
        }
        if (existing?.status === "stopping") {
          next[slug] = existing;
          continue;
        }
        if (existing?.status !== "running") changed = true;
        next[slug] = {
          ...existing,
          status: "running",
          app,
          log: `Running at ${app.url}`,
          error: undefined,
          name: app.name,
        };
      }

      if (!changed) {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(next);
        if (
          prevKeys.length === nextKeys.length &&
          nextKeys.every((key) => prev[key] === next[key])
        ) {
          return prev;
        }
      }
      return next;
    });
  }, []);

  const applyPingOk = useCallback(
    (data: LocalEnginePing) => {
      const runningApps = Array.isArray(data.runningApps)
        ? data.runningApps.filter(
            (app): app is LocalEngineApp =>
              Boolean(app) &&
              typeof app.toolId === "string" &&
              typeof app.name === "string" &&
              typeof app.url === "string" &&
              typeof app.port === "number"
          )
        : [];
      setPingInfo({
        ramGB: typeof data.ramGB === "number" ? data.ramGB : 0,
        dockerRunning: Boolean(data.dockerRunning),
        runningApps,
      });
      reconcileApps(runningApps);
      setAuthError(null);
      setEngineStatus("connected");
    },
    [reconcileApps, setEngineStatus]
  );

  const processProbeResult = useCallback(
    (result: ProbeResult) => {
      if (result.kind === "ok") {
        applyPingOk(result.data);
        fromPairLinkRef.current = false;
        return;
      }
      if (result.kind === "unpaired") {
        if (tokenRef.current) {
          tokenRef.current = null;
          writeStoredToken(null);
          setAuthError(
            "The pairing token is no longer valid. Start `npx ossvault serve` again and paste the new token."
          );
        }
        if (fromPairLinkRef.current) {
          fromPairLinkRef.current = false;
          setDialogOpen(true);
        }
        setEngineStatus("unpaired");
        return;
      }
      if (fromPairLinkRef.current) {
        fromPairLinkRef.current = false;
        setDialogOpen(true);
      }
      setEngineStatus("disconnected");
    },
    [applyPingOk, setEngineStatus]
  );

  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(SYNC_CHANNEL);
      syncChannelRef.current = channel;
      channel.onmessage = (event: MessageEvent) => {
        const message = event.data as { type?: string; token?: string } | null;
        if (!message) return;
        if (
          message.type === "paired" &&
          typeof message.token === "string" &&
          PAIRING_TOKEN_PATTERN.test(message.token)
        ) {
          tokenRef.current = message.token;
          try {
            writeStoredToken(message.token);
          } catch {
            // Storage can be unavailable in strict privacy modes.
          }
          setAuthError(null);
          setDialogOpen(false);
          setEngineStatus("checking");
          void probeEngine(message.token).then(processProbeResult);
        } else if (message.type === "disconnect") {
          tokenRef.current = null;
          try {
            writeStoredToken(null);
          } catch {
            // Storage can be unavailable in strict privacy modes.
          }
          setAuthError(null);
          if (statusRef.current === "connected") setEngineStatus("unpaired");
        }
      };
    }

    let initial: string | null = null;
    try {
      if (hasPairHash(window.location.hash)) {
        fromPairLinkRef.current = true;
        const hashToken = parsePairTokenFromHash(window.location.hash);
        if (hashToken) {
          initial = hashToken;
          writeStoredToken(hashToken);
          try {
            syncChannelRef.current?.postMessage({
              type: "paired",
              token: hashToken,
            });
          } catch {
            // Ignore cross-tab sync failures.
          }
        }
        clearPairHashFromUrl();
      } else {
        initial = readStoredToken();
      }
    } catch {
      initial = null;
    }
    tokenRef.current = initial;
    setTokenLoaded(true);

    return () => {
      if (syncChannelRef.current) {
        syncChannelRef.current.onmessage = null;
        syncChannelRef.current.close();
        syncChannelRef.current = null;
      }
    };
  }, [processProbeResult, setEngineStatus]);

  useEffect(() => {
    if (!tokenLoaded) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (pollInFlightRef.current) return;
      pollInFlightRef.current = true;
      const result = await probeEngine(tokenRef.current);
      pollInFlightRef.current = false;
      if (cancelled) return;
      processProbeResult(result);
      if (!cancelled) {
        timer = setTimeout(tick, PING_INTERVAL_MS);
      }
    };

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [tokenLoaded, processProbeResult]);

  const refresh = useCallback(async () => {
    if (statusRef.current !== "connected") setEngineStatus("checking");
    const result = await probeEngine(tokenRef.current);
    processProbeResult(result);
  }, [processProbeResult, setEngineStatus]);

  const pairWithToken = useCallback(
    async (rawToken: string): Promise<boolean> => {
      const candidate = rawToken.trim();
      if (!PAIRING_TOKEN_PATTERN.test(candidate)) {
        setAuthError(
          "Paste the full pairing token printed by `npx ossvault serve`."
        );
        return false;
      }
      setPairingBusy(true);
      setAuthError(null);
      const result = await probeEngine(candidate);
      setPairingBusy(false);
      if (result.kind === "ok") {
        tokenRef.current = candidate;
        writeStoredToken(candidate);
        fromPairLinkRef.current = false;
        applyPingOk(result.data);
        try {
          syncChannelRef.current?.postMessage({
            type: "paired",
            token: candidate,
          });
        } catch {
          // Ignore cross-tab sync failures.
        }
        return true;
      }
      if (result.kind === "unpaired") {
        setEngineStatus("unpaired");
        setAuthError(
          "That pairing token was not accepted. Copy the latest token from the terminal running `npx ossvault serve`."
        );
        return false;
      }
      setEngineStatus("disconnected");
      setAuthError(
        "Could not reach the local engine on localhost:4545. Is `npx ossvault serve` still running?"
      );
      return false;
    },
    [applyPingOk, setEngineStatus]
  );

  const disconnect = useCallback(() => {
    tokenRef.current = null;
    writeStoredToken(null);
    setAuthError(null);
    fromPairLinkRef.current = false;
    try {
      syncChannelRef.current?.postMessage({ type: "disconnect" });
    } catch {
      // Ignore cross-tab sync failures.
    }
    if (statusRef.current === "connected") setEngineStatus("unpaired");
  }, [setEngineStatus]);

  const runTool = useCallback(
    async (tool: { slug: string; name: string }) => {
      const slug = tool.slug;
      if (!slug || activeRunsRef.current.has(slug)) return;
      const current = toolStates[slug];
      if (
        current?.status === "starting" ||
        current?.status === "running" ||
        current?.status === "stopping"
      ) {
        return;
      }
      const token = tokenRef.current;
      if (statusRef.current !== "connected" || !token) {
        setDialogOpen(true);
        return;
      }

      const startedAt = Date.now();
      let popup: Window | null = null;
      try {
        popup = window.open("", "_blank");
        if (popup) {
          popup.document.open();
          popup.document.write(buildRunTabHtml({ slug, name: tool.name }));
          popup.document.close();
          try {
            popup.opener = null;
          } catch {
            // Ignore opener clearing failures.
          }
        }
      } catch {
        popup = null;
      }

      const popupOpened = popup !== null;
      const popupBlocked = !popupOpened;
      let popupUsable = popupOpened;

      type PopupRunPayload = {
        type: "status" | "log" | "done" | "error";
        phase?: RunPhase;
        progress?: number;
        message?: string;
        url?: string;
        port?: number;
        name?: string;
      };
      const pushToPopup = (payload: PopupRunPayload) => {
        if (!popup || !popupUsable || popup.closed) return;
        try {
          const popupWindow = popup as Window & {
            __ossvaultRun?: (event: PopupRunPayload) => void;
          };
          if (typeof popupWindow.__ossvaultRun === "function") {
            popupWindow.__ossvaultRun(payload);
            return;
          }
        } catch {
          // Fall through to postMessage.
        }
        try {
          popup.postMessage({ __ossvaultRun: payload }, "*");
        } catch {
          popupUsable = false;
        }
      };

      let phase: RunPhase = "prepare";
      let progress = 8;
      let phaseLogCount = 0;
      let streamLogs: string[] = [
        `$ npx ossvault run ${slug}`,
        `→ booting ${tool.name} locally with Docker`,
      ];

      const syncExperience = (patch: Partial<RunExperience>) => {
        setRunExperience((prev) => {
          if (!prev || prev.slug !== slug || prev.startedAt !== startedAt) {
            return prev;
          }
          return { ...prev, ...patch, logs: streamLogs };
        });
      };

      const addExperienceLog = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        streamLogs = [...streamLogs, trimmed].slice(-140);
      };

      const progressFor = (phaseNow: RunPhase, logCount: number): number => {
        if (phaseNow === "prepare") return Math.min(26, 10 + logCount * 2);
        if (phaseNow === "pull") return Math.min(74, 34 + logCount * 1.7);
        if (phaseNow === "wait") return Math.min(94, 78 + logCount * 1.3);
        return 100;
      };

      const switchPhase = (next: RunPhase, message?: string) => {
        if (next !== phase) {
          phase = next;
          phaseLogCount = 0;
        }
        progress = Math.max(progress, progressFor(phase, phaseLogCount));
        if (message) addExperienceLog(message);
        syncExperience({ phase, progress });
        pushToPopup({
          type: "status",
          phase,
          progress,
          message,
        });
      };

      activeRunsRef.current.add(slug);
      setRunExperience({
        slug,
        name: tool.name,
        status: "starting",
        phase,
        progress,
        logs: streamLogs,
        startedAt,
        popupBlocked,
        popupOpened,
      });
      setToolStates((prev) => ({
        ...prev,
        [slug]: {
          status: "starting",
          name: tool.name,
          log: `Preparing ${tool.name} on localhost…`,
        },
      }));

      try {
        const res = await fetch(`${LOCAL_ENGINE_URL}/run`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-OssVault-Token": token,
          },
          body: JSON.stringify({ toolId: slug }),
          cache: "no-store",
          credentials: "omit",
        });

        if (!res.ok) {
          let message = `Local engine request failed (${res.status}).`;
          try {
            const text = await res.text();
            if (text) {
              try {
                const parsed = JSON.parse(text) as {
                  message?: string;
                  error?: string;
                };
                message = parsed.message || parsed.error || message;
              } catch {
                message = text.slice(0, 240);
              }
            }
          } catch {
            // Keep the status-code message.
          }
          if (res.status === 401) {
            tokenRef.current = null;
            writeStoredToken(null);
            setEngineStatus("unpaired");
            setAuthError(
              "The pairing token is no longer valid. Start `npx ossvault serve` again and paste the new token."
            );
            setDialogOpen(true);
            message =
              "Pair the local engine with your terminal token to run this tool.";
          }
          throw new Error(message);
        }

        if (!res.body) {
          throw new Error("Local engine returned an empty response.");
        }

        let app: LocalEngineApp | null = null;
        let streamError: string | null = null;
        const handleEvent = (event: LocalEngineRunEvent) => {
          if (event.type === "status" || event.type === "log") {
            const message =
              typeof event.message === "string" ? event.message.trim() : "";
            if (event.type === "status") {
              const nextPhase: RunPhase =
                event.phase === "pull" ||
                event.phase === "wait" ||
                event.phase === "running" ||
                event.phase === "prepare"
                  ? event.phase
                  : phase;
              switchPhase(nextPhase, message || undefined);
            } else if (message) {
              phaseLogCount += 1;
              progress = Math.max(progress, progressFor(phase, phaseLogCount));
              addExperienceLog(message);
              syncExperience({ progress });
              pushToPopup({
                type: "log",
                phase,
                progress,
                message,
              });
            }
            if (message) {
              setToolStates((prev) => {
                const cur = prev[slug];
                if (!cur || cur.status !== "starting") return prev;
                return { ...prev, [slug]: { ...cur, log: message } };
              });
            }
            return;
          }
          if (event.type === "error") {
            streamError =
              typeof event.message === "string" && event.message.trim()
                ? event.message.trim()
                : "Could not start the tool.";
            return;
          }
          if (event.type === "done") {
            const fallbackUrl =
              typeof event.url === "string"
                ? event.url
                : typeof event.port === "number"
                  ? `http://localhost:${event.port}`
                  : "";
            const doneApp: LocalEngineApp | null =
              event.app && event.app.url
                ? event.app
                : fallbackUrl
                  ? {
                      toolId: slug,
                      name: event.name || tool.name,
                      port: typeof event.port === "number" ? event.port : 0,
                      url: fallbackUrl,
                      startedAt: new Date().toISOString(),
                    }
                  : null;
            if (!doneApp) {
              streamError = "Local engine finished without an app URL.";
              return;
            }
            app = doneApp;
            progress = 100;
            phase = "running";
            addExperienceLog(`✓ ${doneApp.name} is live at ${doneApp.url}`);
            setToolStates((prev) => ({
              ...prev,
              [slug]: {
                status: "running",
                app: doneApp,
                name: doneApp.name,
                log: `Running at ${doneApp.url}`,
              },
            }));
            syncExperience({
              status: "success",
              phase: "running",
              progress: 100,
              url: doneApp.url,
              port: doneApp.port,
            });
            pushToPopup({
              type: "done",
              name: doneApp.name,
              url: doneApp.url,
              port: doneApp.port,
              progress: 100,
              phase: "running",
            });
          }
        };

        await readNdjsonStream(res.body, handleEvent);

        if (!app) {
          throw new Error(
            streamError || "Local engine stopped before the app became ready."
          );
        }
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Could not start the tool on your laptop.";
        addExperienceLog(`✗ ${message}`);
        setToolStates((prev) => ({
          ...prev,
          [slug]: {
            status: "error",
            name: tool.name,
            error: message,
          },
        }));
        syncExperience({
          status: "error",
          error: message,
          progress: Math.max(progress, 8),
        });
        pushToPopup({
          type: "error",
          message,
          progress: Math.max(progress, 8),
          phase,
        });
      } finally {
        activeRunsRef.current.delete(slug);
      }
    },
    [setEngineStatus, toolStates]
  );

  const stopTool = useCallback(
    async (toolId: string) => {
      if (!toolId || stoppingRef.current.has(toolId)) return;
      const token = tokenRef.current;
      if (!token) {
        setDialogOpen(true);
        return;
      }
      stoppingRef.current.add(toolId);
      setToolStates((prev) => {
        const cur = prev[toolId];
        if (!cur) return prev;
        return {
          ...prev,
          [toolId]: { ...cur, status: "stopping", log: "Stopping…" },
        };
      });
      try {
        const res = await fetch(`${LOCAL_ENGINE_URL}/stop`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-OssVault-Token": token,
          },
          body: JSON.stringify({ toolId }),
          cache: "no-store",
          credentials: "omit",
        });
        let payload: { message?: string; error?: string } | null = null;
        try {
          payload = (await res.json()) as { message?: string; error?: string };
        } catch {
          payload = null;
        }
        if (!res.ok) {
          throw new Error(
            payload?.message ||
              payload?.error ||
              `Could not stop the tool (${res.status}).`
          );
        }
        setToolStates((prev) => {
          const next = { ...prev };
          delete next[toolId];
          return next;
        });
        setPingInfo((prev) => ({
          ...prev,
          runningApps: prev.runningApps.filter((app) => app.toolId !== toolId),
        }));
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Could not stop the tool.";
        setToolStates((prev) => {
          const cur = prev[toolId];
          if (!cur) {
            return { ...prev, [toolId]: { status: "error", error: message } };
          }
          if (cur.app) {
            return { ...prev, [toolId]: { ...cur, status: "running", error: message } };
          }
          return { ...prev, [toolId]: { ...cur, status: "error", error: message } };
        });
      } finally {
        stoppingRef.current.delete(toolId);
      }
    },
    []
  );

  const contextValue = useMemo<LocalEngineContextValue>(
    () => ({
      status,
      dialogOpen,
      openDialog,
      closeDialog,
      pingInfo,
      toolStates,
      authError,
      pairingBusy,
      runTool,
      runExperience,
      dismissRunExperience,
      stopTool,
      pairWithToken,
      refresh,
      disconnect,
    }),
    [
      status,
      dialogOpen,
      openDialog,
      closeDialog,
      pingInfo,
      toolStates,
      authError,
      pairingBusy,
      runTool,
      runExperience,
      dismissRunExperience,
      stopTool,
      pairWithToken,
      refresh,
      disconnect,
    ]
  );

  return (
    <LocalEngineContext.Provider value={contextValue}>
      {children}
      <LocalEngineNotice />
      {dialogOpen && (
        <LocalEngineDialog
          status={status}
          pingInfo={pingInfo}
          toolStates={toolStates}
          authError={authError}
          pairingBusy={pairingBusy}
          onClose={closeDialog}
          onPair={pairWithToken}
          onRefresh={refresh}
          onStop={stopTool}
          onDisconnect={disconnect}
        />
      )}
      <RunInBrowserOverlay
        session={runExperience}
        onClose={dismissRunExperience}
        onRetry={(tool) => void runTool(tool)}
      />
    </LocalEngineContext.Provider>
  );
}
