import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  Columns2,
  Film,
  FolderOpen,
  Github,
  Loader2,
  Moon,
  Search,
  Sparkles,
  Star,
  Sun,
  X,
} from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../types";

type FilterTab =
  | "all"
  | "builtin"
  | "featured"
  | "local"
  | "registry"
  | "dark"
  | "light"
  | "animated";

type SortMode = "default" | "stars" | "newest" | "name";

const PAGE_SIZE = 60;

interface ThemeCatalogDrawerProps {
  open: boolean;
  themes: ThemeRecord[];
  activeThemeId: string;
  compareTargetLabel?: string | null;
  compiled: CompiledTheme;
  loadingThemeId: string | null;
  registryLoading?: boolean;
  onClose: () => void;
  onSelectTheme: (theme: ThemeRecord) => void;
  onCompareWithTheme: (theme: ThemeRecord) => void;
  onLoadGitHubUrl: (url: string) => Promise<void>;
  onLoadDroppedFolder: (files: FileList) => Promise<void>;
}

export const ThemeCatalogDrawer: React.FC<ThemeCatalogDrawerProps> = ({
  open,
  themes,
  activeThemeId,
  compareTargetLabel = null,
  compiled,
  loadingThemeId,
  registryLoading = false,
  onClose,
  onSelectTheme,
  onCompareWithTheme,
  onLoadGitHubUrl,
  onLoadDroppedFolder,
}) => {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [tab, setTab] = useState<FilterTab>("all");
  const [sort, setSort] = useState<SortMode>("default");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [ghInput, setGhInput] = useState("");
  const [ghBusy, setGhBusy] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    let builtin = 0;
    let featured = 0;
    let local = 0;
    let registry = 0;
    let animated = 0;
    let dark = 0;
    let light = 0;
    for (const t of themes) {
      if (t.source === "builtin") builtin++;
      else if (t.source === "local" || t.source === "custom") local++;
      else if (t.source === "registry") registry++;
      if (t.featured) featured++;
      if (t.hasIntro || t.hasLoop) animated++;
      if (t.modeHint === "light") light++;
      else if (t.modeHint === "dark") dark++;
    }
    return { all: themes.length, builtin, featured, local, registry, animated, dark, light };
  }, [themes]);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const list = themes.filter((t) => {
      if (tab === "builtin" && t.source !== "builtin") return false;
      if (tab === "featured" && !t.featured) return false;
      if (tab === "local" && t.source !== "local" && t.source !== "custom") return false;
      if (tab === "registry" && t.source !== "registry") return false;
      if (tab === "animated" && !t.hasIntro && !t.hasLoop) return false;
      if (tab === "dark" && t.modeHint !== "dark") return false;
      if (tab === "light" && t.modeHint !== "light") return false;
      if (!q) return true;
      if (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q)
      ) {
        return true;
      }
      if (t.description && t.description.toLowerCase().includes(q)) return true;
      if (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(q))) return true;
      return false;
    });

    if (sort === "default") return list;

    const sorted = list.slice();
    if (sort === "stars") {
      sorted.sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.name.localeCompare(b.name));
    } else if (sort === "newest") {
      sorted.sort((a, b) => {
        const da = a.addedAt || "";
        const db = b.addedAt || "";
        if (da !== db) return db.localeCompare(da);
        return a.name.localeCompare(b.name);
      });
    } else if (sort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    }
    return sorted;
  }, [themes, deferredQuery, tab, sort]);

  useEffect(() => {
    if (open) {
      setCursor(0);
      setVisibleCount(PAGE_SIZE);
      setGhError(null);
      window.setTimeout(() => searchRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setCursor(0);
    setVisibleCount(PAGE_SIZE);
    if (gridRef.current) gridRef.current.scrollTop = 0;
  }, [deferredQuery, tab, sort]);

  // Expand rendered slice automatically when approaching the bottom of the grid
  useEffect(() => {
    if (!open) return;
    const root = gridRef.current;
    const target = sentinelRef.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE));
        }
      },
      { root, rootMargin: "420px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [open, filtered.length, visibleCount]);

  // Keep cursor card visible if keyboard navigating past current slice
  useEffect(() => {
    if (cursor >= visibleCount - 8 && visibleCount < filtered.length) {
      setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE));
    }
  }, [cursor, visibleCount, filtered.length]);

  if (!open) return null;

  const { shell, palette } = compiled;
  const visibleThemes = filtered.slice(0, visibleCount);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (document.activeElement?.getAttribute("data-gh-input") === "true") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(filtered.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter" && filtered[cursor]) {
      e.preventDefault();
      onSelectTheme(filtered[cursor]);
    }
  };

  const handleGhSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ghInput.trim() || ghBusy) return;
    setGhBusy(true);
    setGhError(null);
    try {
      await onLoadGitHubUrl(ghInput);
      setGhInput("");
    } catch (err: any) {
      setGhError(err?.message || "Failed to load theme from GitHub.");
    } finally {
      setGhBusy(false);
    }
  };

  const tabItems: Array<[FilterTab, string]> = [
    ["all", `All (${counts.all})`],
    ["builtin", `Built-in (${counts.builtin})`],
    ...(counts.featured > 0 ? ([["featured", `Featured (${counts.featured})`]] as Array<[FilterTab, string]>) : []),
    ["animated", `Animated (${counts.animated})`],
    ...(counts.local > 0 ? ([["local", `Installed (${counts.local})`]] as Array<[FilterTab, string]>) : []),
    ["registry", `Community (${counts.registry})`],
    ["dark", `Dark (${counts.dark})`],
    ["light", `Light (${counts.light})`],
  ];

  return (
    <div
      className="modal-scrim"
      style={{ backgroundColor: `${palette.darkerBackground}b8` }}
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="catalog-modal"
        style={{
          backgroundColor: shell.menuBg,
          color: shell.menuText,
          borderColor: palette.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="catalog-header" style={{ borderColor: `${palette.muted}3a` }}>
          <div className="catalog-title-block">
            <h2 style={{ color: palette.brightForeground }}>
              {compareTargetLabel ? `Choose Theme for ${compareTargetLabel}` : "Omarchy Theme Playground"}
            </h2>
            <span style={{ color: palette.lightForeground }}>
              {counts.all} themes
              {registryLoading ? " (loading community registry...)" : ""} · Renders directly from real theme files in Rust/WASM · ↑↓ Enter to apply
            </span>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            style={{ color: palette.muted }}
            aria-label="Close catalog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Search + Open Custom Source */}
        <div className="catalog-controls" style={{ borderColor: `${palette.muted}33` }}>
          <div
            className="catalog-search-box"
            style={{
              backgroundColor: palette.darkerBackground,
              borderColor: `${palette.muted}55`,
            }}
          >
            <Search size={14} style={{ color: palette.muted }} />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${counts.all} themes by name, author, tag, or description...`}
              style={{ color: palette.brightForeground, caretColor: palette.accent }}
            />
            {query && (
              <span className="catalog-match-count" style={{ color: palette.muted }}>
                {filtered.length}
              </span>
            )}
            {query && (
              <button
                type="button"
                className="clear-inline-btn"
                onClick={() => setQuery("")}
                style={{ color: palette.muted }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <form className="catalog-gh-form" onSubmit={handleGhSubmit}>
            <div
              className="catalog-search-box"
              style={{
                backgroundColor: palette.darkerBackground,
                borderColor: `${palette.muted}55`,
              }}
            >
              <Github size={14} style={{ color: palette.muted }} />
              <input
                data-gh-input="true"
                type="text"
                value={ghInput}
                onChange={(e) => setGhInput(e.target.value)}
                placeholder="Paste GitHub repo (owner/omarchy-foo-theme)..."
                style={{ color: palette.brightForeground, caretColor: palette.accent }}
              />
            </div>
            <button
              type="submit"
              className="catalog-action-btn"
              disabled={ghBusy || !ghInput.trim()}
              style={{
                backgroundColor: palette.accent,
                color: palette.background,
              }}
            >
              {ghBusy ? <Loader2 size={13} className="spin" /> : "Load"}
            </button>
            <button
              type="button"
              className="catalog-action-btn is-secondary"
              onClick={() => folderInputRef.current?.click()}
              title="Open a local Omarchy theme folder directly in the browser"
              style={{
                borderColor: `${palette.muted}66`,
                color: palette.foreground,
              }}
            >
              <FolderOpen size={13} />
              <span>Local Folder</span>
            </button>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              style={{ display: "none" }}
              onChange={async (e) => {
                if (e.target.files && e.target.files.length > 0) {
                  try {
                    await onLoadDroppedFolder(e.target.files);
                  } catch (err: any) {
                    setGhError(err?.message || "Could not load folder.");
                  }
                  e.target.value = "";
                }
              }}
            />
          </form>

          {ghError && (
            <div className="catalog-error" style={{ color: palette.red }}>
              {ghError}
            </div>
          )}

          {/* Filter pills + Sort */}
          <div className="catalog-tabs-row">
            <div className="catalog-tabs">
              {tabItems.map(([id, label]) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`catalog-tab ${active ? "is-active" : ""}`}
                    onClick={() => setTab(id)}
                    style={{
                      backgroundColor: active ? palette.accent : "transparent",
                      color: active ? palette.background : palette.lightForeground,
                      borderColor: active ? palette.accent : `${palette.muted}44`,
                    }}
                  >
                    {id === "featured" && <Sparkles size={11} />}
                    {id === "dark" && <Moon size={11} />}
                    {id === "light" && <Sun size={11} />}
                    {id === "animated" && <Film size={11} />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <label
              className="catalog-sort"
              style={{
                borderColor: `${palette.muted}44`,
                backgroundColor: palette.darkerBackground,
                color: palette.lightForeground,
              }}
              title="Sort themes"
            >
              <ArrowDownUp size={11} style={{ color: palette.muted }} />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                style={{ color: palette.foreground }}
                aria-label="Sort themes"
              >
                <option value="default">Curated</option>
                <option value="stars">Most Stars</option>
                <option value="newest">Newest</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {/* Grid of themes */}
        <div className="catalog-grid" ref={gridRef}>
          {visibleThemes.map((t, idx) => {
            const isActive = t.id === activeThemeId;
            const isCursor = idx === cursor;
            const isLoading = t.id === loadingThemeId;
            return (
              <div
                key={t.id}
                className={`theme-card ${isActive ? "is-active" : ""} ${isCursor ? "is-cursor" : ""}`}
                style={{
                  backgroundColor: isActive ? palette.selection : palette.darkBackground,
                  borderColor: isActive
                    ? palette.accent
                    : isCursor
                    ? palette.foreground
                    : `${palette.muted}3a`,
                }}
                onMouseEnter={() => setCursor(idx)}
                onClick={() => onSelectTheme(t)}
                title={t.description || `${t.name} by ${t.author}`}
              >
                <div
                  className="theme-card-thumb"
                  style={{
                    backgroundColor: t.swatches[0] || palette.darkerBackground,
                  }}
                >
                  {t.previewUrl && (
                    <img
                      src={t.previewUrl}
                      alt={t.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  )}
                  <div className="theme-card-badges">
                    <span className="theme-card-badges-left">
                      {t.hasIntro ? (
                        <span
                          className="card-badge"
                          style={{ backgroundColor: palette.accent, color: palette.background }}
                        >
                          <Film size={9} /> INTRO
                        </span>
                      ) : t.hasLoop ? (
                        <span
                          className="card-badge"
                          style={{ backgroundColor: palette.cyan, color: palette.background }}
                        >
                          <Film size={9} /> LOOP
                        </span>
                      ) : null}
                      {t.featured && (
                        <span
                          className="card-badge"
                          style={{ backgroundColor: palette.yellow, color: palette.background }}
                        >
                          <Sparkles size={9} /> FEATURED
                        </span>
                      )}
                    </span>
                    <span
                      className="card-badge is-subtle"
                      style={{ backgroundColor: `${palette.darkerBackground}dd`, color: palette.foreground }}
                    >
                      {t.source}
                    </span>
                  </div>
                  {isLoading && (
                    <div className="theme-card-loading">
                      <Loader2 size={18} className="spin" />
                    </div>
                  )}
                </div>

                <div className="theme-card-meta">
                  <div className="theme-card-row">
                    <span className="theme-card-name" style={{ color: palette.brightForeground }}>
                      {t.name}
                    </span>
                    {!compareTargetLabel && !isActive && (
                      <button
                        type="button"
                        className="card-h2h-btn"
                        title={`Compare ${t.name} side-by-side`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onCompareWithTheme(t);
                        }}
                        style={{
                          color: palette.lightForeground,
                          borderColor: `${palette.muted}55`,
                        }}
                      >
                        <Columns2 size={11} />
                        <span>H2H</span>
                      </button>
                    )}
                  </div>
                  <div className="theme-card-sub">
                    <span className="theme-card-author" style={{ color: palette.lightForeground }}>
                      <span>{t.author}</span>
                      {typeof t.stars === "number" && t.stars > 0 && (
                        <span className="theme-card-stars" style={{ color: palette.yellow }}>
                          <Star size={9} />
                          {t.stars}
                        </span>
                      )}
                    </span>
                    {t.swatches.length > 0 && (
                      <span className="theme-card-swatches">
                        {t.swatches.slice(0, 5).map((hex, i) => (
                          <span
                            key={i}
                            className="mini-swatch"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {visibleCount < filtered.length && (
            <div ref={sentinelRef} className="catalog-more-sentinel">
              <button
                type="button"
                className="catalog-action-btn is-secondary"
                onClick={() => setVisibleCount((prev) => Math.min(filtered.length, prev + PAGE_SIZE))}
                style={{
                  borderColor: `${palette.muted}66`,
                  color: palette.lightForeground,
                }}
              >
                Showing {visibleThemes.length} of {filtered.length} themes — Load more
              </button>
            </div>
          )}

          {filtered.length === 0 && (
            <div className="catalog-empty" style={{ color: palette.muted }}>
              No themes matched &ldquo;{query}&rdquo;. Try pasting a GitHub repo URL above to load any community theme live.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
