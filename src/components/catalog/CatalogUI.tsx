import Link from "next/link";
import { ArrowRight, ArrowUpRight, Github } from "lucide-react";
import type { LicenseTier, OssTool, PaidSaasTool } from "@/types/tool";
import { ALL_CATEGORIES } from "@/data/tools";
import {
  CATALOG_STATS,
  alternativePath,
  categoryPath,
  getOrderedAlternatives,
  getToolsByCategory,
  licenseTierLabel,
  licenseTierShort,
  toolPath,
  toolHardwareSummary,
} from "@/lib/catalog";
import { formatInr, formatStars } from "@/lib/utils";
import { ToolLocalActions } from "@/components/ToolLocalActions";

export function Breadcrumbs({
  items,
}: {
  items: Array<{ name: string; path?: string }>;
}) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-[#8F8F98]">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.name}-${index}`} className="flex items-center gap-2">
              {item.path && !isLast ? (
                <Link
                  href={item.path}
                  className="transition-colors hover:text-[#FACC15]"
                >
                  {item.name}
                </Link>
              ) : (
                <span
                  className={isLast ? "text-[#D4D4D8]" : undefined}
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.name}
                </span>
              )}
              {!isLast && (
                <span aria-hidden="true" className="text-white/20">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function LicenseBadge({
  tier,
  label,
}: {
  tier: LicenseTier;
  label?: string;
}) {
  const cls =
    tier === "true-oss"
      ? "border-[#FACC15]/35 bg-[#FACC15]/[0.08] text-[#FACC15]"
      : tier === "copyleft"
        ? "border-[#EF4444]/35 bg-[#EF4444]/[0.08] text-[#F87171]"
        : "border-[#F59E0B]/35 bg-[#F59E0B]/[0.08] text-[#FBBF24]";
  return (
    <span
      title={licenseTierLabel(tier)}
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] uppercase ${cls}`}
    >
      {label ?? licenseTierShort(tier)}
    </span>
  );
}

export function CategoryNav({ activeSlug }: { activeSlug?: string }) {
  return (
    <nav aria-label="Tool categories" className="flex flex-wrap gap-2">
      {ALL_CATEGORIES.map((category) => {
        const slug = categoryPath(category).split("/").pop() ?? "";
        const active = slug === activeSlug;
        return (
          <Link
            key={category}
            href={categoryPath(category)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
              active
                ? "border-[#FACC15]/60 bg-[#FACC15]/10 text-[#FACC15]"
                : "border-white/[0.08] bg-white/[0.02] text-[#A1A1AA] hover:border-[#FACC15]/35 hover:text-white"
            }`}
          >
            {category}
            <span className="font-mono text-[10px] text-[#8F8F98]">
              {getToolsByCategory(category).length}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function ToolListCard({
  tool,
  showCategory = true,
}: {
  tool: OssTool;
  showCategory?: boolean;
}) {
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FACC15]/35 hover:bg-[#101014]">
      <div className="flex flex-wrap items-center gap-2">
        {showCategory && (
          <Link
            href={categoryPath(tool.category)}
            className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase transition-colors hover:text-[#FACC15]"
          >
            {tool.category}
          </Link>
        )}
        <LicenseBadge tier={tool.licenseTier} />
        {tool.isChinaOss && (
          <span className="rounded-full border border-white/[0.1] px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-[#D4D4D8] uppercase">
            China OSS
          </span>
        )}
      </div>

      <h3 className="mt-2 text-[18px] font-semibold tracking-tight text-white">
        <Link
          href={toolPath(tool.slug)}
          className="transition-colors group-hover:text-[#FACC15]"
        >
          {tool.name}
        </Link>
      </h3>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#8F8F98]">
        {tool.tagline}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-white/[0.06] pt-3 text-[12px]">
        <div>
          <dt className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
            License
          </dt>
          <dd className="mt-0.5 text-[#D4D4D8]">{tool.licenseType}</dd>
        </div>
        <div>
          <dt className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
            Hardware
          </dt>
          <dd className="mt-0.5 text-[#D4D4D8]">
            {tool.gpuRequired
              ? `GPU · ${tool.minRamGb}GB+`
              : `${tool.minRamGb}GB+ RAM`}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
            GitHub stars
          </dt>
          <dd className="mt-0.5 flex items-center gap-1 text-[#D4D4D8]">
            <Github className="h-3 w-3 text-[#8F8F98]" aria-hidden="true" />
            {formatStars(tool.githubStars)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[9.5px] tracking-[0.12em] text-[#6F6F78] uppercase">
            Replaces
          </dt>
          <dd className="mt-0.5 truncate text-[#D4D4D8]" title={tool.replacesDisplay}>
            {tool.replacesDisplay}
          </dd>
        </div>
      </dl>

      <ToolLocalActions
        slug={tool.slug}
        name={tool.name}
        hasDocker={Boolean(tool.dockerServiceSnippet)}
        websiteUrl={tool.websiteUrl || tool.githubUrl}
        variant="list"
      />

      <div className="mt-4 flex items-center justify-between gap-3 pt-1">
        <span className="font-mono text-[11px] text-[#4ADE80]">
          saves ~{formatInr(tool.estimatedSavingsInr)}/mo
        </span>
        <Link
          href={toolPath(tool.slug)}
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#FACC15] transition-colors hover:text-white"
        >
          Details
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function PaidSwapCard({ paid }: { paid: PaidSaasTool }) {
  const alternatives = getOrderedAlternatives(paid);
  const primary = alternatives[0];
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FACC15]/35 hover:bg-[#101014]">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
          {paid.category}
        </span>
        <span className="rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-[#8F8F98]">
          {alternatives.length} free {alternatives.length === 1 ? "swap" : "swaps"}
        </span>
      </div>

      <h3 className="mt-2 text-[18px] font-semibold tracking-tight text-white">
        <Link
          href={alternativePath(paid.slug)}
          className="transition-colors group-hover:text-[#FACC15]"
        >
          Free alternatives to {paid.name}
        </Link>
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#8F8F98]">
        {paid.shortDesc} · about {formatInr(paid.monthlyCostInr)}/mo
      </p>

      {primary && (
        <div className="mt-4 rounded-xl border border-[#FACC15]/15 bg-[#FACC15]/[0.04] p-3">
          <p className="font-mono text-[9.5px] tracking-[0.12em] text-[#FACC15] uppercase">
            Best free swap
          </p>
          <p className="mt-1 text-[14px] font-semibold text-white">
            {primary.name}
          </p>
          <p className="mt-0.5 text-[12px] text-[#8F8F98]">
            {primary.licenseType} · {toolHardwareSummary(primary)}
          </p>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        <span className="font-mono text-[11px] text-[#4ADE80]">
          save ~{formatInr(paid.monthlyCostInr * 12)}/yr
        </span>
        <Link
          href={alternativePath(paid.slug)}
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#FACC15] transition-colors hover:text-white"
        >
          Compare
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function CatalogStatsRow() {
  const stats = [
    { value: CATALOG_STATS.tools, label: "open-source tools" },
    { value: CATALOG_STATS.paidTools, label: "paid apps swapped" },
    { value: CATALOG_STATS.dockerSnippets, label: "Docker snippets" },
    { value: CATALOG_STATS.eightGbReady, label: "fit 8GB RAM" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3"
        >
          <dt className="order-2 font-mono text-[10px] tracking-[0.12em] text-[#8F8F98] uppercase">
            {stat.label}
          </dt>
          <dd className="font-mono text-[26px] font-bold tracking-tight text-[#FACC15]">
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
