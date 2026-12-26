const STACK_STORAGE_KEY = "ossvault.stack.extra.v1";

export function readExtraStack(): string[] {
  try {
    const raw = window.localStorage.getItem(STACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string => typeof item === "string" && item.length > 0
    );
  } catch {
    return [];
  }
}

export function writeExtraStack(slugs: string[]): void {
  try {
    window.localStorage.setItem(STACK_STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // Private mode or blocked storage; the current page still works.
  }
}

export function toggleExtraStack(slug: string): string[] {
  const current = readExtraStack();
  const next = current.includes(slug)
    ? current.filter((item) => item !== slug)
    : [...current, slug];
  writeExtraStack(next);
  return next;
}
