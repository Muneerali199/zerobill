import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { LenisProvider } from "@/components/LenisProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { LocalEngineProvider } from "@/components/LocalEngineProvider";
import { CookieConsent } from "@/components/CookieConsent";
import { Analytics } from "@/components/Analytics";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { JsonLd } from "@/components/JsonLd";
import {
  CREATOR,
  SITE_DESCRIPTION,
  SITE_TITLE_DEFAULT,
  buildSiteGraphJsonLd,
} from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ossvault.xyz"),
  applicationName: "OssVault",
  title: {
    default: SITE_TITLE_DEFAULT,
    template: "%s | OssVault",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "OssVault",
    "open source alternatives",
    "free open source alternatives to paid apps",
    "open source tool directory",
    "self-hosted open source apps",
    "free SaaS alternatives",
    "student developer tools",
    "docker-compose generator",
    "SaaS bill killer",
    "open source automation tools",
    "self-hosted daily life apps",
    "agent skills",
    "trending open source tools",
    "China OSS",
    "local AI tools",
    "free developer roadmaps",
  ],
  authors: [{ name: CREATOR.name, url: CREATOR.url }],
  creator: CREATOR.name,
  publisher: "OssVault",
  category: "technology",
  alternates: {
    canonical: "/",
    types: { "text/plain": "/llms.txt" },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "OssVault — Kill the Student SaaS Tax",
    description:
      "Stop paying ₹4,000–₹10,000/mo for developer SaaS. Discover 408 verified open-source swaps for dev, AI, automation & daily life — matched to your laptop RAM.",
    type: "website",
    siteName: "OssVault",
    locale: "en_US",
    url: "https://ossvault.xyz",
  },
  twitter: {
    card: "summary_large_image",
    site: "@Muneerali199",
    creator: "@Muneerali199",
    title: "OssVault — Kill the Student SaaS Tax",
    description:
      "408 verified open-source tools, 107 Docker snippets, hardware match and 1-click stack export. Free forever.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} dark`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#0A0A0A] text-white antialiased selection:bg-[#FACC15] selection:text-[#0A0A0A]"
        style={
          {
            "--font-jetbrains-mono": "var(--font-geist-mono)",
          } as React.CSSProperties
        }
      >
        <JsonLd data={buildSiteGraphJsonLd()} />
        <LenisProvider>
          <AuthProvider>
            <LocalEngineProvider>
              {children}
              <CookieConsent />
              <Analytics />
              <VercelAnalytics />
            </LocalEngineProvider>
          </AuthProvider>
        </LenisProvider>
      </body>
    </html>
  );
}
