import { spawn, execFile } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { createServer as createNetServer, connect } from "node:net";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import pc from "picocolors";
import { loadCatalog } from "./catalog.js";
import { generateStackBundle } from "./compose.js";
import { detectDocker, detectHardware, type DockerInfo } from "./hardware.js";
import { dockerEnv } from "./docker-env.js";
import {
  code,
  errorMessage,
  errorText,
  heading,
  label,
  successText,
} from "./format.js";
import type { CliTool } from "./types.js";
import type { Flags } from "./commands.js";

const execFileAsync = promisify(execFile);

const DEFAULT_PORT = 4545;
const ALLOWED_ORIGINS = new Set([
  "https://ossvault.xyz",
  "http://localhost:3000",
]);
const RUN_ROOT = process.env.OSSVAULT_RUN_DIR?.trim()
  ? resolve(process.env.OSSVAULT_RUN_DIR.trim())
  : join(homedir(), ".ossvault", "run");
const STATE_FILE = join(RUN_ROOT, "state.json");
const TOOL_ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const MAX_BODY_BYTES = 16 * 1024;
const READY_TIMEOUT_MS = 90_000;

interface RunningApp {
  toolId: string;
  name: string;
  port: number;
  url: string;
  startedAt: string;
}

interface ComposeContainer {
  Name: string;
  Service: string;
  State: string;
  Health?: string;
  ExitCode?: number;
}

function hasFlag(flags: Flags, name: string): boolean {
  return flags[name] !== undefined;
}

function flagValue(flags: Flags, name: string): string | undefined {
  const value = flags[name];
  return typeof value === "string" ? value : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripAnsi(value: string): string {
  return value
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

function shortLine(value: string): string {
  const clean = stripAnsi(value).replace(/\s+/g, " ").trim();
  return clean.length > 400 ? `${clean.slice(0, 397)}...` : clean;
}

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function loadPersistedApps(): Map<string, RunningApp> {
  const apps = new Map<string, RunningApp>();
  try {
    const raw = JSON.parse(readFileSync(STATE_FILE, "utf8")) as unknown;
    if (!Array.isArray(raw)) return apps;
    for (const item of raw) {
      if (!isRecord(item)) continue;
      const { toolId, name, port, url, startedAt } = item;
      if (
        typeof toolId !== "string" ||
        !TOOL_ID_RE.test(toolId) ||
        typeof name !== "string" ||
        typeof port !== "number" ||
        typeof url !== "string" ||
        typeof startedAt !== "string"
      ) {
        continue;
      }
      apps.set(toolId, { toolId, name, port, url, startedAt });
    }
  } catch {
    // No persisted state yet (or it is unreadable) is fine.
  }
  return apps;
}

function persistApps(apps: Map<string, RunningApp>): void {
  try {
    mkdirSync(RUN_ROOT, { recursive: true });
    const tmp = `${STATE_FILE}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify([...apps.values()], null, 2), "utf8");
    renameSync(tmp, STATE_FILE);
  } catch {
    // Running apps still work when state persistence fails.
  }
}

function projectName(toolId: string): string {
  return `ossvault-run-${toolId}`;
}

function runtimeDir(toolId: string): string | null {
  if (!TOOL_ID_RE.test(toolId)) return null;
  const dir = resolve(RUN_ROOT, toolId);
  const rel = relative(RUN_ROOT, dir);
  if (!rel || rel.startsWith("..") || rel.includes("..")) return null;
  if (!dir.startsWith(resolve(RUN_ROOT))) return null;
  return dir;
}

function validateSnippet(tool: CliTool): string | null {
  const snippet = tool.dockerServiceSnippet;
  if (!snippet || !snippet.trim()) {
    return `${tool.name} is a desktop/CLI app and has no one-click Docker service. Use its install command instead.`;
  }
  const blocked: Array<[RegExp, string]> = [
    [/\/var\/run\/docker\.sock/i, "Docker socket access"],
    [/^\s*privileged:\s*true\b/im, "privileged mode"],
    [/^\s*network_mode:\s*["']?host\b/im, "host networking"],
    [/^\s*build:\b/im, "local build steps"],
    [/^\s*devices:\b/im, "host devices"],
    [/^\s*cap_add:\b/im, "extra Linux capabilities"],
    [/^\s*env_file:\b/im, "host env files"],
    [/^\s*extends:\b/im, "compose extends"],
    [/^\s*(pid|ipc|uts|userns_mode):\s*["']?host\b/im, "shared host namespaces"],
    [/^\s*(secrets|configs):\b/im, "host secrets or configs"],
  ];
  for (const [pattern, reason] of blocked) {
    if (pattern.test(snippet)) {
      return `${tool.name} needs ${reason}, which is disabled for 1-click local runs. Use "npx ossvault pull ${tool.slug}" for the full stack instead.`;
    }
  }
  if (!/^\s{2}[A-Za-z0-9_.-]+:\s*$/m.test(snippet)) {
    return `${tool.name} has an invalid Docker Compose snippet in the catalog.`;
  }
  return null;
}

function portFree(port: number): Promise<boolean> {
  return new Promise((resolvePort) => {
    const server = createNetServer();
    let settled = false;
    const finish = (free: boolean) => {
      if (settled) return;
      settled = true;
      resolvePort(free);
    };
    server.once("error", () => finish(false));
    server.once("listening", () => {
      server.close(() => finish(true));
    });
    try {
      server.listen({ port, host: "0.0.0.0", exclusive: true });
    } catch {
      finish(false);
    }
  });
}

function tcpOpen(
  port: number,
  timeoutMs = 600,
  host = "127.0.0.1"
): Promise<boolean> {
  return new Promise((resolvePort) => {
    const socket = connect({ host, port });
    let settled = false;
    const finish = (open: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePort(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function allocatePorts(
  compose: string,
  preferredPort: number | undefined
): Promise<{
  compose: string;
  port: number;
  mapped: Map<number, number>;
}> {
  const oldPorts: number[] = [];
  for (const match of compose.matchAll(
    /^[ \t]*-[ \t]*"?(\d+):\d+(?:\/[a-z]+)?"?[ \t]*$/gm
  )) {
    const port = Number(match[1]);
    if (Number.isInteger(port) && port > 0 && port <= 65535 && !oldPorts.includes(port)) {
      oldPorts.push(port);
    }
  }

  const used = new Set<number>();
  const mapping = new Map<number, number>();
  const freeCache = new Map<number, boolean>();
  const check = async (port: number): Promise<boolean> => {
    if (!freeCache.has(port)) {
      const free =
        (await portFree(port)) &&
        !(await tcpOpen(port)) &&
        !(await tcpOpen(port, 600, "::1"));
      freeCache.set(port, free);
    }
    return freeCache.get(port) === true;
  };

  for (const port of oldPorts) {
    if (!used.has(port) && (await check(port))) {
      mapping.set(port, port);
      used.add(port);
    }
  }

  for (const port of oldPorts) {
    if (mapping.has(port)) continue;
    let candidate = port + 1;
    while (candidate <= 65535) {
      if (!used.has(candidate) && (await check(candidate))) break;
      candidate += 1;
    }
    if (candidate > 65535) {
      throw new Error("No free local port is available.");
    }
    mapping.set(port, candidate);
    used.add(candidate);
  }

  if (mapping.size === 0 && preferredPort) {
    let candidate = preferredPort;
    while (candidate <= 65535 && used.has(candidate)) candidate += 1;
    if (candidate <= 65535 && (await check(candidate))) {
      mapping.set(preferredPort, candidate);
    }
  }

  let rewritten = compose;
  if (mapping.size > 0) {
    rewritten = rewritten.replace(
      /^([ \t]*-[ \t]*"?)(\d+)(:\d+(?:\/[a-z]+)?"?[ \t]*)$/gm,
      (full, pre: string, host: string, rest: string) => {
        const next = mapping.get(Number(host));
        return next === undefined ? full : `${pre}${next}${rest}`;
      }
    );
    for (const [oldPort, newPort] of mapping) {
      if (oldPort === newPort) continue;
      rewritten = rewritten
        .replaceAll(`localhost:${oldPort}`, `localhost:${newPort}`)
        .replaceAll(`127.0.0.1:${oldPort}`, `127.0.0.1:${newPort}`);
    }
  }

  const primary =
    (preferredPort ? mapping.get(preferredPort) : undefined) ??
    oldPorts.map((port) => mapping.get(port)).find((port) => port !== undefined) ??
    preferredPort;
  if (!primary) {
    throw new Error("This tool does not expose a local port.");
  }

  return { compose: rewritten, port: primary, mapped: mapping };
}

async function composePs(
  cwd: string,
  project: string
): Promise<{ ok: boolean; rows: ComposeContainer[] }> {
  try {
    const { stdout } = await execFileAsync(
      "docker",
      ["compose", "-p", project, "ps", "-a", "--format", "json"],
      { cwd, timeout: 10_000, windowsHide: true, env: dockerEnv() }
    );
    const rows: ComposeContainer[] = [];
    const trimmed = stdout.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (isRecord(item) && typeof item.Name === "string") {
              rows.push(item as unknown as ComposeContainer);
            }
          }
        }
      } catch {
        // Fall through to line parsing.
      }
    }
    if (rows.length === 0) {
      for (const line of trimmed.split("\n")) {
        const part = line.trim();
        if (!part.startsWith("{")) continue;
        try {
          const row = JSON.parse(part) as ComposeContainer;
          if (row.Name) rows.push(row);
        } catch {
          // Ignore malformed lines.
        }
      }
    }
    return { ok: true, rows };
  } catch {
    return { ok: false, rows: [] };
  }
}

function isAppLive(rows: ComposeContainer[]): boolean {
  return rows.some(
    (row) => row.State === "running" || row.State === "restarting"
  );
}

function runComposeStream(
  args: string[],
  cwd: string,
  onLine: (line: string) => void
): Promise<number> {
  return new Promise((resolveCode) => {
    const child = spawn("docker", args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      env: dockerEnv(),
    });
    let settled = false;
    const finish = (codeValue: number) => {
      if (settled) return;
      settled = true;
      resolveCode(codeValue);
    };

    const attach = (stream: NodeJS.ReadableStream | null, which: string) => {
      if (!stream) return;
      let buffer = "";
      const flush = (final: boolean) => {
        const parts = buffer.split(/\r\n|\n|\r/);
        const rest = final ? "" : (parts.pop() ?? "");
        for (const part of parts) {
          const line = shortLine(part);
          if (line) onLine(which === "err" ? line : line);
        }
        buffer = rest;
      };
      stream.on("data", (chunk: Buffer | string) => {
        buffer += chunk.toString();
        if (buffer.length > 16_000) buffer = buffer.slice(-16_000);
        flush(false);
      });
      stream.on("end", () => flush(true));
    };

    attach(child.stdout, "out");
    attach(child.stderr, "err");
    child.on("error", (err) => {
      onLine(`docker error: ${err.message}`);
      finish(1);
    });
    child.on("close", (codeValue) => finish(codeValue ?? 1));
  });
}

async function ensureDockerReady(onLog: (line: string) => void): Promise<DockerInfo> {
  let docker = await detectDocker();
  if (!docker.installed || docker.running) return docker;
  if (process.platform !== "darwin") return docker;

  onLog("Docker Desktop is not running - starting it...");
  try {
    await execFileAsync("open", ["-a", "Docker"], { timeout: 5000 });
  } catch {
    return docker;
  }
  for (let attempt = 0; attempt < 45; attempt += 1) {
    await sleep(2000);
    docker = await detectDocker();
    if (docker.running) return docker;
    if (attempt % 5 === 4) onLog("Still waiting for Docker Desktop...");
  }
  return docker;
}

function openInBrowser(url: string): void {
  try {
    if (process.platform === "darwin") {
      const child = spawn("open", [url], { stdio: "ignore", detached: true });
      child.on("error", () => {});
      child.unref();
    } else if (process.platform === "win32") {
      const child = spawn("cmd", ["/c", "start", "", url], {
        stdio: "ignore",
        detached: true,
        windowsHide: true,
      });
      child.on("error", () => {});
      child.unref();
    } else {
      const child = spawn("xdg-open", [url], { stdio: "ignore", detached: true });
      child.on("error", () => {});
      child.unref();
    }
  } catch {
    // Opening the browser is best effort; the URL is printed in the terminal.
  }
}

export async function runServe(flags: Flags): Promise<void> {
  const rawPort = flagValue(flags, "port");
  const port = rawPort ? Number(rawPort) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error("--port must be an integer between 1024 and 65535.");
  }

  const siteRaw = (flagValue(flags, "site") ?? "https://ossvault.xyz").replace(
    /\/+$/,
    ""
  );
  if (!ALLOWED_ORIGINS.has(siteRaw)) {
    throw new Error(
      "--site must be https://ossvault.xyz or http://localhost:3000."
    );
  }

  const { catalog, source } = await loadCatalog({
    offline: hasFlag(flags, "offline"),
    refresh: hasFlag(flags, "refresh"),
  });
  let toolsBySlug = new Map<string, CliTool>(
    catalog.tools.map((tool) => [tool.slug, tool])
  );
  const refreshTools = async (): Promise<void> => {
    try {
      const refreshed = await loadCatalog({ refresh: true });
      toolsBySlug = new Map(
        refreshed.catalog.tools.map((tool) => [tool.slug, tool])
      );
    } catch {
      // Keep the current catalog if the refresh fails.
    }
  };
  const token = randomBytes(24).toString("base64url");
  const running = loadPersistedApps();
  const starting = new Set<string>();
  let lastReconcile = 0;
  let reconcileLock: Promise<void> | null = null;

  const reconcileRunningApps = async (force = false): Promise<void> => {
    if (running.size === 0) return;
    if (!force && Date.now() - lastReconcile < 3000) return;
    if (reconcileLock) return reconcileLock;
    lastReconcile = Date.now();
    reconcileLock = (async () => {
      let changed = false;
      const entries = [...running.entries()];
      const checks = await Promise.all(
        entries.map(async ([toolId, app]) => {
          const dir = runtimeDir(toolId);
          if (!dir || !existsSync(join(dir, "docker-compose.yml"))) {
            return { toolId, app, keep: false };
          }
          const result = await composePs(dir, projectName(toolId));
          if (!result.ok) return { toolId, app, keep: true };
          return { toolId, app, keep: isAppLive(result.rows) };
        })
      );
      for (const item of checks) {
        if (!item.keep && running.has(item.toolId)) {
          running.delete(item.toolId);
          changed = true;
        }
      }
      if (changed) persistApps(running);
      reconcileLock = null;
    })();
    try {
      await reconcileLock;
    } finally {
      reconcileLock = null;
    }
  };

  const applyCors = (req: IncomingMessage, res: ServerResponse): boolean => {
    const origin = req.headers.origin;
    if (origin !== undefined) {
      if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
        return false;
      }
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    return true;
  };

  const sendJson = (
    req: IncomingMessage,
    res: ServerResponse,
    status: number,
    body: unknown
  ): void => {
    applyCors(req, res);
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(body));
  };

  const sendError = (
    req: IncomingMessage,
    res: ServerResponse,
    status: number,
    message: string,
    codeName?: string
  ): void => {
    sendJson(req, res, status, codeName ? { error: message, code: codeName } : { error: message });
  };

  const readJsonBody = (req: IncomingMessage): Promise<Record<string, unknown>> => {
    return new Promise((resolveBody, rejectBody) => {
      const contentType = String(req.headers["content-type"] ?? "");
      if (!contentType.toLowerCase().startsWith("application/json")) {
        rejectBody(Object.assign(new Error("Send JSON with Content-Type: application/json."), { status: 415 }));
        return;
      }
      const declared = Number(req.headers["content-length"] ?? 0);
      if (declared > MAX_BODY_BYTES) {
        rejectBody(Object.assign(new Error("Request body is too large."), { status: 413 }));
        return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      let failed = false;
      req.on("data", (chunk: Buffer) => {
        if (failed) return;
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          failed = true;
          rejectBody(Object.assign(new Error("Request body is too large."), { status: 413 }));
          req.resume();
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (failed) return;
        try {
          const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
          if (!isRecord(parsed)) {
            rejectBody(Object.assign(new Error("Request body must be a JSON object."), { status: 400 }));
            return;
          }
          resolveBody(parsed);
        } catch {
          rejectBody(Object.assign(new Error("Request body is not valid JSON."), { status: 400 }));
        }
      });
      req.on("error", () => {
        if (failed) return;
        failed = true;
        rejectBody(Object.assign(new Error("Could not read the request body."), { status: 400 }));
      });
    });
  };

  const writeNdjson = (res: ServerResponse, event: Record<string, unknown>): void => {
    if (res.destroyed || res.writableEnded) return;
    try {
      res.write(`${JSON.stringify(event)}\n`);
    } catch {
      // Client disconnected; the background operation continues.
    }
  };

  const startNdjson = (req: IncomingMessage, res: ServerResponse): void => {
    applyCors(req, res);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
  };

  const handlePing = async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<void> => {
    const hardware = detectHardware();
    const docker = await detectDocker();
    let apps: RunningApp[] = [];
    if (docker.running) {
      await reconcileRunningApps();
      apps = [...running.values()];
    }
    sendJson(req, res, 200, {
      status: "ok",
      ramGB: Math.round(hardware.totalRamGb),
      dockerRunning: docker.running,
      runningApps: apps,
    });
  };

  const handleRun = async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<void> => {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const status = (err as { status?: number }).status ?? 400;
      sendError(req, res, status, errorMessage(err));
      return;
    }

    const toolId = typeof body.toolId === "string" ? body.toolId.trim() : "";
    if (!TOOL_ID_RE.test(toolId)) {
      sendError(req, res, 400, "Provide a valid toolId from the OssVault catalog.");
      return;
    }
    let tool = toolsBySlug.get(toolId);
    if (!tool) {
      await refreshTools();
      tool = toolsBySlug.get(toolId);
    }
    if (!tool) {
      sendError(req, res, 404, `Unknown tool "${toolId}". Refresh the catalog and try again.`);
      return;
    }
    const invalid = validateSnippet(tool);
    if (invalid) {
      sendError(req, res, 400, invalid);
      return;
    }
    if (starting.has(toolId)) {
      sendError(req, res, 409, `${tool.name} is already starting.`);
      return;
    }

    const existing = running.get(toolId);
    if (existing) {
      const dir = runtimeDir(toolId);
      if (dir && existsSync(join(dir, "docker-compose.yml"))) {
        const ps = await composePs(dir, projectName(toolId));
        if (ps.ok && isAppLive(ps.rows)) {
          startNdjson(req, res);
          writeNdjson(res, { type: "status", phase: "running", message: `${tool.name} is already running.` });
          writeNdjson(res, {
            type: "done",
            toolId,
            name: tool.name,
            port: existing.port,
            url: existing.url,
            app: existing,
          });
          res.end();
          return;
        }
      }
      if (dir && existsSync(join(dir, "docker-compose.yml"))) {
        // Stale entry: the container may still be stopped; let compose up reuse it.
      } else {
        running.delete(toolId);
        persistApps(running);
      }
    }

    const dir = runtimeDir(toolId);
    if (!dir) {
      sendError(req, res, 400, "Invalid tool id.");
      return;
    }

    starting.add(toolId);
    let project: string;
    let composeText: string;
    let envExample: string;
    let readme: string;
    let primaryPort: number;
    try {
      const bundle = generateStackBundle([tool], {
        annualSavingsInr: tool.estimatedSavingsInr || 0,
      });
      if (bundle.includedCount === 0) {
        throw new Error(`${tool.name} has no Docker service in the catalog.`);
      }
      const isolated = bundle.dockerCompose.replace(
        /^\s*container_name:.*\r?\n/gm,
        ""
      );
      const allocated = await allocatePorts(isolated, tool.dockerPort);
      composeText = allocated.compose;
      primaryPort = allocated.port;
      envExample = bundle.envExample;
      readme = bundle.readme;
      project = projectName(toolId);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "docker-compose.yml"), composeText, "utf8");
      writeFileSync(join(dir, ".env.example"), envExample, "utf8");
      writeFileSync(join(dir, "README.md"), readme, "utf8");
      if (!existsSync(join(dir, ".env"))) {
        writeFileSync(join(dir, ".env"), envExample, "utf8");
      }
    } catch (err) {
      starting.delete(toolId);
      sendError(req, res, 500, errorMessage(err));
      return;
    }

    startNdjson(req, res);
    const url = `http://localhost:${primaryPort}`;
    writeNdjson(res, {
      type: "status",
      phase: "prepare",
      message: `Preparing ${tool.name} on localhost:${primaryPort}...`,
    });

    let dockerReady = false;
    try {
      const docker = await detectDocker();
      if (!docker.installed) {
        throw new Error("Docker is not installed. Install Docker Desktop (macOS/Windows) or Docker Engine (Linux), then retry.");
      }
      if (!docker.compose) {
        throw new Error("Docker Compose plugin is missing. Update Docker Desktop or install the compose plugin.");
      }
      const readyDocker = await ensureDockerReady((line) =>
        writeNdjson(res, { type: "log", message: line })
      );
      if (!readyDocker.running) {
        throw new Error("Docker daemon is not running. Start Docker Desktop / Docker Engine and try again.");
      }
      dockerReady = true;

      writeNdjson(res, {
        type: "status",
        phase: "pull",
        message: `Pulling and starting ${tool.name}...`,
      });
      const upCode = await runComposeStream(
        ["compose", "-p", project, "up", "-d", "--remove-orphans"],
        dir,
        (line) => writeNdjson(res, { type: "log", message: line })
      );
      if (upCode !== 0) {
        throw new Error(`docker compose exited with code ${upCode}.`);
      }

      writeNdjson(res, {
        type: "status",
        phase: "wait",
        message: `Waiting for ${tool.name} to become ready...`,
      });
      const deadline = Date.now() + READY_TIMEOUT_MS;
      let lastRows: ComposeContainer[] = [];
      let ready = false;
      let failedService: string | undefined;
      while (Date.now() < deadline) {
        const ps = await composePs(dir, project);
        if (!ps.ok) {
          await sleep(1000);
          continue;
        }
        lastRows = ps.rows;
        const failed = ps.rows.find(
          (row) =>
            (row.State === "exited" || row.State === "dead") &&
            (row.ExitCode ?? 0) !== 0
        );
        if (failed) {
          failedService = failed.Service || failed.Name;
          break;
        }
        if (ps.rows.length > 0) {
          const allSettled = ps.rows.every((row) => {
            if (row.State === "exited") return (row.ExitCode ?? 0) === 0;
            if (row.State !== "running") return false;
            if (row.Health === "unhealthy") return false;
            if (row.Health === "starting") return false;
            return true;
          });
          if (allSettled || (await tcpOpen(primaryPort))) {
            ready = true;
            break;
          }
        }
        await sleep(1000);
      }

      if (!ready && !failedService && !isAppLive(lastRows)) {
        failedService = lastRows[0]?.Service || lastRows[0]?.Name || "service";
      }
      if (!ready && failedService) {
        throw new Error(`${failedService} failed to start.`);
      }
      if (!ready) {
        writeNdjson(res, {
          type: "log",
          message: `${tool.name} is still starting; the URL may take a moment to respond.`,
        });
      }

      const app: RunningApp = {
        toolId,
        name: tool.name,
        port: primaryPort,
        url,
        startedAt: new Date().toISOString(),
      };
      running.set(toolId, app);
      persistApps(running);
      writeNdjson(res, { type: "done", toolId, name: tool.name, port: primaryPort, url, app });
      res.end();
    } catch (err) {
      writeNdjson(res, {
        type: "error",
        message: errorMessage(err),
      });
      if (dockerReady) {
        try {
          await execFileAsync("docker", ["compose", "-p", project, "down"], {
            cwd: dir,
            timeout: 30_000,
            windowsHide: true,
            env: dockerEnv(),
          });
        } catch {
          // Best-effort cleanup so a failed start does not hog RAM.
        }
      }
      res.end();
    } finally {
      starting.delete(toolId);
    }
  };

  const handleStop = async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<void> => {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const status = (err as { status?: number }).status ?? 400;
      sendError(req, res, status, errorMessage(err));
      return;
    }
    const toolId = typeof body.toolId === "string" ? body.toolId.trim() : "";
    if (!TOOL_ID_RE.test(toolId)) {
      sendError(req, res, 400, "Provide a valid toolId.");
      return;
    }
    if (starting.has(toolId)) {
      sendError(req, res, 409, "This tool is still starting. Wait until it is running, then stop it.");
      return;
    }
    const dir = runtimeDir(toolId);
    if (!dir || !existsSync(join(dir, "docker-compose.yml"))) {
      running.delete(toolId);
      persistApps(running);
      sendJson(req, res, 200, { ok: true, toolId, stopped: false });
      return;
    }
    const exitCode = await runComposeStream(
      ["compose", "-p", projectName(toolId), "down"],
      dir,
      () => {}
    );
    if (exitCode !== 0) {
      sendError(req, res, 500, "docker compose down failed. Check Docker and try again.");
      return;
    }
    running.delete(toolId);
    persistApps(running);
    sendJson(req, res, 200, { ok: true, toolId, stopped: true });
  };

  const server = createServer((req, res) => {
    void (async () => {
      try {
        const host = String(req.headers.host ?? "").toLowerCase();
        const hostAllowed =
          host === `localhost:${port}` || host === `127.0.0.1:${port}`;
        if (!hostAllowed) {
          sendError(req, res, 403, "Invalid host header.");
          return;
        }

        const path = (req.url ?? "/").split("?")[0];
        const origin = req.headers.origin;
        const originAllowed =
          origin === undefined ||
          (typeof origin === "string" && ALLOWED_ORIGINS.has(origin));
        if (!originAllowed) {
          sendError(req, res, 403, "Origin not allowed.");
          return;
        }

        if (req.method === "OPTIONS") {
          if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
            sendError(req, res, 403, "Origin not allowed.");
            return;
          }
          applyCors(req, res);
          res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
          res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, X-OssVault-Token"
          );
          res.setHeader("Access-Control-Max-Age", "600");
          if (
            String(req.headers["access-control-request-private-network"] ?? "").toLowerCase() ===
            "true"
          ) {
            res.setHeader("Access-Control-Allow-Private-Network", "true");
          }
          res.statusCode = 204;
          res.end();
          return;
        }

        if (path !== "/ping" && path !== "/run" && path !== "/stop") {
          sendError(req, res, 404, "Not found.");
          return;
        }

        const provided = req.headers["x-ossvault-token"];
        if (typeof provided !== "string" || !tokensMatch(provided, token)) {
          sendError(
            req,
            res,
            401,
            "Pair this browser with the Local Engine token from your terminal.",
            "PAIRING_REQUIRED"
          );
          return;
        }

        if (path === "/ping") {
          if (req.method !== "GET") {
            sendError(req, res, 405, "Use GET for /ping.");
            return;
          }
          await handlePing(req, res);
          return;
        }
        if (path === "/run") {
          if (req.method !== "POST") {
            sendError(req, res, 405, "Use POST for /run.");
            return;
          }
          await handleRun(req, res);
          return;
        }
        if (req.method !== "POST") {
          sendError(req, res, 405, "Use POST for /stop.");
          return;
        }
        await handleStop(req, res);
      } catch (err) {
        if (!res.headersSent) {
          sendError(req, res, 500, errorMessage(err));
        } else if (!res.writableEnded) {
          res.end();
        }
      }
    })();
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", (err) => {
      rejectListen(
        new Error(
          errorMessage(err).includes("EADDRINUSE")
            ? `Port ${port} is already in use. Is another "ossvault serve" already running?`
            : `Could not start the Local Engine server: ${errorMessage(err)}`
        )
      );
    });
    server.listen(port, "127.0.0.1", () => resolveListen());
  });

  const pairingUrl = `${siteRaw}/#pair=${token}`;
  const openBrowser =
    !hasFlag(flags, "no-open") && process.stdout.isTTY && !hasFlag(flags, "json");

  console.log(heading("OssVault Local Engine"));
  console.log(
    `  ${label("Status")}  ${successText("running")} ${label(
      `(catalog: ${catalog.stats.tools} tools, ${source})`
    )}`
  );
  console.log(`  ${label("Local")}   ${code(`http://localhost:${port}`)}`);
  console.log(`  ${label("Pairing")} ${code(pairingUrl)}`);
  console.log(`  ${label("Token")}   ${code(token)}`);
  console.log("");
  console.log(
    `  ${label("Keep this terminal open. The browser pairs automatically; if needed, paste the token above.")}`
  );
  console.log(
    `  ${label("Stop:")} press ${code("Ctrl+C")} ${label(
      "(running apps keep running; stop them from the site or with ossvault down)."
    )}`
  );
  console.log("");

  if (openBrowser) {
    openInBrowser(pairingUrl);
  }

  await new Promise<void>((resolveClose) => {
    let closing = false;
    const shutdown = () => {
      if (closing) return;
      closing = true;
      console.log("");
      console.log(label("Local Engine stopped."));
      server.close(() => resolveClose());
      server.closeAllConnections?.();
      setTimeout(resolveClose, 500).unref?.();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
    server.once("close", () => resolveClose());
  });
}
