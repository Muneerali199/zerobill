"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  ChevronUp,
  Globe2,
  Search,
  Sparkles,
} from "lucide-react";
import type {
  DirectoryFilter,
  HardwareProfile,
  OssTool,
  ToolCategory,
} from "@/types/tool";
import {
  ALL_CATEGORIES,
  ALL_OSS_TOOLS,
  ALL_PAID_SAAS,
  CHINA_VAULT_COUNT,
  EIGHT_GB_OK_COUNT,
  HERO_PAID_SAAS,
  getAlternativesForPaid,
  getDefaultSwapForPaid,
  getOssBySlug,
} from "@/data/tools";
import { cn, formatInr, matchesHardware } from "@/lib/utils";
import { readExtraStack, writeExtraStack } from "@/lib/stack";
import { Navbar } from "./Navbar";
import { Hero } from "./Hero";
import { Footer } from "./Footer";
import { ReceiptTerminal } from "./ReceiptTerminal";
import { ToolCard } from "./ToolCard";
import { BountyBoard } from "./BountyBoard";
import { ProjectsShowcase } from "./ProjectsShowcase";
import { CatalogEntryLinks } from "./CatalogEntryLinks";
import { useLenisScroll } from "./LenisProvider";

const ToolDrawer = dynamic(
  () => import("./ToolDrawer").then((m) => m.ToolDrawer),
  { ssr: false }
);
const CommandPalette = dynamic(
  () => import("./CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);
const StackExporterModal = dynamic(
  () => import("./StackExporterModal").then((m) => m.StackExporterModal),
  { ssr: false }
);

const CATEGORIES: ToolCategory[] = ALL_CATEGORIES;
const PAGE_SIZE = 24;

const HARDWARE_LABELS: Record<HardwareProfile, string> = {
  "8gb": "8GB RAM / no GPU",
  "16gb": "16GB Mac",
  gpu: "Dedicated GPU",
};

export function OssVaultApp() {
  const { scrollToId } = useLenisScroll();

  const [hardwareProfile, setHardwareProfile] = useState<HardwareProfile>("8gb");
  const [selectedPaidSlugs, setSelectedPaidSlugs] = useState<string[]>(() =>
    HERO_PAID_SAAS.map((t) => t.slug)
  );
  const [customSwapMap, setCustomSwapMap] = useState<Record<string, string>>({});
  const [extraOssSlugs, setExtraOssSlugs] = useState<string[]>([]);
  const [stackHydrated, setStackHydrated] = useState(false);
  const [showAllPaidPills, setShowAllPaidPills] = useState(false);

  const [activeFilter, setActiveFilter] = useState<DirectoryFilter>("all");
  const [hideIncompatible, setHideIncompatible] = useState(false);
  const [inlineQuery, setInlineQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [activeTool, setActiveTool] = useState<OssTool | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [exporterOpen, setExporterOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeFilter, hideIncompatible, inlineQuery, hardwareProfile]);

  useEffect(() => {
    setExtraOssSlugs(readExtraStack());
    setStackHydrated(true);
  }, []);

  useEffect(() => {
    if (!stackHydrated) return;
    writeExtraStack(extraOssSlugs);
  }, [extraOssSlugs, stackHydrated]);

  const receiptItems = useMemo(() => {
    return selectedPaidSlugs
      .map((slug) => {
        const paid = ALL_PAID_SAAS.find((p) => p.slug === slug);
        if (!paid) return null;
        const alternatives = getAlternativesForPaid(paid.slug);
        const chosenSlug = customSwapMap[paid.slug];
        const swap =
          (chosenSlug && getOssBySlug(chosenSlug)) ||
          getDefaultSwapForPaid(paid);
        if (!swap) return null;
        return { paid, swap, alternatives };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedPaidSlugs, customSwapMap]);

  const extraTools = useMemo(() => {
    const alreadyOnReceipt = new Set(receiptItems.map((i) => i.swap.slug));
    return extraOssSlugs
      .filter((slug) => !alreadyOnReceipt.has(slug))
      .map((slug) => getOssBySlug(slug))
      .filter((t): t is OssTool => Boolean(t));
  }, [extraOssSlugs, receiptItems]);

  const allSelectedOssTools = useMemo(() => {
    const map = new Map<string, OssTool>();
    for (const item of receiptItems) map.set(item.swap.slug, item.swap);
    for (const tool of extraTools) map.set(tool.slug, tool);
    return [...map.values()];
  }, [receiptItems, extraTools]);

  const selectedOssSlugSet = useMemo(
    () => new Set(allSelectedOssTools.map((t) => t.slug)),
    [allSelectedOssTools]
  );

  const monthlySavings = useMemo(() => {
    const paidSum = receiptItems.reduce((sum, i) => sum + i.paid.monthlyCostInr, 0);
    const extraSum = extraTools.reduce((sum, t) => sum + t.estimatedSavingsInr, 0);
    return paidSum + extraSum;
  }, [receiptItems, extraTools]);

  const annualSavings = monthlySavings * 12;

  const togglePaidTool = (slug: string) => {
    setSelectedPaidSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleCycleSwap = (paidSlug: string) => {
    const alts = getAlternativesForPaid(paidSlug);
    if (alts.length <= 1) return;
    const paid = ALL_PAID_SAAS.find((p) => p.slug === paidSlug);
    if (!paid) return;
    const current = customSwapMap[paidSlug] ?? getDefaultSwapForPaid(paid)?.slug;
    const idx = Math.max(0, alts.findIndex((a) => a.slug === current));
    const next = alts[(idx + 1) % alts.length];
    setCustomSwapMap((prev) => ({ ...prev, [paidSlug]: next.slug }));
  };

  const handleToggleOssInStack = useCallback(
    (tool: OssTool) => {
      const mappedPaid = receiptItems.find((i) => i.swap.slug === tool.slug);
      if (mappedPaid) {
        setSelectedPaidSlugs((prev) =>
          prev.filter((s) => s !== mappedPaid.paid.slug)
        );
        return;
      }
      setExtraOssSlugs((prev) =>
        prev.includes(tool.slug)
          ? prev.filter((s) => s !== tool.slug)
          : [...prev, tool.slug]
      );
    },
    [receiptItems]
  );

  const handleOpenBySlug = useCallback((slug: string) => {
    const found = getOssBySlug(slug);
    if (found) setActiveTool(found);
  }, []);

  const filteredTools = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    return ALL_OSS_TOOLS.filter((tool) => {
      if (activeFilter === "china-oss" && !tool.isChinaOss) return false;
      if (
        (activeFilter === "true-oss" ||
          activeFilter === "copyleft" ||
          activeFilter === "source-available") &&
        tool.licenseTier !== activeFilter
      ) {
        return false;
      }
      if (
        CATEGORIES.includes(activeFilter as ToolCategory) &&
        tool.category !== activeFilter
      ) {
        return false;
      }
      if (hideIncompatible && !matchesHardware(tool, hardwareProfile)) {
        return false;
      }
      if (q) {
        const hay = `${tool.name} ${tool.replacesDisplay} ${tool.category} ${tool.licenseType} ${tool.tagline} ${tool.isChinaOss ? "china" : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const aOk = matchesHardware(a, hardwareProfile) ? 1 : 0;
      const bOk = matchesHardware(b, hardwareProfile) ? 1 : 0;
      if (aOk !== bOk) return bOk - aOk;
      return b.githubStars - a.githubStars;
    });
  }, [activeFilter, hideIncompatible, hardwareProfile, inlineQuery]);

  const visibleTools = filteredTools.slice(0, visibleCount);
  const remainingCount = filteredTools.length - visibleTools.length;

  const visiblePaidPills = showAllPaidPills ? ALL_PAID_SAAS : HERO_PAID_SAAS;

  return (
    <div id="top" className="min-h-screen bg-[#08080a] text-white">
      <a
        href="#stack-builder"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-full focus:bg-[#FACC15] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#08080a]"
      >
        Skip to content
      </a>

      <Navbar
        home
        hardwareProfile={hardwareProfile}
        onHardwareChange={setHardwareProfile}
        onOpenCommandPalette={() => setCmdOpen(true)}
        selectedCount={allSelectedOssTools.length}
        onJumpToReceipt={() => scrollToId("receipt-terminal")}
        onJumpToCategory={(filter) => {
          setActiveFilter(filter);
          scrollToId("oss-directory");
        }}
        onOpenToolSlug={handleOpenBySlug}
      />

      <main>
        {/* ================= HERO ================= */}
        <Hero
          hardwareProfile={hardwareProfile}
          receiptItems={receiptItems}
          selectedPaidSlugs={selectedPaidSlugs}
          onTogglePaid={togglePaidTool}
          monthlySavings={monthlySavings}
          annualSavings={annualSavings}
          onJumpToStackBuilder={() => scrollToId("stack-builder")}
          onJumpToDirectory={() => scrollToId("oss-directory")}
        />

        {/* ================= STACK BUILDER ================= */}
        <section
          id="stack-builder"
          className="relative scroll-mt-24 overflow-hidden border-b border-white/[0.08] py-14 sm:py-24"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="zb-grid-bg zb-mask-b absolute inset-0 opacity-40" />
            <div className="absolute -top-40 left-[-10%] h-[420px] w-[420px] rounded-full bg-[#FACC15]/[0.06] blur-[120px]" />
          </div>
          <div className="relative mx-auto max-w-[1180px] px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-[#FACC15] uppercase">
                  <span className="h-px w-6 bg-[#FACC15]" />
                  01 / Stack builder
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Pick what you pay for.{" "}
                  <span className="zb-serif text-[#FACC15]">
                    See what you save.
                  </span>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#A1A1AA]">
                  Select the paid tools you use. We swap each one with an open-source
                  tool and show your new monthly bill.
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-2 self-start rounded-full border border-white/[0.1] bg-[#0c0c0f] px-4 py-2 font-mono text-[10px] tracking-[0.16em] text-[#8F8F98] uppercase lg:inline-flex lg:self-end">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ADE80] opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                </span>
                Live receipt · exports docker-compose
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">
                  Paid tools you use
                </span>
                <div className="flex items-center gap-3 text-xs text-[#8F8F98]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPaidSlugs(HERO_PAID_SAAS.map((t) => t.slug))
                    }
                    className="transition-colors hover:text-[#FACC15]"
                  >
                    Popular 7
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPaidSlugs(ALL_PAID_SAAS.map((t) => t.slug))
                    }
                    className="transition-colors hover:text-[#FACC15]"
                  >
                    Select all ({ALL_PAID_SAAS.length})
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {visiblePaidPills.map((paid) => {
                  const active = selectedPaidSlugs.includes(paid.slug);
                  const chosenSwap =
                    (customSwapMap[paid.slug] &&
                      getOssBySlug(customSwapMap[paid.slug])) ||
                    getDefaultSwapForPaid(paid);
                  return (
                    <button
                      key={paid.slug}
                      type="button"
                      onClick={() => togglePaidTool(paid.slug)}
                      aria-pressed={active}
                      className={cn(
                        "group flex items-center gap-2 rounded-full border px-3.5 py-2 text-left text-sm transition-colors active:scale-[0.98]",
                        active
                          ? "border-[#FACC15]/60 bg-[#FACC15]/10 text-white"
                          : "border-white/[0.08] bg-white/[0.03] text-[#A1A1AA] hover:border-white/[0.18] hover:text-white"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                          active
                            ? "border-[#FACC15] bg-[#FACC15] text-[#08080a]"
                            : "border-white/[0.2] bg-transparent"
                        )}
                      >
                        {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                      <span className="font-medium">{paid.name}</span>
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          active ? "text-[#FACC15]" : "text-[#8F8F98]"
                        )}
                      >
                        {formatInr(paid.monthlyCostInr)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAllPaidPills((s) => !s)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#8F8F98] transition-colors hover:text-white"
              >
                {showAllPaidPills ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Show fewer tools
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    Show {ALL_PAID_SAAS.length - HERO_PAID_SAAS.length} more paid
                    tools
                  </>
                )}
              </button>
            </div>

            <div className="lg:col-span-5">
              <ReceiptTerminal
                items={receiptItems}
                extraTools={extraTools}
                hardwareProfile={hardwareProfile}
                annualSavings={annualSavings}
                monthlySavings={monthlySavings}
                onRemovePaid={togglePaidTool}
                onRemoveExtra={(slug) =>
                  setExtraOssSlugs((prev) => prev.filter((s) => s !== slug))
                }
                onCycleSwap={handleCycleSwap}
                onSelectTool={(tool) => setActiveTool(tool)}
                onOpenExporter={() => setExporterOpen(true)}
                onClearAll={() => {
                  setSelectedPaidSlugs([]);
                  setExtraOssSlugs([]);
                }}
              />
            </div>
          </div>
          </div>
        </section>

          {/* ================= DIRECTORY ================= */}
        <section
          id="oss-directory"
          className="relative scroll-mt-24 overflow-hidden border-b border-white/[0.08] py-14 sm:py-24"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute top-0 right-[-12%] h-[460px] w-[460px] rounded-full bg-[#FACC15]/[0.05] blur-[130px]" />
          </div>
          <div className="relative mx-auto max-w-[1180px] px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-[#FACC15] uppercase">
                  <Boxes className="h-4 w-4" />
                  02 / Open-source directory
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {ALL_OSS_TOOLS.length} tools. {ALL_CATEGORIES.length} categories.{" "}
                  <span className="zb-serif text-[#FACC15]">zero licence fees.</span>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#A1A1AA]">
                  Every tool is checked for license, RAM need and setup steps. Run it
                  in your browser or on localhost, open the official site, and add it
                  to your stack in one click.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8F8F98]" />
                  <input
                    type="text"
                    value={inlineQuery}
                    onChange={(e) => setInlineQuery(e.target.value)}
                    placeholder="Search tools..."
                    aria-label="Search tools"
                    className="h-11 w-60 rounded-full border border-white/[0.1] bg-white/[0.03] pr-4 pl-9 text-sm text-white placeholder-[#8F8F98] transition-colors focus:border-[#FACC15]/60 focus:bg-white/[0.05] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setHideIncompatible((v) => !v)}
                  aria-pressed={hideIncompatible}
                  className={cn(
                    "h-11 rounded-full border px-4 text-xs font-semibold transition-colors",
                    hideIncompatible
                      ? "border-[#4ADE80]/40 bg-[#4ADE80]/10 text-[#4ADE80]"
                      : "border-white/[0.1] bg-white/[0.03] text-[#A1A1AA] hover:border-white/25 hover:text-white"
                  )}
                >
                  {hideIncompatible ? "Hiding heavy tools" : "Hide heavy tools"}
                </button>
              </div>
            </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 lg:hidden">
            <span className="text-xs text-[#8F8F98]">My laptop:</span>
            {(Object.keys(HARDWARE_LABELS) as HardwareProfile[]).map((profile) => (
              <button
                key={profile}
                type="button"
                onClick={() => setHardwareProfile(profile)}
                aria-pressed={hardwareProfile === profile}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  hardwareProfile === profile
                    ? "border-[#FACC15]/60 bg-[#FACC15]/10 text-[#FACC15]"
                    : "border-white/[0.08] bg-white/[0.03] text-[#A1A1AA]"
                )}
              >
                {HARDWARE_LABELS[profile]}
              </button>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All (${ALL_OSS_TOOLS.length})` },
                { id: "china-oss", label: `China OSS (${CHINA_VAULT_COUNT})`, accent: true },
                { id: "true-oss", label: "MIT / Apache" },
                { id: "copyleft", label: "AGPL / GPL" },
                { id: "source-available", label: "Source available" },
              ] as Array<{ id: DirectoryFilter; label: string; accent?: boolean }>
            ).map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={cn(
                    "h-9 rounded-full border px-4 text-[12.5px] font-semibold transition-all duration-200 active:scale-95",
                    active
                      ? "border-white bg-white text-[#08080a]"
                      : tab.accent
                        ? "border-[#FACC15]/30 bg-[#FACC15]/[0.06] text-[#FACC15] hover:border-[#FACC15]/60"
                        : "border-white/[0.1] bg-white/[0.03] text-[#A1A1AA] hover:border-white/25 hover:text-white"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const active = activeFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveFilter(active ? "all" : cat)}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    active
                      ? "border-[#FACC15]/60 bg-[#FACC15]/10 text-[#FACC15]"
                      : "border-white/[0.06] text-[#8F8F98] hover:border-white/[0.18] hover:text-white"
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0c0c0f] px-4 py-3 font-mono text-[11px] tracking-[0.04em] text-[#8F8F98]">
            <span>
              Showing{" "}
              <strong className="text-white tabular-nums">
                {visibleTools.length}
              </strong>{" "}
              of{" "}
              <strong className="text-white tabular-nums">
                {filteredTools.length}
              </strong>{" "}
              tools ·{" "}
              <span className="text-[#4ADE80]">
                {filteredTools.filter((t) => matchesHardware(t, hardwareProfile)).length}{" "}
                fit {HARDWARE_LABELS[hardwareProfile]}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" />
              China OSS
            </span>
          </div>

          {filteredTools.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-white/[0.08] bg-[#0c0c0f] py-16 text-center text-sm text-[#8F8F98]">
              No tools match these filters.{" "}
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("all");
                  setInlineQuery("");
                  setHideIncompatible(false);
                }}
                className="text-[#FACC15] underline underline-offset-4"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTools.map((tool) => (
                  <ToolCard
                    key={tool.slug}
                    tool={tool}
                    hardwareProfile={hardwareProfile}
                    inStack={selectedOssSlugSet.has(tool.slug)}
                    onOpen={setActiveTool}
                    onToggleStack={handleToggleOssInStack}
                  />
                ))}
              </div>

              {remainingCount > 0 && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="group h-12 rounded-full border border-white/[0.14] bg-white/[0.03] px-6 text-sm font-semibold text-white transition-colors hover:border-[#FACC15]/60 hover:text-[#FACC15]"
                  >
                    Show {Math.min(remainingCount, PAGE_SIZE)} more{" "}
                    <span className="text-[#8F8F98]">
                      ({remainingCount} left)
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
          </div>
        </section>

        {/* ================= FREE ECOSYSTEM ================= */}
        <section className="relative py-12 sm:py-20">
          <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
              {/* China OSS */}
              <article className="group relative flex flex-col overflow-hidden rounded-[32px] border border-white/[0.08] bg-[#0c0c0f] p-7 transition-colors duration-300 hover:border-[#FACC15]/40 sm:p-9">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                >
                  <div className="zb-grid-bg zb-mask-b absolute inset-0 opacity-40" />
                  <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#FACC15]/[0.13] blur-[90px] transition-opacity duration-500 group-hover:opacity-100 sm:opacity-80" />
                </div>
                <div className="relative flex flex-1 flex-col">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/30 bg-[#FACC15]/[0.07] px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] text-[#FACC15] uppercase">
                      <Globe2 className="h-3.5 w-3.5" />
                      China OSS vault
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.16em] text-[#8F8F98] uppercase tabular-nums">
                      {CHINA_VAULT_COUNT} gems
                    </span>
                  </div>

                  <h2 className="mt-7 max-w-md text-[clamp(1.9rem,3.1vw,2.6rem)] leading-[1.05] font-semibold tracking-tight text-white">
                    Find good tools before{" "}
                    <span className="zb-serif text-[#FACC15]">
                      everyone else
                    </span>{" "}
                    does.
                  </h2>
                  <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#A1A1AA]">
                    Tools like RAGFlow, FastGPT, DB-GPT and MinerU are free and
                    open source, but most developers outside China never hear
                    about them. We list {CHINA_VAULT_COUNT} of them with English
                    setup steps and real RAM needs.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFilter("china-oss");
                        scrollToId("oss-directory");
                      }}
                      className="group/btn inline-flex h-12 items-center gap-2 rounded-full bg-[#FACC15] pr-2 pl-5 text-sm font-bold text-[#08080a] transition-colors duration-300 hover:bg-white"
                    >
                      See {CHINA_VAULT_COUNT} China OSS tools
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#08080a] text-[#FACC15] transition-transform duration-500 group-hover/btn:-rotate-45">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                      RAGFlow · Dify · MinerU
                    </span>
                  </div>
                </div>
              </article>

              {/* Free AI tools */}
              <article className="group relative flex flex-col overflow-hidden rounded-[32px] border border-white/[0.08] bg-[#0c0c0f] p-7 transition-colors duration-300 hover:border-[#FACC15]/40 sm:p-9">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                >
                  <div className="zb-grid-bg zb-mask-b absolute inset-0 opacity-40" />
                  <div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#FACC15]/[0.13] blur-[90px] transition-opacity duration-500 group-hover:opacity-100 sm:opacity-80" />
                </div>
                <div className="relative flex flex-1 flex-col">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/30 bg-[#FACC15]/[0.07] px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] text-[#FACC15] uppercase">
                      <Sparkles className="h-3.5 w-3.5" />
                      Free AI tools
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.16em] text-[#8F8F98] uppercase tabular-nums">
                      ₹0 / month
                    </span>
                  </div>

                  <h2 className="mt-7 max-w-md text-[clamp(1.9rem,3.1vw,2.6rem)] leading-[1.05] font-semibold tracking-tight text-white">
                    Best AI tools that cost{" "}
                    <span className="zb-serif text-[#FACC15]">₹0.</span>
                  </h2>
                  <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#A1A1AA]">
                    Ollama, LM Studio, Jan, GPT4All, Perplexica and{" "}
                    {ALL_OSS_TOOLS.filter(
                      (t) => t.category === "AI" || t.category === "Agents & Code"
                    ).length - 6}{" "}
                    more free AI tools. Run them on your laptop. No API fees, no
                    monthly bills.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                    <a
                      href="/ai-tools"
                      className="group/btn inline-flex h-12 items-center gap-2 rounded-full bg-[#FACC15] pr-2 pl-5 text-sm font-bold text-[#08080a] transition-colors duration-300 hover:bg-white"
                    >
                      Browse free AI tools
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#08080a] text-[#FACC15] transition-transform duration-500 group-hover/btn:-rotate-45">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </a>
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                      Ollama · Open WebUI · Perplexica
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ================= BOUNTY BOARD ================= */}
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
          <BountyBoard onOpenToolBySlug={handleOpenBySlug} />
        </div>

      {/* ================= COMMUNITY SHOWCASE ================= */}
      <ProjectsShowcase />

      <CatalogEntryLinks />
      </main>

      {/* ================= FOOTER ================= */}
      <Footer />

      {/* Overlays — loaded only on demand */}
      {activeTool && (
        <ToolDrawer
          tool={activeTool}
          hardwareProfile={hardwareProfile}
          inStack={selectedOssSlugSet.has(activeTool.slug)}
          onClose={() => setActiveTool(null)}
          onToggleStack={handleToggleOssInStack}
        />
      )}

      {cmdOpen && (
        <CommandPalette
          open={cmdOpen}
          tools={ALL_OSS_TOOLS}
          hardwareProfile={hardwareProfile}
          onClose={() => setCmdOpen(false)}
          onSelectTool={(tool) => setActiveTool(tool)}
        />
      )}

      {exporterOpen && (
        <StackExporterModal
          open={exporterOpen}
          tools={allSelectedOssTools}
          annualSavingsInr={annualSavings}
          onClose={() => setExporterOpen(false)}
        />
      )}
    </div>
  );
}
