import React, { useEffect, useState } from "react";
import {
  Activity,
  Bluetooth,
  Bot,
  ChevronRight,
  CloudSun,
  Columns2,
  FileCode2,
  Globe,
  Info,
  Keyboard,
  Lock,
  Monitor,
  Palette,
  Power,
  Sparkles,
  Terminal,
  Volume2,
  Wifi,
  Image as ImageIcon,
} from "lucide-react";
import type { BarPopoverId, CompiledTheme, WindowKind } from "../types";
import { OmarchyMark } from "./OmarchyLogo";

interface QuattroBarProps {
  compiled: CompiledTheme;
  themeName: string;
  activeWorkspace: number;
  occupiedWorkspaces: Set<number>;
  activePopover: BarPopoverId;
  onSelectWorkspace: (ws: number) => void;
  onTogglePopover: (id: BarPopoverId) => void;
  onSpawnWindow: (kind: WindowKind) => void;
  onOpenThemes: () => void;
  onOpenBackgrounds: () => void;
  onOpenKeybindings: () => void;
  onOpenLock: () => void;
  onToggleCompare: () => void;
  compareMode: boolean;
  compact?: boolean;
  stageStatus?: "intro" | "loop" | "still" | "transition";
}

function formatClock(now: Date, alt: boolean): string {
  if (alt) {
    const day = now.getDate();
    const month = now.toLocaleDateString("en-US", { month: "long" });
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const week = Math.ceil(((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);
    return `${day} ${month} W${String(week).padStart(2, "0")} ${now.getFullYear()}`;
  }
  const weekday = now.toLocaleDateString("en-US", { weekday: "long" });
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${weekday} ${hh}:${mm}`;
}

export const QuattroBar: React.FC<QuattroBarProps> = ({
  compiled,
  themeName,
  activeWorkspace,
  occupiedWorkspaces,
  activePopover,
  onSelectWorkspace,
  onTogglePopover,
  onSpawnWindow,
  onOpenThemes,
  onOpenBackgrounds,
  onOpenKeybindings,
  onOpenLock,
  onToggleCompare,
  compareMode,
  compact = false,
  stageStatus = "still",
}) => {
  const [now, setNow] = useState(() => new Date());
  const [altClock, setAltClock] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const { shell, palette } = compiled;

  return (
    <header
      className="quattro-bar"
      style={{
        height: `${shell.barHeight}px`,
        backgroundColor: shell.barBg,
        color: shell.barText,
        borderBottom: `1px solid ${palette.muted}33`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Left: Omarchy menu mark + Workspaces 1..5 */}
      <div className="bar-section bar-left">
        <button
          type="button"
          className={`bar-btn bar-brand-btn ${activePopover === "menu" ? "is-active" : ""}`}
          onClick={() => onTogglePopover(activePopover === "menu" ? null : "menu")}
          title="Omarchy Menu (Alt+Space)"
          style={{
            color: activePopover === "menu" ? palette.accent : shell.barText,
          }}
        >
          <OmarchyMark size={13} color="currentColor" />
        </button>

        <nav className="bar-workspaces" aria-label="Workspaces">
          {[1, 2, 3, 4, 5].map((ws) => {
            const isActive = ws === activeWorkspace;
            const isOccupied = occupiedWorkspaces.has(ws);
            return (
              <button
                key={ws}
                type="button"
                className={`bar-ws-btn ${isActive ? "is-active" : ""} ${isOccupied ? "is-occupied" : ""}`}
                onClick={() => onSelectWorkspace(ws)}
                title={`Workspace ${ws} (Alt+${ws})`}
                style={{
                  color: isActive ? palette.accent : isOccupied ? shell.barText : palette.muted,
                  backgroundColor: isActive ? `${palette.foreground}1c` : "transparent",
                }}
              >
                <span>{ws}</span>
                {isOccupied && !isActive && (
                  <span
                    className="bar-ws-dot"
                    style={{ backgroundColor: palette.accent }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {!compact && stageStatus === "intro" && (
          <span
            className="bar-live-pill"
            style={{
              color: palette.accent,
              borderColor: `${palette.accent}55`,
              backgroundColor: `${palette.accent}18`,
            }}
          >
            <Sparkles size={10} />
            INTRO
          </span>
        )}
        {!compact && stageStatus === "loop" && (
          <span
            className="bar-live-pill"
            style={{
              color: palette.cyan,
              borderColor: `${palette.cyan}44`,
              backgroundColor: `${palette.cyan}14`,
            }}
          >
            LOOP
          </span>
        )}
      </div>

      {/* Center: Clock + Weather */}
      <div className="bar-section bar-center">
        <button
          type="button"
          className={`bar-btn bar-clock-btn ${activePopover === "clock" ? "is-active" : ""}`}
          onClick={() => {
            setAltClock((prev) => !prev);
            onTogglePopover(activePopover === "clock" ? null : "clock");
          }}
          title="Clock (click to toggle date / preview calendar)"
          style={{ color: shell.barText }}
        >
          {formatClock(now, altClock)}
        </button>
        {!compact && (
          <button
            type="button"
            className={`bar-btn bar-weather-btn ${activePopover === "weather" ? "is-active" : ""}`}
            onClick={() => onTogglePopover(activePopover === "weather" ? null : "weather")}
            title="Weather preview (dummy widget)"
            style={{ color: palette.lightForeground }}
          >
            <CloudSun size={12} />
            <span>16°</span>
          </button>
        )}
      </div>

      {/* Right: Dummy Quattro status widgets (non-active preview popovers) */}
      <div className="bar-section bar-right">
        {!compact && (
          <>
            <button
              type="button"
              className={`bar-btn bar-kbd-btn ${activePopover === "keyboard" ? "is-active" : ""}`}
              onClick={() => onTogglePopover(activePopover === "keyboard" ? null : "keyboard")}
              title="Keyboard Layout (preview)"
              style={{ color: palette.lightForeground }}
            >
              US
            </button>
            <button
              type="button"
              className={`bar-btn ${activePopover === "agents" ? "is-active" : ""}`}
              onClick={() => onTogglePopover(activePopover === "agents" ? null : "agents")}
              title="Omarchy Agents (preview)"
              style={{ color: activePopover === "agents" ? palette.accent : shell.barText }}
            >
              <Bot size={13} />
            </button>
            <button
              type="button"
              className={`bar-btn ${activePopover === "bluetooth" ? "is-active" : ""}`}
              onClick={() => onTogglePopover(activePopover === "bluetooth" ? null : "bluetooth")}
              title="Bluetooth (preview)"
              style={{ color: activePopover === "bluetooth" ? palette.accent : shell.barText }}
            >
              <Bluetooth size={13} />
            </button>
          </>
        )}
        <button
          type="button"
          className={`bar-btn ${activePopover === "audio" ? "is-active" : ""}`}
          onClick={() => onTogglePopover(activePopover === "audio" ? null : "audio")}
          title="Audio (preview)"
          style={{ color: activePopover === "audio" ? palette.accent : shell.barText }}
        >
          <Volume2 size={13} />
        </button>
        <button
          type="button"
          className={`bar-btn ${activePopover === "network" ? "is-active" : ""}`}
          onClick={() => onTogglePopover(activePopover === "network" ? null : "network")}
          title="Network (preview)"
          style={{ color: activePopover === "network" ? palette.accent : shell.barText }}
        >
          <Wifi size={13} />
        </button>
        {!compact && (
          <button
            type="button"
            className={`bar-btn ${activePopover === "monitor" ? "is-active" : ""}`}
            onClick={() => onTogglePopover(activePopover === "monitor" ? null : "monitor")}
            title="Display (preview)"
            style={{ color: activePopover === "monitor" ? palette.accent : shell.barText }}
          >
            <Monitor size={13} />
          </button>
        )}
        <button
          type="button"
          className={`bar-btn ${activePopover === "power" ? "is-active" : ""}`}
          onClick={() => onTogglePopover(activePopover === "power" ? null : "power")}
          title="Power & Session (preview)"
          style={{ color: activePopover === "power" ? shell.barActive : shell.barText }}
        >
          <Power size={13} />
        </button>
      </div>

      {/* Active Popover (Omarchy Menu or Dummy Quattro Widget Card) */}
      {activePopover === "menu" && (
        <div
          className="quattro-popover popover-left"
          style={{
            top: `${shell.barHeight + 6}px`,
            backgroundColor: shell.menuBg,
            color: shell.menuText,
            borderColor: shell.menuBorder,
          }}
        >
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title" style={{ color: palette.accent }}>
              Omarchy Menu
            </span>
            <span className="popover-meta" style={{ color: palette.muted }}>
              {themeName}
            </span>
          </div>

          <div className="menu-group">
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onSpawnWindow("terminal");
                onTogglePopover(null);
              }}
            >
              <Terminal size={13} />
              <span>Terminal</span>
              <kbd>Alt+↵</kbd>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onSpawnWindow("browser");
                onTogglePopover(null);
              }}
            >
              <Globe size={13} />
              <span>Browser (Faux)</span>
              <kbd>Alt+⇧+B</kbd>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onSpawnWindow("btop");
                onTogglePopover(null);
              }}
            >
              <Activity size={13} />
              <span>Activity (btop)</span>
              <kbd>Alt+⇧+T</kbd>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onSpawnWindow("neovim");
                onTogglePopover(null);
              }}
            >
              <FileCode2 size={13} />
              <span>Editor (Neovim)</span>
              <kbd>Alt+⇧+N</kbd>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onSpawnWindow("about");
                onTogglePopover(null);
              }}
            >
              <Info size={13} />
              <span>About &amp; Theme Inspector</span>
              <kbd>Alt+⇧+F</kbd>
            </button>
          </div>

          <div className="menu-divider" style={{ backgroundColor: `${palette.muted}44` }} />

          <div className="menu-group">
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onTogglePopover(null);
                onOpenThemes();
              }}
            >
              <Palette size={13} />
              <span>Style → Themes</span>
              <ChevronRight size={12} className="menu-chevron" />
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onTogglePopover(null);
                onOpenBackgrounds();
              }}
            >
              <ImageIcon size={13} />
              <span>Style → Backgrounds</span>
              <ChevronRight size={12} className="menu-chevron" />
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onTogglePopover(null);
                onToggleCompare();
              }}
            >
              <Columns2 size={13} />
              <span>{compareMode ? "Exit Head-to-Head" : "Compare Two Themes (H2H)"}</span>
              <kbd>Alt+C</kbd>
            </button>
          </div>

          <div className="menu-divider" style={{ backgroundColor: `${palette.muted}44` }} />

          <div className="menu-group">
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onTogglePopover(null);
                onOpenKeybindings();
              }}
            >
              <Keyboard size={13} />
              <span>Keybindings</span>
              <kbd>Alt+K</kbd>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onTogglePopover(null);
                onOpenLock();
              }}
            >
              <Lock size={13} />
              <span>Lock Screen Preview</span>
              <kbd>Alt+⌃+L</kbd>
            </button>
          </div>
        </div>
      )}

      {activePopover && activePopover !== "menu" && (
        <DummyWidgetPopover
          id={activePopover}
          compiled={compiled}
          now={now}
          onClose={() => onTogglePopover(null)}
          onOpenLock={onOpenLock}
        />
      )}
    </header>
  );
};

const DummyWidgetPopover: React.FC<{
  id: Exclude<BarPopoverId, null | "menu">;
  compiled: CompiledTheme;
  now: Date;
  onClose: () => void;
  onOpenLock: () => void;
}> = ({ id, compiled, now, onClose, onOpenLock }) => {
  const { shell, palette } = compiled;
  const alignClass =
    id === "clock" || id === "weather" ? "popover-center" : "popover-right";

  return (
    <div
      className={`quattro-popover ${alignClass}`}
      style={{
        top: `${shell.barHeight + 6}px`,
        backgroundColor: shell.popupBg,
        color: shell.popupText,
        borderColor: shell.popupBorder,
      }}
    >
      {id === "clock" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Calendar</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-cal-month" style={{ color: palette.accent }}>
            {now.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </div>
          <div className="dummy-cal-grid">
            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
              <span key={d} className="dummy-cal-head" style={{ color: palette.muted }}>
                {d}
              </span>
            ))}
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
              const isToday = d === now.getDate();
              return (
                <span
                  key={d}
                  className="dummy-cal-day"
                  style={
                    isToday
                      ? { backgroundColor: palette.accent, color: palette.background, fontWeight: 700 }
                      : undefined
                  }
                >
                  {d}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {id === "weather" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Weather</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-stat-row">
            <span style={{ fontSize: "20px", fontWeight: 600, color: palette.accent }}>16°C</span>
            <span style={{ color: palette.lightForeground }}>Partly Cloudy · Wind 9 km/h</span>
          </div>
          <div className="dummy-kv-list">
            <div>
              <span style={{ color: palette.muted }}>Humidity</span>
              <span>58%</span>
            </div>
            <div>
              <span style={{ color: palette.muted }}>UV Index</span>
              <span>3 Moderate</span>
            </div>
          </div>
        </div>
      )}

      {id === "keyboard" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Keyboard Layout</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-list">
            <div className="dummy-list-row is-selected" style={{ backgroundColor: palette.selection, color: palette.accent }}>
              <span>English (US)</span>
              <span>Active</span>
            </div>
            <div className="dummy-list-row">
              <span>English (Intl, altgr)</span>
              <span style={{ color: palette.muted }}>Alt</span>
            </div>
          </div>
        </div>
      )}

      {id === "agents" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Agents</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-list">
            <div className="dummy-list-row">
              <span style={{ color: palette.green }}>●</span>
              <span>omarchy-theme-wasm</span>
              <span style={{ color: palette.muted }}>idle</span>
            </div>
            <div className="dummy-list-row">
              <span style={{ color: palette.accent }}>●</span>
              <span>quattro-shell-sim</span>
              <span style={{ color: palette.muted }}>ready</span>
            </div>
          </div>
        </div>
      )}

      {id === "bluetooth" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Bluetooth</span>
            <span className="popover-badge" style={{ color: palette.green }}>
              ON
            </span>
          </div>
          <div className="dummy-list">
            <div className="dummy-list-row is-selected" style={{ backgroundColor: palette.selection }}>
              <span>Studio Headphones</span>
              <span style={{ color: palette.green }}>88%</span>
            </div>
            <div className="dummy-list-row">
              <span>HHKB Hybrid Type-S</span>
              <span style={{ color: palette.muted }}>Connected</span>
            </div>
            <div className="dummy-list-row">
              <span>MX Master 3S</span>
              <span style={{ color: palette.muted }}>Paired</span>
            </div>
          </div>
        </div>
      )}

      {id === "audio" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Audio</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-slider-block">
            <div className="dummy-slider-label">
              <span>Output · Studio DAC</span>
              <span style={{ color: palette.accent }}>72%</span>
            </div>
            <div className="dummy-bar-track" style={{ backgroundColor: palette.selection }}>
              <div className="dummy-bar-fill" style={{ width: "72%", backgroundColor: palette.accent }} />
            </div>
          </div>
          <div className="dummy-slider-block">
            <div className="dummy-slider-label">
              <span>Input · Shure MV7+</span>
              <span style={{ color: palette.cyan }}>64%</span>
            </div>
            <div className="dummy-bar-track" style={{ backgroundColor: palette.selection }}>
              <div className="dummy-bar-fill" style={{ width: "64%", backgroundColor: palette.cyan }} />
            </div>
          </div>
        </div>
      )}

      {id === "network" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Network</span>
            <span className="popover-badge" style={{ color: palette.green }}>
              WI-FI 6E
            </span>
          </div>
          <div className="dummy-list">
            <div className="dummy-list-row is-selected" style={{ backgroundColor: palette.selection }}>
              <span style={{ color: palette.accent }}>Studio-6GHz</span>
              <span style={{ color: palette.green }}>1.2 Gbps</span>
            </div>
            <div className="dummy-list-row">
              <span>Omarchy-Lab</span>
              <span style={{ color: palette.muted }}>WPA3</span>
            </div>
            <div className="dummy-list-row">
              <span>Guest-5G</span>
              <span style={{ color: palette.muted }}>WPA2</span>
            </div>
          </div>
        </div>
      )}

      {id === "monitor" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Display</span>
            <span className="popover-badge" style={{ color: palette.lightForeground }}>
              PREVIEW
            </span>
          </div>
          <div className="dummy-kv-list">
            <div>
              <span style={{ color: palette.muted }}>Output</span>
              <span>DP-1 · 3840×2160@120Hz</span>
            </div>
            <div>
              <span style={{ color: palette.muted }}>Scale</span>
              <span>1.50× · Night Light Off</span>
            </div>
          </div>
        </div>
      )}

      {id === "power" && (
        <div className="dummy-card">
          <div className="popover-header" style={{ borderColor: `${palette.muted}44` }}>
            <span className="popover-title">Power &amp; Session</span>
            <span className="popover-badge" style={{ color: palette.green }}>
              96%
            </span>
          </div>
          <div className="dummy-list">
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onClose();
                onOpenLock();
              }}
            >
              <Lock size={13} />
              <span>Preview Lock Screen</span>
              <kbd>Alt+⌃+L</kbd>
            </button>
            <div className="dummy-list-row" style={{ color: palette.muted }}>
              <span>Profile: Performance</span>
              <span>14.2W</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
