import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Columns2,
  Film,
  FolderOpen,
  Github,
  Loader2,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../types";

type FilterTab = "all" | "builtin" | "local" | "registry" | "dark" | "light" | "animated";

interface ThemeCatalogDrawerProps {
  open: boolean;
  themes: ThemeRecord[];
  activeThemeId: string;
  compareTargetLabel?: string | null;
  compiled: CompiledTheme;
  loadingThemeId: string | null;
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
  onClose,
  onSelectTheme,
  onCompareWithTheme,
  onLoadGitHubUrl,
  onLoadDroppedFolder,
}) => {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<FilterTab>("all");
  const [ghInput, setGhInput] = useState("");
  const [ghBusy, setGhBusy] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    let builtin = 0;
    let local = 0;
    let registry = 0;
    let animated = 0;
    for (const t of themes) {
      if (t.source === "builtin") builtin++;
      else if (t.source === "local") local++;
      else if (t.source === "registry") registry++;
      if (t.hasIntro || t.hasLoop) animated++;
    }
    return { all: themes.length, builtin, local, registry, animated };
  }, [themes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return themes.filter((t) => {
      if (tab === "builtin" && t.source !== "builtin") return false;
      if (tab === "local" && t.source !== "local" && t.source !== "custom") return false;
      if (tab === "registry" && t.source !== "registry") return false;
      if (tab === "animated" && !t.hasIntro && !t.hasLoop) return false;
      if (tab === "dark" && t.modeHint !== "dark") return false;
      if (tab === "light" && t.modeHint !== "light") return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q)
      );
    });
  }, [themes, query, tab]);

  useEffect(() => {
    if (open) {
      setCursor(0);
      setGhError(null);
      window.setTimeout(() => searchRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setCursor(0);
  }, [query, tab]);

  if (!open) return null;

  const { shell, palette } = compiled;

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
              {counts.all} themes · Renders directly from real theme files in Rust/WASM · ↑↓ Enter to apply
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
              placeholder="Filter 210 themes by name, slug, or author..."
              style={{ color: palette.brightForeground, caretColor: palette.accent }}
            />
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

          {/* Filter pills */}
          <div className="catalog-tabs">
            {(
              [
                ["all", `All (${counts.all})`],
                ["builtin", `Built-in (${counts.builtin})`],
                ["animated", `Animated (${counts.animated})`],
                ["local", `Installed (${counts.local})`],
                ["registry", `Community (${counts.registry})`],
                ["dark", "Dark"],
                ["light", "Light"],
              ] as Array<[FilterTab, string]>
            ).map(([id, label]) => {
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
                  {id === "dark" && <Moon size={11} />}
                  {id === "light" && <Sun size={11} />}
                  {id === "animated" && <Film size={11} />}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid of themes */}
        <div className="catalog-grid">
          {filtered.map((t, idx) => {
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
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  )}
                  <div className="theme-card-badges">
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
                    <span style={{ color: palette.lightForeground }}>{t.author}</span>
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
