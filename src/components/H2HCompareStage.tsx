import React, { useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Image as ImageIcon,
  Link2,
  Shuffle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  BarPopoverId,
  CompiledTheme,
  DesktopWindow,
  H2HLayout,
  ThemeRecord,
  WindowKind,
} from "../types";
import { DesktopCanvas } from "./DesktopCanvas";

interface H2HCompareStageProps {
  themeA: ThemeRecord;
  compiledA: CompiledTheme;
  bgIndexA: number;
  themeB: ThemeRecord;
  compiledB: CompiledTheme;
  bgIndexB: number;
  playIntros: boolean;
  playLoops: boolean;
  introReplayNonce: number;
  showBar: boolean;
  gapsEnabled: boolean;
  splitReversed: boolean;
  activeWorkspace: number;
  windows: DesktopWindow[];
  focusedWindowId: string | null;
  fullscreenWindowId: string | null;
  activePopover: BarPopoverId;
  layout: H2HLayout;
  onChangeLayout: (l: H2HLayout) => void;
  onStepA: (dir: -1 | 1) => void;
  onStepB: (dir: -1 | 1) => void;
  onPickA: () => void;
  onPickB: () => void;
  onSwap: () => void;
  onRandomMatchup: () => void;
  onCopyShareLink: () => void;
  onKeepWinner: (side: "A" | "B") => void;
  onExit: () => void;
  onSelectWorkspace: (ws: number) => void;
  onTogglePopover: (id: BarPopoverId) => void;
  onFocusWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onToggleFloat: (id: string) => void;
  onToggleFullscreen: (id: string) => void;
  onMoveFloat: (id: string, x: number, y: number) => void;
  onSpawnWindow: (kind: WindowKind) => void;
  onPrevBgBoth: () => void;
  onNextBgBoth: () => void;
  onRunThemeCommand: (q: string) => void;
  onOpenBackgrounds: () => void;
  onOpenKeybindings: () => void;
  onOpenLock: () => void;
}

export const H2HCompareStage: React.FC<H2HCompareStageProps> = ({
  themeA,
  compiledA,
  bgIndexA,
  themeB,
  compiledB,
  bgIndexB,
  playIntros,
  playLoops,
  introReplayNonce,
  showBar,
  gapsEnabled,
  splitReversed,
  activeWorkspace,
  windows,
  focusedWindowId,
  fullscreenWindowId,
  activePopover,
  layout,
  onChangeLayout,
  onStepA,
  onStepB,
  onPickA,
  onPickB,
  onSwap,
  onRandomMatchup,
  onCopyShareLink,
  onKeepWinner,
  onExit,
  onSelectWorkspace,
  onTogglePopover,
  onFocusWindow,
  onCloseWindow,
  onToggleFloat,
  onToggleFullscreen,
  onMoveFloat,
  onSpawnWindow,
  onPrevBgBoth,
  onNextBgBoth,
  onRunThemeCommand,
  onOpenBackgrounds,
  onOpenKeybindings,
  onOpenLock,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateSplitFromClientX = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(6, Math.min(94, pct)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    setDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const commonCanvasProps = {
    playIntros,
    playLoops,
    introReplayNonce,
    showBar,
    gapsEnabled,
    splitReversed,
    activeWorkspace,
    windows,
    focusedWindowId,
    fullscreenWindowId,
    activePopover,
    compareMode: true,
    onSelectWorkspace,
    onTogglePopover,
    onFocusWindow,
    onCloseWindow,
    onToggleFloat,
    onToggleFullscreen,
    onMoveFloat,
    onSpawnWindow,
    onNextBg: onNextBgBoth,
    onRunThemeCommand,
    onOpenBackgrounds,
    onOpenKeybindings,
    onOpenLock,
    onToggleCompare: onExit,
  };

  return (
    <div ref={stageRef} className={`h2h-stage ${dragging ? "is-dragging" : ""}`}>
      {layout === "curtain" ? (
        <>
          {/* Left Side (Theme A) */}
          <div className="h2h-layer h2h-layer-a">
            <DesktopCanvas
              {...commonCanvasProps}
              theme={themeA}
              compiled={compiledA}
              activeBgIndex={bgIndexA}
              onOpenThemes={onPickA}
            />
          </div>

          {/* Right Side (Theme B) clipped cleanly at splitPct */}
          <div
            className="h2h-layer h2h-layer-b"
            style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
          >
            <DesktopCanvas
              {...commonCanvasProps}
              theme={themeB}
              compiled={compiledB}
              activeBgIndex={bgIndexB}
              onOpenThemes={onPickB}
            />
          </div>

          {/* Precision Split Divider Handle */}
          <div
            className="h2h-divider"
            style={{ left: `${splitPct}%` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onDoubleClick={() => setSplitPct(50)}
            role="separator"
            aria-orientation="vertical"
            aria-valuenow={Math.round(splitPct)}
            title="Drag to wipe between themes · Double-click to reset 50/50"
          >
            <div
              className="h2h-divider-line"
              style={{
                background: `linear-gradient(to bottom, ${compiledA.palette.accent}, ${compiledB.palette.accent})`,
              }}
            />
            <div
              className="h2h-divider-knob"
              style={{
                backgroundColor: compiledA.palette.darkerBackground,
                borderColor: compiledA.palette.accent,
                color: compiledA.palette.brightForeground,
              }}
            >
              <SlidersHorizontal size={13} />
            </div>
          </div>
        </>
      ) : (
        <div className="h2h-dual-grid">
          <div className="h2h-dual-pane" style={{ borderRight: `2px solid ${compiledA.palette.accent}` }}>
            <DesktopCanvas
              {...commonCanvasProps}
              compact
              theme={themeA}
              compiled={compiledA}
              activeBgIndex={bgIndexA}
              onOpenThemes={onPickA}
            />
          </div>
          <div className="h2h-dual-pane">
            <DesktopCanvas
              {...commonCanvasProps}
              compact
              theme={themeB}
              compiled={compiledB}
              activeBgIndex={bgIndexB}
              onOpenThemes={onPickB}
            />
          </div>
        </div>
      )}

      {/* Slick Floating H2H Control Bar */}
      <div
        className="h2h-control-bar"
        style={{
          backgroundColor: compiledA.shell.popupBg,
          color: compiledA.shell.popupText,
          borderColor: `${compiledA.palette.accent}bb`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Theme A */}
        <div className="h2h-side-controls">
          <span
            className="h2h-side-tag"
            style={{ backgroundColor: compiledA.palette.accent, color: compiledA.palette.background }}
          >
            A
          </span>
          <button type="button" className="dock-icon-btn" onClick={() => onStepA(-1)} title="Prev Left Theme">
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="h2h-name-btn" onClick={onPickA} title="Pick Left Theme">
            <span>{themeA.name}</span>
          </button>
          <button type="button" className="dock-icon-btn" onClick={() => onStepA(1)} title="Next Left Theme">
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className="h2h-win-btn"
            onClick={() => onKeepWinner("A")}
            style={{
              backgroundColor: compiledA.palette.selection,
              borderColor: `${compiledA.palette.accent}99`,
              color: compiledA.palette.brightForeground,
            }}
            title={`Keep ${themeA.name} and exit comparison`}
          >
            <Check size={12} />
            <span>Keep</span>
          </button>
        </div>

        {/* Center H2H actions */}
        <div className="h2h-center-controls">
          <button
            type="button"
            className="dock-btn"
            onClick={() => onChangeLayout(layout === "curtain" ? "dual" : "curtain")}
            title="Switch between Draggable Curtain Wipe and 50/50 Dual Desktops"
          >
            {layout === "curtain" ? <Columns2 size={13} /> : <SlidersHorizontal size={13} />}
            <span>{layout === "curtain" ? "Dual" : "Curtain"}</span>
          </button>
          <button type="button" className="dock-icon-btn" onClick={onSwap} title="Swap A ↔ B">
            <ArrowLeftRight size={13} />
          </button>
          <button
            type="button"
            className="dock-icon-btn"
            onClick={onPrevBgBoth}
            title="Previous Wallpaper on Both Sides (↑ or Shift+W)"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            className="dock-icon-btn"
            onClick={onNextBgBoth}
            onContextMenu={(e) => {
              e.preventDefault();
              onPrevBgBoth();
            }}
            title="Next Wallpaper on Both Sides (↓ or W) · Right-click for previous"
          >
            <ImageIcon size={13} style={{ color: compiledA.palette.cyan }} />
          </button>
          <button type="button" className="dock-icon-btn" onClick={onRandomMatchup} title="Random Matchup">
            <Shuffle size={13} />
          </button>
          <button
            type="button"
            className="dock-icon-btn"
            onClick={onCopyShareLink}
            title="Copy Shareable H2H Link (#a-vs-b)"
          >
            <Link2 size={13} />
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={onExit}
            title="Exit Head-to-Head (Esc or Alt+C)"
            style={{ color: compiledA.palette.red }}
          >
            <X size={13} />
            <span>Exit</span>
          </button>
        </div>

        {/* Right Theme B */}
        <div className="h2h-side-controls">
          <button
            type="button"
            className="h2h-win-btn"
            onClick={() => onKeepWinner("B")}
            style={{
              backgroundColor: compiledA.palette.selection,
              borderColor: `${compiledA.palette.foreground}55`,
              color: compiledA.palette.brightForeground,
            }}
            title={`Keep ${themeB.name} and exit comparison`}
          >
            <Check size={12} />
            <span>Keep</span>
          </button>
          <button type="button" className="dock-icon-btn" onClick={() => onStepB(-1)} title="Prev Right Theme">
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="h2h-name-btn" onClick={onPickB} title="Pick Right Theme">
            <span>{themeB.name}</span>
          </button>
          <button type="button" className="dock-icon-btn" onClick={() => onStepB(1)} title="Next Right Theme">
            <ChevronRight size={14} />
          </button>
          <span
            className="h2h-side-tag"
            style={{ backgroundColor: compiledB.palette.accent, color: compiledB.palette.background }}
          >
            B
          </span>
        </div>
      </div>
    </div>
  );
};
