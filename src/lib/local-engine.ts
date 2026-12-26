export const LOCAL_ENGINE_URL =
  process.env.NEXT_PUBLIC_LOCAL_ENGINE_URL ?? "http://localhost:4545";

export const LOCAL_ENGINE_COMMAND = "npx ossvault serve";

export const ENGINE_TOKEN_STORAGE_KEY = "ossvault.localEngine.token";

export const PAIRING_TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,256}$/;

export type LocalEngineStatus =
  | "checking"
  | "connected"
  | "unpaired"
  | "disconnected";

export interface LocalEngineApp {
  toolId: string;
  name: string;
  port: number;
  url: string;
  startedAt: string;
}

export interface LocalEnginePing {
  status: "ok";
  ramGB: number;
  dockerRunning: boolean;
  runningApps: LocalEngineApp[];
}

export type ToolRunStatus =
  | "idle"
  | "starting"
  | "running"
  | "stopping"
  | "error";

export interface ToolRunState {
  status: ToolRunStatus;
  app?: LocalEngineApp;
  log?: string;
  error?: string;
  name?: string;
}

export type RunPhase = "prepare" | "pull" | "wait" | "running";

export interface RunExperience {
  slug: string;
  name: string;
  status: "starting" | "success" | "error";
  phase: RunPhase;
  progress: number;
  logs: string[];
  startedAt: number;
  url?: string;
  port?: number;
  error?: string;
  popupBlocked: boolean;
  popupOpened: boolean;
}

export type LocalEngineRunEvent =
  | { type: "status"; phase?: string; message?: string }
  | { type: "log"; message?: string }
  | {
      type: "done";
      toolId?: string;
      name?: string;
      port?: number;
      url?: string;
      app?: LocalEngineApp;
    }
  | { type: "error"; message?: string };

export function parsePairTokenFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const token = params.get("pair")?.trim();
  return token && PAIRING_TOKEN_PATTERN.test(token) ? token : null;
}

export function hasPairHash(hash: string): boolean {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return false;
  return raw === "pair" || raw.startsWith("pair=") || raw.includes("&pair=");
}

export function clearPairHashFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (!hasPairHash(url.hash)) return;
    url.hash = "";
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  } catch {
    // Ignore history failures; pairing still works for this load.
  }
}

export function readStoredToken(): string | null {
  try {
    const token = window.sessionStorage
      .getItem(ENGINE_TOKEN_STORAGE_KEY)
      ?.trim();
    return token && PAIRING_TOKEN_PATTERN.test(token) ? token : null;
  } catch {
    return null;
  }
}

export function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(ENGINE_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(ENGINE_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Private mode or blocked storage; keep the in-memory token only.
  }
}

export async function readNdjsonStream(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: LocalEngineRunEvent) => void
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const flushLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as LocalEngineRunEvent;
      if (parsed && typeof parsed === "object" && "type" in parsed) {
        onEvent(parsed);
      }
    } catch {
      // Ignore malformed progress lines; the final error still surfaces.
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        flushLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) flushLine(buffer);
  } finally {
    reader.releaseLock();
  }
}
