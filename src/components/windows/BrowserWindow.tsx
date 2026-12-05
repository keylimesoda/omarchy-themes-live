import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Folder,
  Globe,
  MoreVertical,
  Plus,
  Puzzle,
  RotateCw,
  Search,
  SlidersHorizontal,
  Star,
  Terminal,
  User,
  X,
} from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../../types";
import { OmarchyMark, OmarchyWordmark } from "../OmarchyLogo";

interface BrowserWindowProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 24,
      parseInt(clean.slice(2, 4), 16) || 28,
      parseInt(clean.slice(4, 6), 16) || 34,
    ];
  }
  return [24, 28, 34];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): string {
  const r = Math.round(a[0] * (1 - t) + b[0] * t);
  const g = Math.round(a[1] * (1 - t) + b[1] * t);
  const bl = Math.round(a[2] * (1 - t) + b[2] * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Authentic Linux Chromium (GTK3/GTK4 + Material You BrowserThemeColor policy):
 * Omarchy applies `chromium.theme` -> Chrome's BrowserThemeColor tonal chrome,
 * and `omarchy-theme-set-gnome` switches GTK color-scheme between Adwaita & Adwaita-dark.
 * Web page surfaces follow prefers-color-scheme (standard Adwaita light/dark web surfaces),
 * NOT the terminal's colors.toml background.
 */
export const BrowserWindow: React.FC<BrowserWindowProps> = ({ theme, compiled }) => {
  const [activeTab, setActiveTab] = useState<"omarchy" | "newtab">("omarchy");
  const [copied, setCopied] = useState(false);

  const isLight = compiled.mode === "light";
  const seedRgb = parseHexRgb(compiled.palette.chromiumTheme);

  // Authentic Chromium Material-You tonal surfaces derived from BrowserThemeColor + GTK Adwaita scheme
  const frameBg = isLight
    ? mixRgb(seedRgb, [224, 230, 238], 0.58)
    : mixRgb(seedRgb, [18, 19, 22], 0.32);
  const toolbarBg = isLight
    ? "#ffffff"
    : mixRgb(seedRgb, [42, 44, 48], 0.62);
  const omniboxBg = isLight
    ? mixRgb(seedRgb, [238, 241, 246], 0.72)
    : mixRgb(seedRgb, [24, 26, 30], 0.68);
  const chromeFg = isLight ? "#1f2328" : "#e3e6ea";
  const chromeMuted = isLight ? "#59636e" : "#9aa0a6";
  const chromeDivider = isLight ? "rgba(0,0,0,0.11)" : "rgba(255,255,255,0.10)";
  const chromeAccent = isLight
    ? mixRgb(seedRgb, [26, 115, 232], 0.55)
    : mixRgb(seedRgb, [138, 180, 248], 0.65);

  // Real GTK/Adwaita prefers-color-scheme web page palette (distinct from terminal colors.toml!)
  const pageBg = isLight ? "#ffffff" : "#1c1c1e";
  const pageSurface = isLight ? "#f6f7f9" : "#252529";
  const pageBorder = isLight ? "#d8dee4" : "#38383f";
  const pageFg = isLight ? "#1f2328" : "#ededf0";
  const pageMuted = isLight ? "#57606a" : "#a1a1aa";

  const copyInstall = () => {
    navigator.clipboard?.writeText(theme.installCmd).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="gtk-chromium"
      style={{
        backgroundColor: pageBg,
        color: pageFg,
      }}
    >
      {/* Chromium Tab Strip (Material You BrowserThemeColor frame) */}
      <div
        className="chr-tabstrip"
        style={{
          backgroundColor: frameBg,
          color: chromeFg,
        }}
      >
        <div className="chr-tabs">
          <button
            type="button"
            className={`chr-tab ${activeTab === "omarchy" ? "is-active" : ""}`}
            onClick={() => setActiveTab("omarchy")}
            style={{
              backgroundColor: activeTab === "omarchy" ? toolbarBg : "transparent",
              color: activeTab === "omarchy" ? chromeFg : chromeMuted,
            }}
          >
            <OmarchyMark size={11} color={activeTab === "omarchy" ? chromeAccent : chromeMuted} />
            <span className="chr-tab-title">Omarchy — {theme.name}</span>
            <X size={11} className="chr-tab-close" />
          </button>

          {activeTab !== "omarchy" && activeTab !== "newtab" ? null : (
            <span
              className="chr-tab-sep"
              style={{
                backgroundColor: chromeDivider,
                opacity: 0,
              }}
            />
          )}

          <button
            type="button"
            className={`chr-tab ${activeTab === "newtab" ? "is-active" : ""}`}
            onClick={() => setActiveTab("newtab")}
            style={{
              backgroundColor: activeTab === "newtab" ? toolbarBg : "transparent",
              color: activeTab === "newtab" ? chromeFg : chromeMuted,
            }}
          >
            <Globe size={12} style={{ color: chromeMuted }} />
            <span className="chr-tab-title">New Tab</span>
            <X size={11} className="chr-tab-close" />
          </button>

          <button
            type="button"
            className="chr-newtab-btn"
            onClick={() => setActiveTab("newtab")}
            style={{ color: chromeMuted }}
            aria-label="New tab"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* GTK/Adwaita subtle header badge */}
        <div className="chr-policy-chip" style={{ color: chromeMuted }}>
          <span>GTK {isLight ? "Adwaita" : "Adwaita-dark"}</span>
          <span>·</span>
          <span
            className="chr-policy-dot"
            style={{ backgroundColor: compiled.palette.chromiumTheme, borderColor: chromeDivider }}
          />
          <span>{compiled.palette.chromiumTheme}</span>
        </div>
      </div>

      {/* Chromium Main Navigation Toolbar */}
      <div
        className="chr-toolbar"
        style={{
          backgroundColor: toolbarBg,
          color: chromeFg,
          borderBottom: `1px solid ${chromeDivider}`,
        }}
      >
        <div className="chr-nav-group" style={{ color: chromeMuted }}>
          <span className="chr-icon-slot">
            <ArrowLeft size={14} />
          </span>
          <span className="chr-icon-slot is-disabled">
            <ArrowRight size={14} />
          </span>
          <span className="chr-icon-slot">
            <RotateCw size={13} />
          </span>
        </div>

        <div
          className="chr-omnibox"
          style={{
            backgroundColor: omniboxBg,
            color: chromeFg,
          }}
        >
          <span
            className="chr-site-pill"
            style={{
              backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)",
              color: chromeMuted,
            }}
          >
            <SlidersHorizontal size={11} />
          </span>
          {activeTab === "omarchy" ? (
            <span className="chr-url">
              <span style={{ color: chromeMuted }}>https://</span>
              <strong>omarchy.org</strong>
              <span style={{ color: chromeMuted }}>/themes/{theme.slug}</span>
            </span>
          ) : (
            <span className="chr-url" style={{ color: chromeMuted }}>
              Search Google or type a URL
            </span>
          )}
          <Star size={13} style={{ color: chromeMuted, marginLeft: "auto" }} />
        </div>

        <div className="chr-nav-group" style={{ color: chromeMuted }}>
          <span className="chr-icon-slot">
            <Puzzle size={14} />
          </span>
          <span
            className="chr-avatar"
            style={{
              backgroundColor: chromeAccent,
              color: isLight ? "#ffffff" : "#111317",
            }}
          >
            <User size={11} />
          </span>
          <span className="chr-icon-slot">
            <MoreVertical size={14} />
          </span>
        </div>
      </div>

      {/* Slim Chromium Bookmarks Bar */}
      <div
        className="chr-bookmarks"
        style={{
          backgroundColor: toolbarBg,
          color: chromeMuted,
          borderBottom: `1px solid ${chromeDivider}`,
        }}
      >
        {[
          { icon: BookOpen, label: "Omarchy Manual" },
          { icon: Globe, label: "Theme Registry" },
          { icon: Terminal, label: "Hyprland Wiki" },
          { icon: Folder, label: "Arch Packages" },
        ].map(({ icon: Icon, label }) => (
          <span key={label} className="chr-bookmark-item">
            <Icon size={11} />
            <span>{label}</span>
          </span>
        ))}
      </div>

      {/* Authentic Web Page Content (GTK prefers-color-scheme rendered) */}
      <div className="chr-viewport" style={{ backgroundColor: pageBg, color: pageFg }}>
        {activeTab === "omarchy" ? (
          <article className="chr-web-article">
            <div className="chr-web-topbar" style={{ borderColor: pageBorder }}>
              <OmarchyWordmark color={pageFg} className="chr-web-wordmark" />
              <div className="chr-web-nav" style={{ color: pageMuted }}>
                <span>Manual</span>
                <span style={{ color: pageFg, fontWeight: 600 }}>Themes</span>
                <span>Plugins</span>
                <span>GitHub</span>
              </div>
            </div>

            <div className="chr-web-hero">
              <div className="chr-web-title-row">
                <h1>{theme.name}</h1>
                <span
                  className="chr-web-pill"
                  style={{
                    backgroundColor: pageSurface,
                    borderColor: pageBorder,
                    color: pageMuted,
                  }}
                >
                  {compiled.mode === "light" ? "Light · Adwaita" : "Dark · Adwaita-dark"}
                </span>
              </div>
              <p style={{ color: pageMuted }}>
                Install this theme in Omarchy to tint Hyprland borders, the Quattro shell, Ghostty,
                Neovim, btop, and Chromium&apos;s GTK Material frame (
                <code>BrowserThemeColor: {compiled.palette.chromiumTheme}</code>) while websites
                and GTK apps follow standard{" "}
                <code>{isLight ? "prefer-light" : "prefer-dark"}</code> rendering.
              </p>
            </div>

            <div
              className="chr-web-install"
              style={{ backgroundColor: pageSurface, borderColor: pageBorder }}
            >
              <code>$ {theme.installCmd}</code>
              <button
                type="button"
                className="chr-web-copy"
                onClick={copyInstall}
                style={{
                  backgroundColor: isLight ? "#1f2328" : "#ededf0",
                  color: isLight ? "#ffffff" : "#18181b",
                }}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="chr-web-cards">
              <div
                className="chr-web-card"
                style={{ backgroundColor: pageSurface, borderColor: pageBorder }}
              >
                <h3>GTK &amp; Chromium Policy</h3>
                <p style={{ color: pageMuted }}>
                  Omarchy writes <code>color.json</code> with{" "}
                  <code>{compiled.palette.chromiumTheme}</code> and sets GNOME{" "}
                  <code>gtk-theme</code> to <code>{isLight ? "Adwaita" : "Adwaita-dark"}</code>.
                </p>
              </div>
              <div
                className="chr-web-card"
                style={{ backgroundColor: pageSurface, borderColor: pageBorder }}
              >
                <h3>Palette Swatches</h3>
                <div className="chr-web-swatches">
                  {[
                    compiled.palette.background,
                    compiled.palette.foreground,
                    compiled.palette.accent,
                    compiled.palette.red,
                    compiled.palette.green,
                    compiled.palette.yellow,
                    compiled.palette.blue,
                    compiled.palette.magenta,
                  ].map((hex, i) => (
                    <span
                      key={i}
                      className="chr-web-swatch"
                      style={{ backgroundColor: hex, borderColor: pageBorder }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>
            </div>

            {theme.repoUrl && (
              <div className="chr-web-footer" style={{ borderColor: pageBorder, color: pageMuted }}>
                <span>Author: {theme.author}</span>
                <a
                  href={theme.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: chromeAccent }}
                >
                  View repository <ExternalLink size={11} />
                </a>
              </div>
            )}
          </article>
        ) : (
          <div
            className="chr-ntp"
            style={{
              backgroundColor: isLight
                ? mixRgb(seedRgb, [246, 248, 252], 0.85)
                : mixRgb(seedRgb, [28, 30, 34], 0.78),
            }}
          >
            <OmarchyWordmark color={chromeFg} className="chr-ntp-logo" />
            <div
              className="chr-ntp-search"
              style={{
                backgroundColor: isLight ? "#ffffff" : "#2c2e33",
                color: chromeMuted,
                boxShadow: isLight
                  ? "0 2px 10px rgba(0,0,0,0.08)"
                  : "0 2px 14px rgba(0,0,0,0.35)",
              }}
            >
              <Search size={15} />
              <span>Search the web or enter an address</span>
            </div>
            <div className="chr-ntp-shortcuts">
              {["Omarchy", "GitHub", "Arch Wiki", "Hyprland", "Registry"].map((name) => (
                <button
                  key={name}
                  type="button"
                  className="chr-ntp-tile"
                  onClick={() => setActiveTab("omarchy")}
                  style={{ color: chromeFg }}
                >
                  <span
                    className="chr-ntp-circle"
                    style={{
                      backgroundColor: isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.10)",
                    }}
                  >
                    <Globe size={16} style={{ color: chromeAccent }} />
                  </span>
                  <span>{name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
