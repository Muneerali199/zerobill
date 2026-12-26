"use client";

import { useEffect, useState } from "react";
import { readExtraStack, toggleExtraStack } from "@/lib/stack";
import { ToolLocalActions } from "@/components/ToolLocalActions";

interface ToolPageLocalActionsProps {
  slug: string;
  name: string;
  hasDocker: boolean;
  websiteUrl: string;
}

export function ToolPageLocalActions({
  slug,
  name,
  hasDocker,
  websiteUrl,
}: ToolPageLocalActionsProps) {
  const [inStack, setInStack] = useState(false);

  useEffect(() => {
    setInStack(readExtraStack().includes(slug));
  }, [slug]);

  const handleToggleStack = () => {
    const next = toggleExtraStack(slug);
    setInStack(next.includes(slug));
  };

  return (
    <ToolLocalActions
      slug={slug}
      name={name}
      hasDocker={hasDocker}
      websiteUrl={websiteUrl}
      variant="page"
      inStack={inStack}
      onToggleStack={handleToggleStack}
    />
  );
}
