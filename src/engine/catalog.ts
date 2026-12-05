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
    installCmd: r.installCmd,
    previewUrl: r.previewUrl,
    modeHint: null,
    swatches: [],
    hasIntro: false,
    hasLoop: false,
    backgrounds: [],
    files: null,
    loaded: false,
  }));

  return [...builtins, ...locals, ...registry];
}

export const DEFAULT_THEME_ID = "builtin:lumon";
export const DEFAULT_COMPARE_B_ID = "builtin:catppuccin";
