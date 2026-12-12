import localData from "../data/local-themes.json";
import type { ThemeFiles, ThemeRecord } from "../types";

function normalizeFiles(raw: Partial<ThemeFiles> | null | undefined): ThemeFiles | null {
  if (!raw) return null;
  return {
    colorsToml: raw.colorsToml ?? "",
    alacrittyToml: raw.alacrittyToml ?? "",
    shellToml: raw.shellToml ?? "",
    hyprlandLua: raw.hyprlandLua ?? "",
    btopTheme: raw.btopTheme ?? "",
    chromiumTheme: raw.chromiumTheme ?? "",
  };
}

function normalizeRegistryRecord(r: any): ThemeRecord {
  const files = normalizeFiles(r.files);
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    source: "registry" as const,
    author: r.author,
    repoOwner: r.repoOwner,
    repoName: r.repoName,
    repoUrl: r.repoUrl,
    addedAt: r.addedAt ?? null,
    stars: typeof r.stars === "number" ? r.stars : 0,
    featured: Boolean(r.featured),
    description: typeof r.description === "string" ? r.description : undefined,
    tags: Array.isArray(r.tags) ? r.tags : undefined,
    installCmd:
      r.repoUrl && String(r.installCmd || "").indexOf("http") === -1
        ? `omarchy theme install ${r.repoUrl}`
        : r.installCmd,
    previewUrl: r.previewUrl ?? null,
    modeHint: r.modeHint ?? null,
    swatches: Array.isArray(r.swatches) ? r.swatches : [],
    hasIntro: Boolean(r.hasIntro),
    hasLoop: Boolean(r.hasLoop),
    backgrounds: Array.isArray(r.backgrounds) ? r.backgrounds : [],
    files,
    loaded: Boolean(r.loaded && files),
  };
}

export function buildInitialCatalog(): ThemeRecord[] {
  const builtins: ThemeRecord[] = (localData.builtins as any[]).map((t) => ({
    ...t,
    files: normalizeFiles(t.files),
    loaded: true,
  }));

  const locals: ThemeRecord[] = (localData.locals as any[]).map((t) => ({
    ...t,
    files: normalizeFiles(t.files),
    loaded: true,
  }));

  return [...builtins, ...locals];
}

let registryPromise: Promise<ThemeRecord[]> | null = null;

export function loadRegistryCatalog(): Promise<ThemeRecord[]> {
  if (!registryPromise) {
    registryPromise = fetch(`${import.meta.env.BASE_URL}data/registry-index.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((arr) => (Array.isArray(arr) ? arr.map(normalizeRegistryRecord) : []))
      .catch(() => []);
  }
  return registryPromise;
}

export const DEFAULT_THEME_ID = "builtin:lumon";
export const DEFAULT_COMPARE_B_ID = "builtin:catppuccin";
