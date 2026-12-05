import localData from "../data/local-themes.json";
import registryData from "../data/registry-index.json";
import type { ThemeRecord } from "../types";

export function buildInitialCatalog(): ThemeRecord[] {
  const builtins: ThemeRecord[] = (localData.builtins as any[]).map((t) => ({
    ...t,
    loaded: true,
  }));

  const locals: ThemeRecord[] = (localData.locals as any[]).map((t) => ({
    ...t,
    loaded: true,
  }));

  const registry: ThemeRecord[] = (registryData as any[]).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    source: "registry" as const,
    author: r.author,
    repoOwner: r.repoOwner,
    repoName: r.repoName,
    repoUrl: r.repoUrl,
    addedAt: r.addedAt,
    installCmd:
      r.repoUrl && String(r.installCmd || "").indexOf("http") === -1
        ? `omarchy theme install ${r.repoUrl}`
        : r.installCmd,
    previewUrl: r.previewUrl,
    modeHint: r.modeHint ?? null,
    swatches: Array.isArray(r.swatches) ? r.swatches : [],
    hasIntro: Boolean(r.hasIntro),
    hasLoop: Boolean(r.hasLoop),
    backgrounds: Array.isArray(r.backgrounds) ? r.backgrounds : [],
    files: r.files ?? null,
    loaded: Boolean(r.loaded && r.files),
  }));

  return [...builtins, ...locals, ...registry];
}

export const DEFAULT_THEME_ID = "builtin:lumon";
export const DEFAULT_COMPARE_B_ID = "builtin:catppuccin";
