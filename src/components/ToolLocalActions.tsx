"use client";

import {
  AlertTriangle,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Play,
  Plus,
  Square,
  Zap,
} from "lucide-react";
import { useLocalEngine } from "@/components/LocalEngineProvider";
import type { LocalEngineStatus } from "@/lib/local-engine";
import { cn } from "@/lib/utils";

type ToolLocalActionsVariant = "card" | "list" | "drawer" | "page";

interface ToolLocalActionsProps {
  slug: string;
  name: string;
  hasDocker: boolean;
  websiteUrl?: string;
  variant?: ToolLocalActionsVariant;
  inStack?: boolean;
  onToggleStack?: () => void;
}

function actionButtonClass(
  variant: ToolLocalActionsVariant,
  tone: "primary" | "running" | "neutral" | "link"
): string {
  const base =
    variant === "card" || variant === "list"
      ? "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors"
      : variant === "drawer"
        ? "inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold transition-colors"
        : "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-bold transition-colors";
  if (tone === "primary") {
    return cn(
      base,
      "border border-[#FACC15]/35 bg-[#FACC15]/[0.08] text-[#FACC15] hover:border-[#FACC15] hover:bg-[#FACC15] hover:text-[#08080a]",
      variant === "drawer" || variant === "page"
        ? "border-transparent bg-[#FACC15] text-[#08080a] hover:bg-white"
        : ""
    );
  }
  if (tone === "running") {
    return cn(
      base,
      "border border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#4ADE80] hover:bg-[#4ADE80] hover:text-[#08080a]"
    );
  }
  if (tone === "link") {
    return cn(
      base,
      "border border-white/[0.12] bg-white/[0.04] text-[#E4E4E7] hover:border-[#FACC15]/50 hover:text-[#FACC15]"
    );
  }
  return cn(
    base,
    "border border-white/[0.1] bg-white/[0.03] text-[#A1A1AA] hover:border-[#F87171]/40 hover:text-[#FCA5A5] disabled:cursor-wait disabled:opacity-60"
  );
}

function iconSize(variant: ToolLocalActionsVariant): string {
  return variant === "card" || variant === "list" ? "h-3 w-3" : "h-3.5 w-3.5";
}

function stopPropagation(event: React.MouseEvent) {
  event.stopPropagation();
}

export function ToolLocalActions({
  slug,
  name,
  hasDocker,
  websiteUrl,
  variant = "card",
  inStack = false,
  onToggleStack,
}: ToolLocalActionsProps) {
  const {
    status,
    toolStates,
    pingInfo,
    openDialog,
    runTool,
    stopTool,
  } = useLocalEngine();
  const fallbackUrl = websiteUrl?.trim() || null;

  if (!hasDocker && !fallbackUrl) return null;

  const state = toolStates[slug];
  const pingApp =
    pingInfo.runningApps.find((candidate) => candidate.toolId === slug) ??
    null;
  const runStatus = state?.status ?? (pingApp ? "running" : "idle");
  const app = state?.app ?? pingApp;
  const compact = variant === "card" || variant === "list";
  const iconCls = iconSize(variant);

  const handleRun = () => {
    void runTool({ slug, name });
  };

  const handleStop = () => {
    void stopTool(slug);
  };

  const renderWebsiteLink = () => {
    if (!fallbackUrl) return null;
    return (
      <a
        href={fallbackUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={stopPropagation}
        title={`Open ${name} official website and setup guide`}
        aria-label={`Open ${name} official website`}
        className={actionButtonClass(variant, "link")}
      >
        <Globe className={iconCls} aria-hidden="true" />
        Open Website
        <ExternalLink className={iconCls} aria-hidden="true" />
      </a>
    );
  };

  const renderDockerAction = () => {
    if (runStatus === "starting") {
      return (
        <span
          className={cn(
            actionButtonClass(variant, "primary"),
            "cursor-wait border-[#FACC15]/25 bg-[#FACC15]/[0.06] text-[#FACC15] hover:border-[#FACC15]/25 hover:bg-[#FACC15]/[0.06] hover:text-[#FACC15]"
          )}
          title={state?.log || `Setting up ${name}…`}
        >
          <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden="true" />
          Setting up…
        </span>
      );
    }

    if ((runStatus === "running" || runStatus === "stopping") && app) {
      const stopping = runStatus === "stopping";
      return (
        <>
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={stopPropagation}
            title={`Open ${name} at ${app.url}`}
            className={actionButtonClass(variant, "running")}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-current"
            />
            Open localhost:{app.port}
            <ExternalLink className={iconCls} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={(event) => {
              stopPropagation(event);
              handleStop();
            }}
            disabled={stopping}
            className={actionButtonClass(variant, "neutral")}
            aria-label={`Stop ${name}`}
            title={`Stop ${name} and free its RAM`}
          >
            {stopping ? (
              <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden="true" />
            ) : (
              <Square className={iconCls} aria-hidden="true" />
            )}
            {stopping ? "Stopping…" : "Stop"}
          </button>
        </>
      );
    }

    if (runStatus === "stopping") {
      return (
        <span
          className={cn(
            actionButtonClass(variant, "neutral"),
            "cursor-wait"
          )}
        >
          <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden="true" />
          Stopping…
        </span>
      );
    }

    if (runStatus === "error") {
      return (
        <>
          <button
            type="button"
            onClick={(event) => {
              stopPropagation(event);
              handleRun();
            }}
            className={actionButtonClass(variant, "primary")}
          >
            <Play className={iconCls} aria-hidden="true" />
            Try Again
          </button>
          <button
            type="button"
            onClick={(event) => {
              stopPropagation(event);
              openDialog();
            }}
            className={cn(
              "text-[11px] font-semibold text-[#A1A1AA] underline decoration-white/20 underline-offset-4 transition-colors hover:text-white",
              !compact && "text-[12px]"
            )}
          >
            Help
          </button>
        </>
      );
    }

    const checking = status === "checking";
    const connected = status === "connected";
    const hint: Record<LocalEngineStatus, string> = {
      checking: "Checking local engine…",
      connected: `Download, start and open ${name} locally in a new browser tab`,
      unpaired: "Pair the local engine to run this tool in your browser",
      disconnected: "Set up the local engine to run this tool in your browser",
    };
    return (
      <button
        type="button"
        onClick={(event) => {
          stopPropagation(event);
          handleRun();
        }}
        disabled={checking}
        title={hint[status]}
        className={cn(
          actionButtonClass(variant, "primary"),
          checking && "cursor-wait opacity-70"
        )}
      >
        {checking ? (
          <Loader2 className={cn(iconCls, "animate-spin")} aria-hidden="true" />
        ) : (
          <Play className={iconCls} aria-hidden="true" />
        )}
        {checking ? "Checking engine…" : "Run in Browser"}
      </button>
    );
  };

  const renderStackAction = () => {
    if (!onToggleStack) return null;
    return (
      <button
        type="button"
        onClick={(event) => {
          stopPropagation(event);
          onToggleStack();
        }}
        aria-label={
          inStack ? `${name} in your stack` : `Add ${name} to my stack`
        }
        title={inStack ? "In your stack" : "Add to my stack"}
        className={cn(
          actionButtonClass(variant, "link"),
          inStack &&
            "border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15] hover:border-[#FACC15]/60 hover:bg-[#FACC15]/15 hover:text-[#FACC15]"
        )}
      >
        {inStack ? (
          <Check className={iconCls} aria-hidden="true" />
        ) : (
          <Plus className={iconCls} aria-hidden="true" />
        )}
        {inStack ? "In your stack" : "Add to my stack"}
      </button>
    );
  };

  const actions = (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 sm:gap-2",
        compact && "min-h-7"
      )}
      data-tool-actions={slug}
    >
      {hasDocker ? renderDockerAction() : renderWebsiteLink()}
      {renderStackAction()}
    </div>
  );

  const feedback = (
    <>
      {state?.status === "starting" && state.log && (
        <p
          className="truncate font-mono text-[10.5px] text-[#8F8F98]"
          title={state.log}
        >
          {state.log}
        </p>
      )}
      {state?.error && state.status !== "starting" && (
        <p
          className={cn(
            "flex items-start gap-1.5 text-[11px] leading-relaxed text-[#FCA5A5]",
            compact && "line-clamp-2"
          )}
          title={state.error}
        >
          <AlertTriangle
            className="mt-0.5 h-3 w-3 shrink-0"
            aria-hidden="true"
          />
          <span className={compact ? "line-clamp-2" : undefined}>
            {state.error}
          </span>
        </p>
      )}
    </>
  );

  if (variant === "drawer") {
    const drawerTitle = hasDocker ? "Run in Browser" : "Setup Guide";
    const drawerBadge = hasDocker ? "local + streaming" : "manual install";
    return (
      <div
        onClick={stopPropagation}
        className="rounded-2xl border border-[#FACC15]/20 bg-[#FACC15]/[0.04] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Zap className="h-4 w-4 text-[#FACC15]" aria-hidden="true" />
            {drawerTitle}
          </h3>
          <span className="rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[9.5px] tracking-[0.1em] text-[#8F8F98] uppercase">
            {drawerBadge}
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
          {hasDocker
            ? status === "connected"
              ? "Streams downloading and starting the open-source app on localhost, then opens it automatically in a new browser tab. Stop with one click."
              : "Start the local engine in your terminal once, then run this tool in your browser in one click."
            : "No one-click Docker image is bundled yet — opens the official website/setup guide in a new tab, with install commands and local steps on this page."}
        </p>
        <div className="mt-3 flex flex-col gap-1.5">
          {actions}
          {feedback}
        </div>
      </div>
    );
  }

  if (variant === "page") {
    return (
      <div
        onClick={stopPropagation}
        className="mt-3 flex flex-col gap-1.5"
      >
        {actions}
        {feedback}
      </div>
    );
  }

  return (
    <div
      onClick={stopPropagation}
      className="mt-4 flex flex-col gap-1.5"
    >
      {actions}
      {feedback}
    </div>
  );
}
