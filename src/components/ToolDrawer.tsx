"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  GitBranch,
  Globe2,
  HardDrive,
  ShieldCheck,
  Star,
  Terminal,
  X,
} from "lucide-react";
import type { HardwareProfile, OssTool } from "@/types/tool";
import { ToolLocalActions } from "@/components/ToolLocalActions";
import {
  cn,
  formatCommitAge,
  formatInr,
  formatStars,
  getHardwareStatus,
  getLicenseMeta,
} from "@/lib/utils";

interface ToolDrawerProps {
  tool: OssTool | null;
  hardwareProfile: HardwareProfile;
  inStack: boolean;
  onClose: () => void;
  onToggleStack: (tool: OssTool) => void;
}

export function ToolDrawer({
  tool,
  hardwareProfile,
  inStack,
  onClose,
  onToggleStack,
}: ToolDrawerProps) {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedDocker, setCopiedDocker] = useState(false);

  useEffect(() => {
    if (!tool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [tool, onClose]);

  const copyText = async (text: string, which: "cmd" | "docker") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "cmd") {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1600);
      } else {
        setCopiedDocker(true);
        setTimeout(() => setCopiedDocker(false), 1600);
      }
    } catch {
      // ignore
    }
  };

  if (!tool) return null;

  const commit = formatCommitAge(tool.lastCommitAt);
  const lic = getLicenseMeta(tool.licenseTier);
  const hw = getHardwareStatus(tool, hardwareProfile);

  return (
    <>
      <div
        className="zb-backdrop-in fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${tool.name} details`}
        className="zb-drawer-in fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-white/[0.08] bg-[#0C0C0F]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#8F8F98]">
                {tool.category}
              </span>
              {tool.isChinaOss && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FACC15]/30 bg-[#FACC15]/10 px-2 py-px text-[11px] font-medium text-[#FACC15]">
                  <Globe2 className="h-2.5 w-2.5" />
                  China OSS
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
              {tool.name}
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">{tool.tagline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] transition-colors hover:text-white sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6" data-lenis-prevent>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <span className="text-[11px] text-[#8F8F98]">GitHub stars</span>
              <div className="mt-1 flex items-center gap-1 text-sm font-semibold text-white tabular-nums">
                <Star className="h-3.5 w-3.5 text-[#FACC15]" />
                {formatStars(tool.githubStars)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <span className="text-[11px] text-[#8F8F98]">Last update</span>
              <div
                className={cn(
                  "mt-1 flex items-center gap-1 text-[13px] font-semibold sm:text-sm",
                  commit.isStale ? "text-[#FACC15]" : "text-[#4ADE80]"
                )}
              >
                <GitBranch className="h-3.5 w-3.5" />
                {commit.label}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <span className="text-[11px] text-[#8F8F98]">Saves / year</span>
              <div className="mt-1 text-sm font-semibold text-[#FACC15] tabular-nums">
                {formatInr(tool.estimatedSavingsInr * 12)}
              </div>
            </div>
          </div>

          {/* License */}
          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                {tool.licenseTier === "true-oss" ? (
                  <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[#FACC15]" />
                )}
                License
              </h3>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                  lic.badgeClass
                )}
              >
                {tool.licenseType}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#C7C7CE]">
              {tool.licenseNote}
            </p>
          </section>

          {/* China OSS note */}
          {tool.isChinaOss && tool.chinaVaultNote && (
            <section className="rounded-2xl border border-[#FACC15]/20 bg-[#FACC15]/[0.04] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#FACC15]">
                <Globe2 className="h-4 w-4" />
                Why it is in the China OSS list
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#DDDDDD]">
                {tool.chinaVaultNote}
              </p>
              <p className="mt-2 text-xs text-[#8F8F98]">
                Origin: {tool.originRegion}
              </p>
            </section>
          )}

          {/* Hardware */}
          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Cpu className="h-4 w-4 text-[#8F8F98]" />
                Runs on your laptop?
              </h3>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                  hw.ok
                    ? "border-[#4ADE80]/25 bg-[#4ADE80]/10 text-[#4ADE80]"
                    : "border-[#F87171]/25 bg-[#F87171]/10 text-[#F87171]"
                )}
              >
                {hw.ok ? "Yes" : "Too heavy"}
              </span>
            </div>
            <p className="mt-2 text-[13px] text-[#A1A1AA]">{hw.reason}</p>

            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                <span className="text-[11px] text-[#8F8F98]">Min RAM</span>
                <div className="mt-0.5 font-medium text-white">{tool.minRamGb} GB</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                <span className="text-[11px] text-[#8F8F98]">Disk</span>
                <div className="mt-0.5 font-medium text-white">{tool.storageGb} GB</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                <span className="text-[11px] text-[#8F8F98]">Apple Silicon</span>
                <div className="mt-0.5 font-medium text-white">
                  {tool.macSiliconNative ? "Native" : "x86 / GPU"}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {tool.testedHardware.map((rig) => (
                <span
                  key={rig}
                  className="inline-flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 text-[11px] text-[#A1A1AA]"
                >
                  <HardDrive className="h-2.5 w-2.5 text-[#4ADE80]" />
                  {rig}
                </span>
              ))}
            </div>
            <p className="mt-2.5 text-xs text-[#8F8F98]">
              Self-host cost: <span className="text-white">{tool.selfHostCostNote}</span>
            </p>
          </section>

          {/* Install */}
          <section>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Terminal className="h-4 w-4 text-[#FACC15]" />
                Install
              </h3>
              <button
                type="button"
                onClick={() => copyText(tool.installCommand, "cmd")}
                className="-m-2 inline-flex items-center gap-1 p-2 text-xs text-[#8F8F98] transition-colors hover:text-white"
              >
                {copiedCmd ? (
                  <Check className="h-3 w-3 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedCmd ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#08080A] p-3.5 font-mono text-xs text-[#E5E5E5]">
              <code>
                <span className="text-[#FACC15]">$ </span>
                {tool.installCommand}
              </code>
            </pre>
          </section>

          {/* 1-click local run */}
          <ToolLocalActions
            slug={tool.slug}
            name={tool.name}
            hasDocker={Boolean(tool.dockerServiceSnippet)}
            websiteUrl={tool.websiteUrl || tool.githubUrl}
            variant="drawer"
            inStack={inStack}
            onToggleStack={() => onToggleStack(tool)}
          />

          {/* Setup steps */}
          <section>
            <h3 className="text-sm font-semibold text-white">Setup steps</h3>
            <ol className="mt-3 space-y-2.5">
              {tool.englishSetupSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-[#C7C7CE]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.03] text-[10px] font-medium text-[#FACC15]">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Docker snippet */}
          {tool.dockerServiceSnippet && (
            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Docker Compose</h3>
                <button
                  type="button"
                  onClick={() => copyText(tool.dockerServiceSnippet!, "docker")}
                  className="-m-2 inline-flex items-center gap-1 p-2 text-xs text-[#8F8F98] transition-colors hover:text-white"
                >
                  {copiedDocker ? (
                    <Check className="h-3 w-3 text-[#4ADE80]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedDocker ? "Copied" : "Copy YAML"}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#08080A] p-3.5 font-mono text-[11px] leading-relaxed text-[#D4D4D4]">
                <code>{tool.dockerServiceSnippet}</code>
              </pre>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] bg-[#0C0C0F] px-5 py-4 sm:px-6">
          {tool.websiteUrl && (
            <a
              href={tool.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 text-sm text-white transition-colors hover:bg-white/[0.07] sm:h-10"
            >
              <Globe2 className="h-3.5 w-3.5 text-[#8F8F98]" />
              <span>Official site</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#8F8F98]" />
            </a>
          )}
          <a
            href={tool.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-4 text-sm text-white transition-colors hover:bg-white/[0.07] sm:h-10"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#8F8F98]" />
          </a>
        </div>
      </aside>
    </>
  );
}
