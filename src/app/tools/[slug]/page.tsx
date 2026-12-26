import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Github,
  Globe,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { ALL_OSS_TOOLS } from "@/data/tools";
import {
  CATEGORY_COPY,
  alternativePath,
  categoryPath,
  formatIsoDate,
  getPaidForTool,
  getRelatedTools,
  getToolFaqs,
  licenseTierLabel,
  licenseTierShort,
  toolHardwareSummary,
  toolPath,
} from "@/lib/catalog";
import {
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildGraph,
  buildPageMetadata,
  truncateText,
} from "@/lib/seo";
import { formatInr, formatStars } from "@/lib/utils";
import { JsonLd } from "@/components/JsonLd";
import { Navbar } from "@/components/Navbar";
import { ToolPageLocalActions } from "@/components/ToolPageLocalActions";
import { Footer } from "@/components/Footer";
import {
  Breadcrumbs,
  LicenseBadge,
  ToolListCard,
} from "@/components/catalog/CatalogUI";

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_OSS_TOOLS.map((tool) => ({ slug: tool.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = ALL_OSS_TOOLS.find((candidate) => candidate.slug === slug);
  if (!tool) return {};
  const paidTools = getPaidForTool(tool);
  const title = paidTools.length
    ? truncateText(
        `${tool.name} — Free Open-Source Alternative to ${tool.replacesDisplay}`,
        68
      )
    : truncateText(`${tool.name} — Free Open-Source ${tool.category} Tool`, 68);
  const description = truncateText(
    `${tool.tagline} ${licenseTierShort(tool.licenseTier)} (${tool.licenseType}), ${toolHardwareSummary(tool).toLowerCase()}. Setup steps, install command${tool.dockerServiceSnippet ? ", Docker Compose snippet" : ""} and savings vs ${tool.replacesDisplay}.`,
    175
  );

  return buildPageMetadata({
    title,
    description,
    path: toolPath(tool.slug),
    keywords: [
      tool.name,
      `${tool.name} alternative`,
      `${tool.name} open source`,
      `${tool.name} self-hosted`,
      `free ${tool.category} tool`,
      `alternative to ${tool.replacesDisplay}`,
    ],
    type: "article",
    imageTitle: `${tool.name} — free alternative to ${tool.replacesDisplay}`,
    imageSubtitle: `${tool.tagline} · ${tool.licenseType} · ${toolHardwareSummary(tool)}`,
    imageTag: tool.category,
  });
}

export default async function ToolPage({ params }: PageProps) {
  const { slug } = await params;
  const tool = ALL_OSS_TOOLS.find((candidate) => candidate.slug === slug);
  if (!tool) notFound();

  const paidTools = getPaidForTool(tool);
  const faqs = getToolFaqs(tool);
  const related = getRelatedTools(tool, 6);
  const pageUrl = absoluteUrl(toolPath(tool.slug));
  const breadcrumbId = `${pageUrl}#breadcrumb`;
  const faqId = `${pageUrl}#faq`;
  const softwareId = `${pageUrl}#software`;
  const fits8Gb = !tool.gpuRequired && tool.minRamGb <= 8;
  const isOpenSource = tool.licenseTier !== "source-available";
  const pageTitle = paidTools.length
    ? `${tool.name} — Free Open-Source Alternative to ${tool.replacesDisplay}`
    : `${tool.name} — Free Open-Source ${tool.category} Tool`;
  const hardwareSentence = tool.gpuRequired
    ? `It needs at least ${tool.minRamGb}GB RAM and a dedicated GPU.`
    : tool.minRamGb <= 8
      ? `It runs on an 8GB RAM laptop (minimum ${tool.minRamGb}GB RAM, no GPU) and has been tested on ${tool.testedHardware.join(", ")}.`
      : `It needs at least ${tool.minRamGb}GB RAM with no dedicated GPU.`;

  const facts: Array<{ label: string; value: string }> = [
    { label: "License", value: `${tool.licenseType} · ${licenseTierShort(tool.licenseTier)}` },
    { label: "License tier", value: licenseTierLabel(tool.licenseTier) },
    { label: "GitHub stars", value: formatStars(tool.githubStars) },
    { label: "Last commit", value: formatIsoDate(tool.lastCommitAt) },
    { label: "Open issues", value: String(tool.openIssues) },
    { label: "Origin", value: tool.originRegion },
    { label: "Minimum RAM", value: `${tool.minRamGb} GB` },
    { label: "Storage", value: `${tool.storageGb} GB` },
    { label: "GPU required", value: tool.gpuRequired ? "Yes" : "No" },
    {
      label: "Apple Silicon",
      value: tool.macSiliconNative ? "Native / supported" : "Not listed as native",
    },
    { label: "Self-host cost", value: tool.selfHostCostNote },
    {
      label: "Estimated savings",
      value: `${formatInr(tool.estimatedSavingsInr)}/mo (${formatInr(tool.estimatedSavingsInr * 12)}/yr)`,
    },
  ];

  return (
    <div className="min-h-screen bg-[#08080a] text-white">
      <Navbar />
      <JsonLd
        data={buildGraph([
          {
            "@type": "WebPage",
            "@id": `${pageUrl}#webpage`,
            url: pageUrl,
            name: pageTitle,
            description: tool.tagline,
            isPartOf: { "@id": `${SITE_URL}/#website` },
            about: { "@id": softwareId },
            mainEntity: { "@id": softwareId },
            breadcrumb: { "@id": breadcrumbId },
            dateModified: tool.lastCommitAt,
            inLanguage: "en",
          },
          {
            "@type": "SoftwareApplication",
            "@id": softwareId,
            name: tool.name,
            description: tool.tagline,
            url: pageUrl,
            sameAs: [tool.githubUrl, tool.websiteUrl].filter(Boolean),
            codeRepository: tool.githubUrl,
            applicationCategory: tool.category,
            operatingSystem: tool.macSiliconNative
              ? "macOS (Apple Silicon), Linux, Windows"
              : "Linux, Windows, macOS",
            softwareRequirements: `${tool.minRamGb} GB RAM minimum; ${tool.storageGb} GB storage${tool.gpuRequired ? "; dedicated GPU required" : "; no GPU required"}`,
            storageRequirements: `${tool.storageGb} GB`,
            license: tool.licenseType,
            isAccessibleForFree: true,
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "USD",
              description: "Free to self-host",
            },
            mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
          },
          buildBreadcrumbJsonLd(
            [
              { name: "Home", path: "/" },
              { name: "Open-source tools", path: "/tools" },
              { name: tool.category, path: categoryPath(tool.category) },
              { name: tool.name, path: toolPath(tool.slug) },
            ],
            breadcrumbId
          ),
          buildFaqJsonLd(faqs, faqId),
        ])}
      />

      <main>
        <section className="relative isolate overflow-hidden border-b border-white/[0.08]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="zb-grid-bg zb-grid-fade absolute inset-0 opacity-60" />
            <div className="absolute -top-44 right-[-10%] h-[520px] w-[520px] rounded-full bg-[#FACC15]/[0.09] blur-[140px]" />
          </div>
          <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6 sm:py-14">
            <Breadcrumbs
              items={[
                { name: "Home", path: "/" },
                { name: "Tools", path: "/tools" },
                { name: tool.category, path: categoryPath(tool.category) },
                { name: tool.name },
              ]}
            />

            <div className="mt-7 flex flex-wrap items-center gap-2">
              <Link
                href={categoryPath(tool.category)}
                className="rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-[#D4D4D8] uppercase transition-colors hover:border-[#FACC15]/40 hover:text-[#FACC15]"
              >
                {tool.category}
              </Link>
              <LicenseBadge tier={tool.licenseTier} />
              {tool.isChinaOss && (
                <span className="rounded-full border border-[#FACC15]/30 bg-[#FACC15]/[0.06] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#FACC15] uppercase">
                  China OSS
                </span>
              )}
              {fits8Gb && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/[0.07] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#4ADE80] uppercase">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  8GB RAM ready
                </span>
              )}
            </div>

            <h1 className="zb-display mt-5 max-w-5xl text-[clamp(2.4rem,6vw,4.8rem)] text-white">
              {tool.name}
            </h1>
            <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-[#D4D4D8] sm:text-[19px]">
              {tool.tagline}
            </p>

            <div className="mt-7 max-w-4xl rounded-2xl border border-[#FACC15]/25 bg-[#FACC15]/[0.05] p-5 sm:p-6">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#FACC15] uppercase">
                Quick answer
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#E4E4E7] sm:text-[16px]">
                <strong className="text-white">{tool.name}</strong> is a free{" "}
                {isOpenSource ? "open-source" : "source-available"}{" "}
                {tool.category.toLowerCase()} tool
                {paidTools.length > 0
                  ? ` that replaces ${tool.replacesDisplay}.`
                  : `, listed as a swap for ${tool.replacesDisplay}.`}{" "}
                It is released under {tool.licenseType} ({licenseTierShort(tool.licenseTier)}).{" "}
                {hardwareSentence}
                {tool.estimatedSavingsInr > 0
                  ? ` The estimated saving is about ${formatInr(tool.estimatedSavingsInr)} per month (${formatInr(tool.estimatedSavingsInr * 12)} per year).`
                  : ""}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {tool.githubUrl && (
                  <a
                    href={tool.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 text-[12.5px] font-bold text-[#08080a] transition-colors hover:bg-white"
                  >
                    <Github className="h-3.5 w-3.5" aria-hidden="true" />
                    GitHub repo
                  </a>
                )}
                {tool.websiteUrl && (
                  <a
                    href={tool.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] px-4 py-2 text-[12.5px] font-semibold text-[#E4E4E7] transition-colors hover:border-[#FACC15]/45 hover:text-white"
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    Official site
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                <Link
                  href="/alternatives"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] px-4 py-2 text-[12.5px] font-semibold text-[#E4E4E7] transition-colors hover:border-[#FACC15]/45 hover:text-white"
                >
                  All paid-app swaps
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <ToolPageLocalActions
                slug={tool.slug}
                name={tool.name}
                hasDocker={Boolean(tool.dockerServiceSnippet)}
                websiteUrl={tool.websiteUrl || tool.githubUrl}
              />
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-[1180px] gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="min-w-0">
            <section>
              <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-[30px]">
                What is {tool.name}?
              </h2>
              <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-[#A1A1AA]">
                <p>
                  {tool.name} is a {tool.category.toLowerCase()} tool from{" "}
                  {tool.originRegion}. Its license is {tool.licenseType} (
                  {licenseTierLabel(tool.licenseTier).toLowerCase()}).{" "}
                  {tool.licenseNote}
                </p>
                <p>
                  OssVault maps {tool.name} as a free replacement for{" "}
                  {tool.replacesDisplay}
                  {paidTools.length > 0
                    ? `, covering ${paidTools
                        .map(
                          (paid) =>
                            `${paid.name} (about ${formatInr(paid.monthlyCostInr)}/month)`
                        )
                        .join(", ")}`
                    : ""}
                  . {toolHardwareSummary(tool)}; the hardware label is{" "}
                  {tool.hardwareLabel}. The self-hosting cost note is:{" "}
                  {tool.selfHostCostNote}.
                </p>
                {tool.chinaVaultNote && (
                  <p>
                    China OSS note: {tool.chinaVaultNote}
                  </p>
                )}
                <p>{CATEGORY_COPY[tool.category]}</p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 text-[12px] text-[#8F8F98]">
                <span className="rounded-full border border-white/[0.08] px-3 py-1">
                  GitHub: {formatStars(tool.githubStars)} stars
                </span>
                <span className="rounded-full border border-white/[0.08] px-3 py-1">
                  Last commit: {formatIsoDate(tool.lastCommitAt)}
                </span>
                <span className="rounded-full border border-white/[0.08] px-3 py-1">
                  {tool.openIssues} open issues
                </span>
                <span className="rounded-full border border-white/[0.08] px-3 py-1">
                  {tool.storageGb} GB storage
                </span>
              </div>
            </section>

            <section className="mt-12">
              <h2 className="flex items-center gap-2 text-[26px] font-semibold tracking-tight text-white sm:text-[30px]">
                <Terminal className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
                How to install and set up {tool.name}
              </h2>
              <ol className="mt-5 space-y-3">
                {tool.englishSetupSteps.map((step, index) => (
                  <li
                    key={`${tool.slug}-step-${index}`}
                    className="flex gap-3 rounded-xl border border-white/[0.07] bg-[#0c0c0f] p-4 text-[14.5px] leading-relaxed text-[#D4D4D8]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FACC15] font-mono text-[11px] font-bold text-[#08080a]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-6">
                <h3 className="font-mono text-[11px] tracking-[0.16em] text-[#8F8F98] uppercase">
                  Install command
                </h3>
                <pre className="mt-2 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#060607] p-4 font-mono text-[13px] leading-relaxed text-[#FACC15]">
                  <code>{tool.installCommand}</code>
                </pre>
              </div>

              {tool.dockerServiceSnippet && (
                <div className="mt-6">
                  <h3 className="font-mono text-[11px] tracking-[0.16em] text-[#8F8F98] uppercase">
                    Docker Compose service
                    {tool.dockerPort ? ` · port ${tool.dockerPort}` : ""}
                  </h3>
                  <pre className="mt-2 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#060607] p-4 font-mono text-[12.5px] leading-relaxed text-[#D4D4D8]">
                    <code>{tool.dockerServiceSnippet}</code>
                  </pre>
                  {tool.dockerEnvExample && (
                    <p className="mt-2 text-[13px] leading-relaxed text-[#8F8F98]">
                      Environment variables example:{" "}
                      <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[12px] text-[#D4D4D8]">
                        {tool.dockerEnvExample}
                      </code>
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="mt-12">
              <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-[30px]">
                What does {tool.name} replace?
              </h2>
              {paidTools.length > 0 ? (
                <>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#A1A1AA]">
                    {tool.name} is listed as a free alternative to{" "}
                    {tool.replacesDisplay}. Compare every option on the matching
                    swap pages:
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {paidTools.map((paid) => (
                      <Link
                        key={paid.slug}
                        href={alternativePath(paid.slug)}
                        className="group rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-4 transition-colors hover:border-[#FACC15]/35"
                      >
                        <p className="font-mono text-[10px] tracking-[0.14em] text-[#8F8F98] uppercase">
                          {paid.category} · ~{formatInr(paid.monthlyCostInr)}/mo
                        </p>
                        <p className="mt-1 flex items-center justify-between gap-2 text-[16px] font-semibold text-white group-hover:text-[#FACC15]">
                          Free alternatives to {paid.name}
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-[#FACC15]"
                            aria-hidden="true"
                          />
                        </p>
                        <p className="mt-1 text-[13px] text-[#8F8F98]">
                          {paid.shortDesc}
                        </p>
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-[15px] leading-relaxed text-[#A1A1AA]">
                  {tool.name} is a standalone {tool.category.toLowerCase()} tool.
                  Its closest paid equivalents are {tool.replacesDisplay}. Browse{" "}
                  <Link
                    href="/alternatives"
                    className="text-[#FACC15] underline underline-offset-4 hover:text-white"
                  >
                    all paid-app alternatives
                  </Link>{" "}
                  to compare other swaps.
                </p>
              )}
            </section>

            <section className="mt-12" id="faq">
              <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-[30px]">
                {tool.name} FAQ
              </h2>
              <div className="mt-5 space-y-5">
                {faqs.map((faq) => (
                  <div
                    key={faq.question}
                    className="rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-5"
                  >
                    <h3 className="text-[16px] font-semibold text-white">
                      {faq.question}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-[#A1A1AA]">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-12">
              <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-[30px]">
                Related open-source tools
              </h2>
              <p className="mt-2 text-[14px] text-[#8F8F98]">
                Alternatives with overlapping paid replacements or in the same{" "}
                <Link
                  href={categoryPath(tool.category)}
                  className="text-[#FACC15] underline underline-offset-4 hover:text-white"
                >
                  {tool.category}
                </Link>{" "}
                category.
              </p>
              <ul className="mt-5 grid list-none gap-4 p-0 sm:grid-cols-2">
                {related.map((relatedTool) => (
                  <li key={relatedTool.slug}>
                    <ToolListCard tool={relatedTool} />
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-5">
              <h2 className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#FACC15] uppercase">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                At a glance
              </h2>
              <dl className="mt-4 space-y-3">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="border-b border-white/[0.06] pb-3 last:border-b-0 last:pb-0"
                  >
                    <dt className="font-mono text-[10px] tracking-[0.12em] text-[#6F6F78] uppercase">
                      {fact.label}
                    </dt>
                    <dd className="mt-0.5 text-[13.5px] leading-relaxed text-[#E4E4E7]">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c0f] p-5">
              <h2 className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#FACC15] uppercase">
                <Cpu className="h-4 w-4" aria-hidden="true" />
                Source links
              </h2>
              <div className="mt-4 space-y-2.5 text-[13.5px]">
                {tool.githubUrl && (
                  <a
                    href={tool.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 text-[#D4D4D8] transition-colors hover:text-[#FACC15]"
                  >
                    <span className="truncate">{tool.githubUrl.replace(/^https?:\/\//, "")}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}
                {tool.websiteUrl && (
                  <a
                    href={tool.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 text-[#D4D4D8] transition-colors hover:text-[#FACC15]"
                  >
                    <span className="truncate">{tool.websiteUrl.replace(/^https?:\/\//, "")}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}
                <Link
                  href={categoryPath(tool.category)}
                  className="flex items-center justify-between gap-2 text-[#D4D4D8] transition-colors hover:text-[#FACC15]"
                >
                  <span>More {tool.category} tools</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  href="/tools"
                  className="flex items-center justify-between gap-2 text-[#D4D4D8] transition-colors hover:text-[#FACC15]"
                >
                  <span>All {ALL_OSS_TOOLS.length} open-source tools</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#FACC15]/25 bg-[#FACC15]/[0.05] p-5">
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#FACC15] uppercase">
                Build your free stack
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-[#E4E4E7]">
                Pick the paid apps you use, swap in {tool.name} and other
                open-source tools, and export one docker-compose.yml.
              </p>
              <Link
                href="/#stack-builder"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-4 py-2 text-[12.5px] font-bold text-[#08080a] transition-colors hover:bg-white"
              >
                Open stack builder
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
