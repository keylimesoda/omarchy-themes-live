import React from "react";
import { Film, Play, Repeat, X } from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../types";

interface BackgroundPickerOverlayProps {
  open: boolean;
  theme: ThemeRecord;
  compiled: CompiledTheme;
  activeBgIndex: number;
  playIntros: boolean;
  playLoops: boolean;
  onClose: () => void;
  onSelectBg: (idx: number) => void;
  onToggleIntros: () => void;
  onToggleLoops: () => void;
  onReplayIntro: () => void;
}

export const BackgroundPickerOverlay: React.FC<BackgroundPickerOverlayProps> = ({
  open,
  theme,
  compiled,
  activeBgIndex,
  playIntros,
  playLoops,
  onClose,
  onSelectBg,
  onToggleIntros,
  onToggleLoops,
  onReplayIntro,
}) => {
  if (!open) return null;
  const { palette, shell } = compiled;
  const currentBg = theme.backgrounds[activeBgIndex];

  return (
    <div
      className="bg-tray"
      style={{
        backgroundColor: shell.popupBg,
        color: shell.popupText,
        borderColor: palette.accent,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="bg-tray-header" style={{ borderColor: `${palette.muted}3a` }}>
        <div className="bg-tray-title">
          <strong style={{ color: palette.brightForeground }}>{theme.name}</strong>
          <span style={{ color: palette.lightForeground }}>
            {theme.backgrounds.length} wallpaper{theme.backgrounds.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="bg-tray-controls">
          <button
            type="button"
            className="bg-tray-toggle"
            onClick={onToggleIntros}
            style={{
              backgroundColor: playIntros ? palette.accent : "transparent",
              color: playIntros ? palette.background : palette.foreground,
              borderColor: playIntros ? palette.accent : `${palette.muted}66`,
            }}
            title="Toggle built-in MP4 intro videos"
          >
            <Film size={11} />
            <span>Intros</span>
          </button>
          <button
            type="button"
            className="bg-tray-toggle"
            onClick={onToggleLoops}
            style={{
              backgroundColor: playLoops ? palette.cyan : "transparent",
              color: playLoops ? palette.background : palette.foreground,
              borderColor: playLoops ? palette.cyan : `${palette.muted}66`,
            }}
            title="Toggle ambient MP4 loop videos"
          >
            <Repeat size={11} />
            <span>Loops</span>
          </button>
          {currentBg?.introUrl && (
            <button
              type="button"
              className="bg-tray-toggle"
              onClick={onReplayIntro}
              style={{
                borderColor: palette.accent,
                color: palette.accent,
              }}
              title="Replay MP4 Intro (R)"
            >
              <Play size={11} />
              <span>Replay</span>
            </button>
          )}
          <button
            type="button"
            className="bg-tray-close"
            onClick={onClose}
            style={{ color: palette.lightForeground }}
            aria-label="Close background picker"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="bg-tray-strip">
        {theme.backgrounds.map((bg, idx) => {
          const selected = idx === activeBgIndex;
          return (
            <button
              key={bg.id}
              type="button"
              className={`bg-tray-item ${selected ? "is-selected" : ""}`}
              onClick={() => onSelectBg(idx)}
              style={{
                borderColor: selected ? palette.accent : `${palette.foreground}33`,
                backgroundColor: palette.darkerBackground,
              }}
              title={bg.label}
            >
              {bg.stillUrl && <img src={bg.stillUrl} alt={bg.label} />}
              <span className="bg-tray-tags">
                {bg.introUrl && (
                  <span style={{ backgroundColor: palette.accent, color: palette.background }}>
                    INTRO
                  </span>
                )}
                {bg.loopUrl && (
                  <span style={{ backgroundColor: palette.cyan, color: palette.background }}>
                    LOOP
                  </span>
                )}
              </span>
              <span className="bg-tray-caption">{bg.label}</span>
            </button>
          );
        })}

        {theme.backgrounds.length === 0 && (
          <div className="bg-tray-empty" style={{ color: palette.lightForeground }}>
            No wallpaper files in this theme — rendering palette backdrop.
          </div>
        )}
      </div>
    </div>
  );
};
