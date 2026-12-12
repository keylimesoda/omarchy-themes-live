import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Film, Play, Repeat, X } from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../types";

interface BackgroundPickerOverlayProps {
  open: boolean;
  theme: ThemeRecord;
  compiled: CompiledTheme;
  activeBgIndex: number;
  playIntros: boolean;
  playLoops: boolean;
  hasWindows: boolean;
  onClose: () => void;
  onSelectBg: (idx: number) => void;
  onPrevBg: () => void;
  onNextBg: () => void;
  onToggleIntros: () => void;
  onToggleLoops: () => void;
  onToggleCleanDesktop: () => void;
  onReplayIntro: () => void;
}

export const BackgroundPickerOverlay: React.FC<BackgroundPickerOverlayProps> = ({
  open,
  theme,
  compiled,
  activeBgIndex,
  playIntros,
  playLoops,
  hasWindows,
  onClose,
  onSelectBg,
  onPrevBg,
  onNextBg,
  onToggleIntros,
  onToggleLoops,
  onToggleCleanDesktop,
  onReplayIntro,
}) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    const activeEl = itemRefs.current[activeBgIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
  }, [open, activeBgIndex, theme.id]);

  useEffect(() => {
    if (!open) return;
    const el = stripRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open, theme.id]);

  if (!open) return null;
  const { palette, shell } = compiled;
  const bgCount = theme.backgrounds.length;
  const currentBg = theme.backgrounds[activeBgIndex] || theme.backgrounds[0] || null;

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
          {bgCount > 1 && (
            <div className="bg-tray-nav" style={{ borderColor: `${palette.muted}44` }}>
              <button
                type="button"
                className="bg-tray-nav-btn"
                onClick={onPrevBg}
                title="Previous Wallpaper (← or ↑)"
                aria-label="Previous wallpaper"
              >
                <ChevronLeft size={13} />
              </button>
              <span className="bg-tray-counter" style={{ color: palette.accent }}>
                {activeBgIndex + 1}/{bgCount}
              </span>
              <button
                type="button"
                className="bg-tray-nav-btn"
                onClick={onNextBg}
                title="Next Wallpaper (→ or ↓)"
                aria-label="Next wallpaper"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          )}
          <strong style={{ color: palette.brightForeground }}>{theme.name}</strong>
          {currentBg ? (
            <span className="bg-tray-current-label" style={{ color: palette.lightForeground }}>
              {currentBg.label}
            </span>
          ) : (
            <span style={{ color: palette.lightForeground }}>
              {bgCount} wallpaper{bgCount === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <div className="bg-tray-controls">
          <button
            type="button"
            className="bg-tray-toggle"
            onClick={onToggleCleanDesktop}
            style={{
              backgroundColor: !hasWindows ? palette.selection : "transparent",
              color: !hasWindows ? palette.accent : palette.foreground,
              borderColor: !hasWindows ? palette.accent : `${palette.muted}66`,
            }}
            title={hasWindows ? "Hide Windows to Inspect Wallpaper (H)" : "Restore Windows (H)"}
          >
            {hasWindows ? <EyeOff size={11} /> : <Eye size={11} />}
            <span>{hasWindows ? "Hide UI" : "Show UI"}</span>
          </button>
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

      <div ref={stripRef} className="bg-tray-strip">
        {theme.backgrounds.map((bg, idx) => {
          const selected = idx === activeBgIndex;
          const videoThumbUrl = !bg.stillUrl ? bg.loopUrl || bg.introUrl : null;
          return (
            <button
              key={bg.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              className={`bg-tray-item ${selected ? "is-selected" : ""}`}
              onClick={() => onSelectBg(idx)}
              style={{
                borderColor: selected ? palette.accent : `${palette.foreground}33`,
                backgroundColor: palette.darkerBackground,
              }}
              title={`${idx + 1}. ${bg.label}${bg.introUrl ? " · Intro" : ""}${bg.loopUrl ? " · Loop" : ""}`}
            >
              {bg.stillUrl ? (
                <img src={bg.stillUrl} alt={bg.label} loading="lazy" decoding="async" />
              ) : videoThumbUrl ? (
                <video
                  src={`${videoThumbUrl}#t=0.1`}
                  muted
                  playsInline
                  preload="metadata"
                />
              ) : null}
              <span
                className="bg-tray-index"
                style={{
                  backgroundColor: selected ? palette.accent : `${palette.darkerBackground}cc`,
                  color: selected ? palette.background : palette.foreground,
                }}
              >
                {idx + 1}
              </span>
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

        {bgCount === 0 && (
          <div className="bg-tray-empty" style={{ color: palette.lightForeground }}>
            No wallpaper files in this theme — rendering palette backdrop.
          </div>
        )}
      </div>

      {bgCount > 0 && (
        <div
          className="bg-tray-footer"
          style={{ borderColor: `${palette.muted}2e`, color: palette.lightForeground }}
        >
          <span>
            <kbd style={{ borderColor: `${palette.muted}55` }}>←</kbd>{" "}
            <kbd style={{ borderColor: `${palette.muted}55` }}>→</kbd> step
          </span>
          {bgCount > 1 && (
            <span>
              <kbd style={{ borderColor: `${palette.muted}55` }}>1–{Math.min(9, bgCount)}</kbd> jump
            </span>
          )}
          <span>
            <kbd style={{ borderColor: `${palette.muted}55` }}>H</kbd> {hasWindows ? "hide windows" : "show windows"}
          </span>
          {currentBg?.introUrl && (
            <span>
              <kbd style={{ borderColor: `${palette.muted}55` }}>R</kbd> replay intro
            </span>
          )}
          <span>
            <kbd style={{ borderColor: `${palette.muted}55` }}>Esc</kbd> close
          </span>
        </div>
      )}
    </div>
  );
};
