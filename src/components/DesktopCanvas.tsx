import React, { useRef } from "react";
import { Maximize2, Minimize2, Move, X } from "lucide-react";
import type {
  BarPopoverId,
  CompiledTheme,
  DesktopWindow,
  ThemeBackground,
  ThemeRecord,
  WindowKind,
} from "../types";
import { BackgroundStage } from "./BackgroundStage";
import { QuattroBar } from "./QuattroBar";
import { TerminalWindow } from "./windows/TerminalWindow";
import { BrowserWindow } from "./windows/BrowserWindow";
import { BtopWindow } from "./windows/BtopWindow";
import { NeovimWindow } from "./windows/NeovimWindow";
import { AboutWindow } from "./windows/AboutWindow";

interface DesktopCanvasProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
  activeBgIndex: number;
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
  compareMode: boolean;
  compact?: boolean;
  interactive?: boolean;
  stageStatus?: "intro" | "loop" | "still" | "transition";
  onStageStatus?: (s: "intro" | "loop" | "still" | "transition") => void;
  onPaletteReveal?: () => void;
  onSelectWorkspace: (ws: number) => void;
  onTogglePopover: (id: BarPopoverId) => void;
  onFocusWindow: (id: string) => void;
  onCloseWindow: (id: string) => void;
  onToggleFloat: (id: string) => void;
  onToggleFullscreen: (id: string) => void;
  onMoveFloat: (id: string, x: number, y: number) => void;
  onSpawnWindow: (kind: WindowKind) => void;
  onNextBg: () => void;
  onRunThemeCommand: (query: string) => void;
  onOpenThemes: () => void;
  onOpenBackgrounds: () => void;
  onOpenKeybindings: () => void;
  onOpenLock: () => void;
  onToggleCompare: () => void;
}

export const DesktopCanvas: React.FC<DesktopCanvasProps> = ({
  theme,
  compiled,
  activeBgIndex,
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
  compareMode,
  compact = false,
  interactive = true,
  stageStatus = "still",
  onStageStatus,
  onPaletteReveal,
  onSelectWorkspace,
  onTogglePopover,
  onFocusWindow,
  onCloseWindow,
  onToggleFloat,
  onToggleFullscreen,
  onMoveFloat,
  onSpawnWindow,
  onNextBg,
  onRunThemeCommand,
  onOpenThemes,
  onOpenBackgrounds,
  onOpenKeybindings,
  onOpenLock,
  onToggleCompare,
}) => {
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const bg: ThemeBackground | null =
    theme.backgrounds[activeBgIndex] || theme.backgrounds[0] || null;

  const occupiedWorkspaces = new Set<number>(windows.map((w) => w.workspace));
  const wsWindows = windows.filter((w) => w.workspace === activeWorkspace);
  const tiledWindows = wsWindows.filter((w) => !w.floating);
  const floatingWindows = wsWindows.filter((w) => w.floating);

  const { hyprland, palette } = compiled;
  const gapsIn = gapsEnabled ? hyprland.gapsIn * 2 : 0;
  const gapsOut = gapsEnabled ? hyprland.gapsOut : 0;

  const renderWindowContent = (win: DesktopWindow) => {
    switch (win.kind) {
      case "terminal":
        return (
          <TerminalWindow
            theme={theme}
            compiled={compiled}
            background={bg}
            onRunThemeCommand={onRunThemeCommand}
            onNextBackground={onNextBg}
          />
        );
      case "browser":
        return <BrowserWindow theme={theme} compiled={compiled} />;
      case "btop":
        return <BtopWindow compiled={compiled} />;
      case "neovim":
        return <NeovimWindow theme={theme} compiled={compiled} />;
      case "about":
        return <AboutWindow theme={theme} compiled={compiled} />;
    }
  };

  const renderWindowFrame = (
    win: DesktopWindow,
    extraStyle: React.CSSProperties = {},
    isFloating = false
  ) => {
    const isFocused = win.id === focusedWindowId;
    const isFullscreen = win.id === fullscreenWindowId;
    const borderSpec = isFocused ? hyprland.activeBorder : hyprland.inactiveBorder;
    const isGradientBorder = borderSpec.includes("gradient(");

    const frameStyle: React.CSSProperties = {
      ...extraStyle,
      borderRadius: `${hyprland.rounding}px`,
      padding: `${hyprland.borderSize}px`,
      background: isGradientBorder ? borderSpec : borderSpec,
      boxShadow:
        hyprland.shadowEnabled && isFocused
          ? `0 6px ${hyprland.shadowRange * 3}px ${hyprland.shadowColor}`
          : isFloating
          ? "0 18px 42px rgba(0,0,0,0.45)"
          : "none",
      opacity: win.transparent ? 0.78 : win.kind === "browser" ? 1 : 0.94,
    };

    return (
      <div
        key={win.id}
        className={`hypr-window ${isFocused ? "is-focused" : ""} ${isFloating ? "is-floating" : ""} ${
          isFullscreen ? "is-fullscreen" : ""
        }`}
        style={frameStyle}
        onMouseDown={() => interactive && onFocusWindow(win.id)}
      >
        <div
          className="hypr-window-inner"
          style={{
            borderRadius: `${Math.max(0, hyprland.rounding - 1)}px`,
            backgroundColor: palette.background,
            color: palette.foreground,
          }}
        >
          {/* Floating drag bar only on floating windows; tiled windows stay borderless like real Hyprland */}
          {isFloating && interactive && (
            <div
              className="hypr-float-drag"
              onMouseDown={(e) => {
                dragRef.current = {
                  id: win.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: win.floatX ?? 120,
                  origY: win.floatY ?? 80,
                };
                const onMove = (ev: MouseEvent) => {
                  if (!dragRef.current) return;
                  const dx = ev.clientX - dragRef.current.startX;
                  const dy = ev.clientY - dragRef.current.startY;
                  onMoveFloat(
                    dragRef.current.id,
                    Math.max(12, dragRef.current.origX + dx),
                    Math.max(32, dragRef.current.origY + dy)
                  );
                };
                const onUp = () => {
                  dragRef.current = null;
                  window.removeEventListener("mousemove", onMove);
                  window.removeEventListener("mouseup", onUp);
                };
                window.addEventListener("mousemove", onMove);
                window.addEventListener("mouseup", onUp);
              }}
              title="Drag floating window"
            />
          )}

          {/* Whisper-quiet hover-only corner controls so windows look authentically titlebar-free */}
          {interactive && (
            <div
              className="hypr-hover-actions"
              style={{
                backgroundColor: `${palette.darkerBackground}e6`,
                color: palette.foreground,
                borderColor: `${palette.muted}55`,
              }}
            >
              <button
                type="button"
                title="Toggle Float (Alt+T)"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFloat(win.id);
                }}
              >
                <Move size={11} />
              </button>
              <button
                type="button"
                title="Toggle Fullscreen (Alt+F)"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFullscreen(win.id);
                }}
              >
                {isFullscreen ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              </button>
              <button
                type="button"
                title="Close Window (Alt+W)"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseWindow(win.id);
                }}
              >
                <X size={12} />
              </button>
            </div>
          )}

          <div className="hypr-window-content">{renderWindowContent(win)}</div>
        </div>
      </div>
    );
  };

  // Authentic Hyprland dwindle-style tiling layout
  const renderDwindleTree = (list: DesktopWindow[], depth = 0): React.ReactNode => {
    if (list.length === 0) return null;
    if (list.length === 1) {
      return renderWindowFrame(list[0], { flex: 1, minWidth: 0, minHeight: 0 });
    }
    const isRow = (depth % 2 === 0) !== splitReversed;
    const [first, ...rest] = list;
    return (
      <div
        className="dwindle-split"
        style={{
          flexDirection: isRow ? "row" : "column",
          gap: `${gapsIn}px`,
        }}
      >
        {renderWindowFrame(first, { flex: 1, minWidth: 0, minHeight: 0 })}
        <div style={{ flex: 1, display: "flex", minWidth: 0, minHeight: 0 }}>
          {renderDwindleTree(rest, depth + 1)}
        </div>
      </div>
    );
  };

  const fullscreenWin = wsWindows.find((w) => w.id === fullscreenWindowId) || null;

  return (
    <div
      className="desktop-canvas"
      style={
        {
          "--om-bg": palette.background,
          "--om-fg": palette.foreground,
          "--om-accent": palette.accent,
          "--om-selection": palette.selection,
          "--om-muted": palette.muted,
          "--om-darker": palette.darkerBackground,
          color: palette.foreground,
        } as React.CSSProperties
      }
      onClick={() => {
        if (interactive && activePopover) onTogglePopover(null);
      }}
    >
      <BackgroundStage
        background={bg}
        compiled={compiled}
        playIntros={playIntros}
        playLoops={playLoops}
        introReplayNonce={introReplayNonce}
        onPaletteReveal={onPaletteReveal}
        onStageStatus={onStageStatus}
        onDesktopDoubleClick={(btn) => {
          if (!interactive) return;
          if (btn === "left") onOpenBackgrounds();
          else onOpenThemes();
        }}
      />

      {showBar && (
        <QuattroBar
          compiled={compiled}
          themeName={theme.name}
          activeWorkspace={activeWorkspace}
          occupiedWorkspaces={occupiedWorkspaces}
          activePopover={interactive ? activePopover : null}
          onSelectWorkspace={onSelectWorkspace}
          onTogglePopover={onTogglePopover}
          onSpawnWindow={onSpawnWindow}
          onOpenThemes={onOpenThemes}
          onOpenBackgrounds={onOpenBackgrounds}
          onOpenKeybindings={onOpenKeybindings}
          onOpenLock={onOpenLock}
          onToggleCompare={onToggleCompare}
          compareMode={compareMode}
          compact={compact}
          stageStatus={stageStatus}
        />
      )}

      {/* Tiling workspace layer */}
      <main
        className="desktop-workspace"
        style={{
          top: showBar ? `${compiled.shell.barHeight}px` : "0px",
          padding: `${gapsOut}px`,
          paddingBottom: `${Math.max(gapsOut, 58)}px`,
        }}
      >
        {fullscreenWin ? (
          <div className="dwindle-split">
            {renderWindowFrame(fullscreenWin, { flex: 1, minWidth: 0, minHeight: 0 })}
          </div>
        ) : (
          renderDwindleTree(tiledWindows)
        )}

        {/* Floating windows */}
        {!fullscreenWin &&
          floatingWindows.map((win) =>
            renderWindowFrame(
              win,
              {
                position: "absolute",
                left: `${win.floatX ?? 120}px`,
                top: `${win.floatY ?? 72}px`,
                width: `${win.floatW ?? 580}px`,
                height: `${win.floatH ?? 390}px`,
                zIndex: win.id === focusedWindowId ? 25 : 20,
              },
              true
            )
          )}
      </main>
    </div>
  );
};
