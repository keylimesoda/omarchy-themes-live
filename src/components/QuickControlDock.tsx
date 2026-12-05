import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Info,
  Keyboard,
  Link2,
  Palette,
  Play,
  Terminal,
} from "lucide-react";
import type { CompiledTheme, ThemeBackground, ThemeRecord } from "../types";

interface QuickControlDockProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
  background: ThemeBackground | null;
  bgIndex: number;
  bgCount: number;
  themeCount: number;
  bgPickerOpen: boolean;
  installOpen: boolean;
  hasWindows: boolean;
  onPrevTheme: () => void;
  onNextTheme: () => void;
  onOpenCatalog: () => void;
  onToggleBgs: () => void;
  onToggleInstall: () => void;
  onNextBg: () => void;
  onReplayIntro: () => void;
  onToggleCompare: () => void;
  onToggleCleanDesktop: () => void;
  onSpawnTerminal: () => void;
  onSpawnBrowser: () => void;
  onSpawnAbout: () => void;
  onCopyShareLink: () => void;
  onOpenKeys: () => void;
}

export const QuickControlDock: React.FC<QuickControlDockProps> = ({
  theme,
  compiled,
  background,
  bgIndex,
  bgCount,
  themeCount,
  bgPickerOpen,
  installOpen,
  hasWindows,
  onPrevTheme,
  onNextTheme,
  onOpenCatalog,
  onToggleBgs,
  onToggleInstall,
  onNextBg,
  onReplayIntro,
  onToggleCompare,
  onToggleCleanDesktop,
  onSpawnTerminal,
  onSpawnBrowser,
  onSpawnAbout,
  onCopyShareLink,
  onOpenKeys,
}) => {
  const { shell, palette } = compiled;

  return (
    <div
      className="quick-dock"
      style={{
        backgroundColor: shell.popupBg,
        color: shell.popupText,
        borderColor: `${palette.accent}aa`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Blazing-fast theme stepper */}
      <button
        type="button"
        className="dock-icon-btn"
        onClick={onPrevTheme}
        title="Previous Theme ( [ or ← )"
      >
        <ChevronLeft size={15} />
      </button>

      <button
        type="button"
        className="dock-theme-btn"
        onClick={onOpenCatalog}
        title="Open Theme Catalog (T or Alt+Ctrl+T)"
      >
        <span
          className="dock-accent-dot"
          style={{ backgroundColor: palette.accent }}
        />
        <span className="dock-theme-name">{theme.name}</span>
        <span className="dock-mode-tag" style={{ color: palette.lightForeground, opacity: 0.72 }}>
          {compiled.mode}
        </span>
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onNextTheme}
        title="Next Theme ( ] or → )"
      >
        <ChevronRight size={15} />
      </button>

      <span className="dock-sep" style={{ backgroundColor: `${palette.muted}44` }} />

      {/* Wallpaper horizontal picker (right-click cycles directly) */}
      <button
        type="button"
        className={`dock-btn ${bgPickerOpen ? "is-active" : ""}`}
        onClick={onToggleBgs}
        onContextMenu={(e) => {
          e.preventDefault();
          onNextBg();
        }}
        style={
          bgPickerOpen
            ? { backgroundColor: palette.selection, color: palette.accent }
            : undefined
        }
        title="Pick Wallpaper (B) · Right-click or W to cycle next"
      >
        <ImageIcon size={13} style={{ color: palette.cyan }} />
        <span>{bgCount > 0 ? `${bgIndex + 1}/${bgCount}` : "BG"}</span>
      </button>

      {background?.introUrl && (
        <button
          type="button"
          className="dock-btn"
          onClick={onReplayIntro}
          title="Replay Built-in MP4 Intro (R)"
          style={{ color: palette.accent }}
        >
          <Play size={12} />
          <span>Intro</span>
        </button>
      )}

      <span className="dock-sep" style={{ backgroundColor: `${palette.muted}44` }} />

      {/* Quick desktop controls */}
      <button
        type="button"
        className="dock-icon-btn"
        onClick={onSpawnTerminal}
        title="New Terminal Window (Alt+Enter)"
      >
        <Terminal size={13} />
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onSpawnBrowser}
        title="Launch Faux Chromium Browser (Alt+Shift+B)"
      >
        <Globe size={13} />
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onSpawnAbout}
        title="About Omarchy (Alt+Shift+F)"
      >
        <Info size={13} />
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onToggleCleanDesktop}
        title={hasWindows ? "Hide Windows to Admire Wallpaper" : "Restore Windows"}
      >
        {hasWindows ? <EyeOff size={13} /> : <Eye size={13} style={{ color: palette.accent }} />}
      </button>

      <button
        type="button"
        className={`dock-btn dock-compare-btn ${installOpen ? "is-active" : ""}`}
        onClick={onToggleInstall}
        style={{
          borderColor: installOpen ? palette.green : `${palette.green}77`,
          backgroundColor: installOpen ? `${palette.green}22` : "transparent",
          color: palette.brightForeground,
        }}
        title="Copy Install Command for This Theme (I)"
      >
        <Download size={13} style={{ color: palette.green }} />
        <span>Install</span>
      </button>

      <button
        type="button"
        className="dock-btn dock-compare-btn"
        onClick={onToggleCompare}
        style={{
          borderColor: `${palette.accent}66`,
          color: palette.brightForeground,
        }}
        title="Interactive Side-by-Side Comparison (C or Alt+C)"
      >
        <Columns2 size={13} style={{ color: palette.accent }} />
        <span>Compare</span>
      </button>

      <button
        type="button"
        className="dock-btn dock-primary-btn"
        onClick={onOpenCatalog}
        style={{
          backgroundColor: palette.accent,
          color: palette.background,
        }}
        title="Test-Drive All Themes (T)"
      >
        <Palette size={13} />
        <span>{themeCount} Themes</span>
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onCopyShareLink}
        title="Copy Shareable Link to Current Theme"
      >
        <Link2 size={13} />
      </button>

      <button
        type="button"
        className="dock-icon-btn"
        onClick={onOpenKeys}
        title="Omarchy Keybindings (? or Alt+K)"
      >
        <Keyboard size={13} />
      </button>
    </div>
  );
};
