"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import type { HardwareProfile, OssTool } from "@/types/tool";
import { cn, getHardwareStatus, getLicenseMeta } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { ToolLocalActions } from "@/components/ToolLocalActions";

interface ToolCardProps {
  tool: OssTool;
  hardwareProfile: HardwareProfile;
  inStack: boolean;
  onOpen: (tool: OssTool) => void;
  onToggleStack: (tool: OssTool) => void;
}

export function ToolCard({
  tool,
  hardwareProfile,
  inStack,
  onOpen,
  onToggleStack,
}: ToolCardProps) {
  const [copied, setCopied] = useState(false);
  const lic = getLicenseMeta(tool.licenseTier);
  const hw = getHardwareStatus(tool, hardwareProfile);

  const trackOpen = (source: string) => {
    trackEvent("tool_open", {
      tool: tool.slug,
      category: tool.category,
      source,
    });
  };

  const handleToggleStack = () => {
    trackEvent("toggle_stack_tool", {
      tool: tool.slug,
      added: !inStack,
    });
    onToggleStack(tool);
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(tool.installCommand);
      setCopied(true);
      trackEvent("copy_install_command", { tool: tool.slug });
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      onClick={() => {
        trackOpen("card");
        onOpen(tool);
      }}
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border bg-[#0c0c0f] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FACC15]/40 hover:bg-[#101014]",
        inStack
          ? "border-[#FACC15]/50 shadow-[0_0_34px_-16px_rgba(250,204,21,0.65)]"
          : "border-white/[0.08]",
        !hw.ok && "opacity-45 hover:opacity-100"
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#FACC15]/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
              {tool.category}
            </span>
            {tool.isChinaOss && (
              <span
                title="China OSS Vault"
                className="inline-flex items-center gap-1 rounded-full border border-[#FACC15]/30 bg-[#FACC15]/[0.08] px-1.5 py-px font-mono text-[9px] tracking-[0.1em] text-[#FACC15] uppercase"
              >
                <span className="h-1 w-1 rounded-full bg-[#FACC15]" />
                China OSS
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate text-[17px] font-semibold tracking-tight text-white">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                trackOpen("title");
                onOpen(tool);
              }}
              className="text-left transition-colors duration-200 group-hover:text-[#FACC15] focus-visible:text-[#FACC15] focus-visible:outline-none"
            >
              {tool.name}
            </button>
          </h3>
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#8F8F98]">
            {tool.tagline}
          </p>
        </div>

      </div>

      <p className="mt-3 truncate font-mono text-[11px] text-[#8F8F98]">
        Replaces <span className="text-[#C7C7CE]">{tool.replacesDisplay}</span>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
            lic.badgeClass
          )}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: lic.dotColor }}
          />
          {tool.licenseType}
        </span>
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
            hw.ok
              ? "border-[#4ADE80]/25 bg-[#4ADE80]/10 text-[#4ADE80]"
              : "border-[#F87171]/25 bg-[#F87171]/10 text-[#F87171]"
          )}
        >
          {hw.ok
            ? tool.hardwareLabel
            : `Needs ${tool.gpuRequired ? "GPU" : `${tool.minRamGb}GB+`}`}
        </span>
      </div>

      <ToolLocalActions
        slug={tool.slug}
        name={tool.name}
        hasDocker={Boolean(tool.dockerServiceSnippet)}
        websiteUrl={tool.websiteUrl || tool.githubUrl}
        variant="card"
        inStack={inStack}
        onToggleStack={handleToggleStack}
      />

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <code className="truncate font-mono text-[11px] text-[#8F8F98] transition-colors group-hover:text-[#D4D4D8]">
          {tool.installCommand}
        </code>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy install command for ${tool.name}`}
            className={cn(
              "flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] transition-colors sm:h-6 sm:px-1.5 sm:text-[10px]",
              copied
                ? "border-[#4ADE80]/40 bg-[#4ADE80]/10 text-[#4ADE80]"
                : "border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] hover:border-white/[0.2] hover:text-white"
            )}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] text-[#8F8F98] transition-colors duration-300 group-hover:border-[#FACC15]/40 group-hover:text-[#FACC15] sm:h-6 sm:w-6">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
