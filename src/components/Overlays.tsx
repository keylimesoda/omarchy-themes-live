import React, { useEffect, useState } from "react";
import { Lock, X } from "lucide-react";
import type { CompiledTheme, ThemeBackground, ThemeRecord } from "../types";
import { OmarchyWordmark } from "./OmarchyLogo";

interface KeybindingsModalProps {
  open: boolean;
  compiled: CompiledTheme;
  themeCount: number;
  onClose: () => void;
}

function buildBindingGroups(themeCount: number): Array<{
  title: string;
  items: Array<[string, string, string]>;
}> {
  return [
    {
      title: "Theme & Wallpaper Navigation",
      items: [
        ["Alt+Ctrl+T  /  T", "SUPER+CTRL+T", `Open Theme Catalog (${themeCount} themes)`],
        ["[  /  ]  or  ←  /  →", "Quick Browse", "Switch to Previous / Next Theme"],
        ["Alt+Ctrl+Space  /  B", "SUPER+CTRL+SPACE", "Toggle Background Filmstrip Picker"],
        ["↑ / ↓  or  ⇧W / W", "omarchy-theme-bg-next", "Previous / Next Wallpaper (Slanted Cut / Intro)"],
        ["← / →  or  1–9 (in Picker)", "Quick Pick", "Step or Jump Directly to Wallpaper in Picker"],
        ["H", "Clean Desktop", "Hide / Restore Windows to Inspect Wallpaper"],
        ["R", "Replay Intro", "Replay Built-in MP4 Intro Video"],
        ["I", "Install Theme", "Open Install Command for Current Theme"],
        ["Alt+C  /  C", "Compare H2H", "Toggle Interactive Side-by-Side Comparison"],
      ],
    },
    {
      title: "Omarchy Applications",
      items: [
        ["Alt+Enter", "SUPER+RETURN", "Launch Terminal (Ghostty + fastfetch)"],
        ["Alt+Shift+B", "SUPER+SHIFT+B", "Launch Faux Chromium Browser"],
        ["Alt+Shift+T", "SUPER+SHIFT+T", "Launch Activity Monitor (btop)"],
        ["Alt+Shift+N", "SUPER+SHIFT+N", "Launch Neovim Theme Inspector"],
        ["Alt+Shift+F", "SUPER+SHIFT+F", "Launch About Omarchy & Swatches"],
      ],
    },
    {
      title: "Hyprland Tiling & Quattro Shell",
      items: [
        ["Alt+Space", "SUPER+SPACE", "Toggle Omarchy Root Menu"],
        ["Alt+W  /  Alt+Q", "SUPER+W / Q", "Close Active Window"],
        ["Alt+1 .. 5", "SUPER+1..5", "Switch Workspace 1–5"],
        ["Alt+J", "SUPER+J", "Toggle Split Orientation"],
        ["Alt+T", "SUPER+T", "Toggle Floating / Tiling Window"],
        ["Alt+F", "SUPER+F", "Toggle Fullscreen Window"],
        ["Alt+Shift+Space", "SUPER+SHIFT+SPACE", "Toggle Quattro Top Bar"],
        ["Alt+Shift+Backspace", "SUPER+SHIFT+BS", "Toggle Window Gaps"],
        ["Alt+Backspace", "SUPER+BACKSPACE", "Toggle Window Transparency"],
        ["Alt+Ctrl+L", "SUPER+CTRL+L", "Preview Omarchy Lock Screen"],
        ["Alt+K  /  ?", "SUPER+K", "Show Keybindings"],
      ],
    },
  ];
}

export const KeybindingsModal: React.FC<KeybindingsModalProps> = ({
  open,
  compiled,
  themeCount,
  onClose,
}) => {
  if (!open) return null;
  const { shell, palette } = compiled;
  const groups = buildBindingGroups(themeCount);

  return (
    <div
      className="modal-scrim"
      style={{ backgroundColor: `${palette.darkerBackground}bc` }}
      onClick={onClose}
    >
      <div
        className="keybinds-modal"
        style={{
          backgroundColor: shell.menuBg,
          color: shell.menuText,
          borderColor: palette.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="catalog-header" style={{ borderColor: `${palette.muted}3a` }}>
          <div className="catalog-title-block">
            <h2 style={{ color: palette.brightForeground }}>Omarchy Keybindings</h2>
            <span style={{ color: palette.muted }}>
              Browser-safe Alt chords mirror native Hyprland SUPER bindings so your host OS stays untouched
            </span>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            style={{ color: palette.muted }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="keybinds-columns">
          {groups.map((group) => (
            <div key={group.title} className="keybinds-group">
              <h3 style={{ color: palette.accent }}>{group.title}</h3>
              <div className="keybinds-list">
                {group.items.map(([browserKey, omarchyKey, desc]) => (
                  <div
                    key={desc}
                    className="keybind-row"
                    style={{ borderColor: `${palette.muted}2a` }}
                  >
                    <kbd
                      style={{
                        backgroundColor: palette.darkerBackground,
                        color: palette.brightForeground,
                        borderColor: `${palette.muted}55`,
                      }}
                    >
                      {browserKey}
                    </kbd>
                    <span className="keybind-desc">{desc}</span>
                    <span className="keybind-native" style={{ color: palette.muted }}>
                      {omarchyKey}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface LockScreenOverlayProps {
  open: boolean;
  theme: ThemeRecord;
  compiled: CompiledTheme;
  background: ThemeBackground | null;
  onUnlock: () => void;
}

export const LockScreenOverlay: React.FC<LockScreenOverlayProps> = ({
  open,
  theme,
  compiled,
  background,
  onUnlock,
}) => {
  const [pass, setPass] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    setPass("");
    const id = window.setInterval(() => setNow(new Date()), 5000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;
  const { shell, palette } = compiled;
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");

  return (
    <div
      className="lock-overlay"
      style={{
        backgroundColor: palette.darkerBackground,
        color: shell.lockText,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {background?.stillUrl ? (
        <img className="lock-bg" src={background.stillUrl} alt="" />
      ) : background?.loopUrl || background?.introUrl ? (
        <video
          className="lock-bg"
          src={`${background.loopUrl || background.introUrl}#t=0.1`}
          muted
          playsInline
          preload="metadata"
        />
      ) : theme.previewUrl ? (
        <img className="lock-bg" src={theme.previewUrl} alt="" />
      ) : null}
      <div
        className="lock-scrim"
        style={{ backgroundColor: shell.lockBg }}
      />
      <div className="lock-center">
        <div className="lock-time" style={{ color: shell.lockText }}>
          {hh}:{mm}
        </div>
        <div className="lock-date" style={{ color: palette.lightForeground }}>
          {now.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </div>

        <form
          className="lock-form"
          onSubmit={(e) => {
            e.preventDefault();
            onUnlock();
          }}
        >
          <div
            className="lock-input-wrap"
            style={{
              backgroundColor: palette.darkerBackground,
              borderColor: shell.lockBorder,
            }}
          >
            <Lock size={14} style={{ color: palette.accent }} />
            <input
              type="password"
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="Press Enter to unlock preview..."
              style={{ color: shell.lockText, caretColor: palette.accent }}
            />
          </div>
          <button
            type="submit"
            className="lock-unlock-btn"
            style={{
              backgroundColor: palette.accent,
              color: palette.background,
            }}
          >
            Unlock {theme.name}
          </button>
        </form>

        <OmarchyWordmark color={`${shell.lockText}55`} className="lock-wordmark" />
      </div>
    </div>
  );
};
