import React, { useEffect, useRef } from "react";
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
  onPrevBg: () => void;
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
  onPrevBg,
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
  const bgStepperRef = useRef<HTMLDivElement>(null);
  const wheelHandlersRef = useRef({ bgCount, onPrevBg, onNextBg });
  wheelHandlersRef.current = { bgCount, onPrevBg, onNextBg };

  useEffect(() => {
    const el = bgStepperRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { bgCount: count, onPrevBg: prev, onNextBg: next } = wheelHandlersRef.current;
      if (count <= 1) return;
      e.preventDefault();
      if (e.deltaY > 0) next();
      else if (e.deltaY < 0) prev();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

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

      {/* Fast wallpaper stepper + horizontal picker */}
      <div ref={bgStepperRef} className="dock-bg-stepper">
        {bgCount > 1 && (
          <button
            type="button"
            className="dock-icon-btn dock-bg-step-btn"
            onClick={onPrevBg}
            title="Previous Wallpaper ( ↑ or Shift+W )"
            aria-label="Previous wallpaper"
          >
            <ChevronLeft size={14} />
          </button>
        )}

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
          title={`Wallpaper Picker (B)${background ? ` · ${background.label}` : ""} · ↑/↓ or Scroll to cycle`}
        >
          <ImageIcon size={13} style={{ color: palette.cyan }} />
          <span>{bgCount > 0 ? `${bgIndex + 1}/${bgCount}` : "BG"}</span>
        </button>

        {bgCount > 1 && (
          <button
            type="button"
            className="dock-icon-btn dock-bg-step-btn"
            onClick={onNextBg}
            title="Next Wallpaper ( ↓ or W )"
            aria-label="Next wallpaper"
          >
            <ChevronRight size={14} />
          </button>
        )}
      </div>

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
        title={hasWindows ? "Hide Windows to Admire Wallpaper (H)" : "Restore Windows (H)"}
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
        title="Install Command & Repo Link (I)"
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
