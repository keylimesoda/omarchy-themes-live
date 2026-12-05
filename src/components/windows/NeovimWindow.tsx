import React, { useState } from "react";
import type { CompiledTheme, ThemeRecord } from "../../types";

interface NeovimWindowProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
}

type BufferKey = "colors.toml" | "hyprland.lua" | "shell.toml";

export const NeovimWindow: React.FC<NeovimWindowProps> = ({ theme, compiled }) => {
  const { palette } = compiled;
  const [buf, setBuf] = useState<BufferKey>("colors.toml");

  const getContent = (): string => {
    if (buf === "colors.toml") {
      return (
        theme.files?.colorsToml?.trim() ||
        `# Derived palette for ${theme.name}\nmode = "${compiled.mode}"\nbackground = "${palette.background}"\nforeground = "${palette.foreground}"\naccent = "${palette.accent}"`
      );
    }
    if (buf === "hyprland.lua") {
      return (
        theme.files?.hyprlandLua?.trim() ||
        `-- Generated from colors.toml via Omarchy template\nlocal active_border_color = "${compiled.hyprland.activeBorder}"\nlocal inactive_border_color = "${compiled.hyprland.inactiveBorder}"\n\nhl.config({\n  general = {\n    border_size = ${compiled.hyprland.borderSize},\n    gaps_in = ${compiled.hyprland.gapsIn},\n    gaps_out = ${compiled.hyprland.gapsOut},\n    col = {\n      active_border = active_border_color,\n      inactive_border = inactive_border_color,\n    },\n  },\n})`
      );
    }
    return (
      theme.files?.shellToml?.trim() ||
      `# Generated Quattro shell tokens for ${theme.name}\n[bar]\nbackground = "${compiled.shell.barBgSolid}"\ntext = "${compiled.shell.barText}"\nactive = "${compiled.shell.barActive}"\nsize-horizontal = ${compiled.shell.barHeight}\n\n[popups]\nbackground = "${palette.background}"\nborder = "${compiled.shell.popupBorder}"`
    );
  };

  const lines = getContent().split("\n").slice(0, 42);

  const highlightLine = (line: string) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("#") || trimmed.startsWith("--")) {
      return <span style={{ color: palette.muted, fontStyle: "italic" }}>{line}</span>;
    }
    if (/^\[[^\]]+\]$/.test(trimmed)) {
      return <span style={{ color: palette.magenta, fontWeight: 700 }}>{line}</span>;
    }
    const kv = line.match(/^(\s*)([A-Za-z0-9_.-]+)(\s*=\s*)(.+)$/);
    if (kv) {
      const hexMatch = kv[4].match(/#[0-9A-Fa-f]{6}/);
      return (
        <>
          <span>{kv[1]}</span>
          <span style={{ color: palette.cyan }}>{kv[2]}</span>
          <span style={{ color: palette.muted }}>{kv[3]}</span>
          <span style={{ color: hexMatch ? palette.green : palette.yellow }}>{kv[4]}</span>
          {hexMatch && (
            <span
              className="nvim-inline-swatch"
              style={{ backgroundColor: hexMatch[0], borderColor: `${palette.foreground}44` }}
            />
          )}
        </>
      );
    }
    if (trimmed.startsWith("local ")) {
      return (
        <>
          <span style={{ color: palette.magenta }}>local </span>
          <span style={{ color: palette.blue }}>{line.slice(line.indexOf("local ") + 6)}</span>
        </>
      );
    }
    return <span style={{ color: palette.foreground }}>{line}</span>;
  };

  return (
    <div
      className="nvim-body"
      style={{
        backgroundColor: palette.background,
        color: palette.foreground,
      }}
    >
      {/* Bufferline */}
      <div
        className="nvim-tabs"
        style={{
          backgroundColor: palette.darkerBackground,
          borderBottom: `1px solid ${palette.muted}33`,
        }}
      >
        {(["colors.toml", "hyprland.lua", "shell.toml"] as BufferKey[]).map((name) => {
          const active = buf === name;
          return (
            <button
              key={name}
              type="button"
              className={`nvim-tab ${active ? "is-active" : ""}`}
              onClick={() => setBuf(name)}
              style={{
                backgroundColor: active ? palette.background : "transparent",
                color: active ? palette.accent : palette.muted,
                borderBottom: active ? `2px solid ${palette.accent}` : "2px solid transparent",
              }}
            >
              {name}
            </button>
          );
        })}
      </div>

      {/* Code viewport */}
      <div className="nvim-code">
        {lines.map((line, i) => (
          <div
            key={i}
            className="nvim-line"
            style={i === 2 ? { backgroundColor: `${palette.selection}88` } : undefined}
          >
            <span
              className="nvim-lineno"
              style={{ color: i === 2 ? palette.accent : palette.muted }}
            >
              {i + 1}
            </span>
            <span className="nvim-text">{highlightLine(line)}</span>
          </div>
        ))}
      </div>

      {/* Lualine statusline */}
      <div
        className="nvim-statusline"
        style={{
          backgroundColor: palette.darkerBackground,
          color: palette.lightForeground,
        }}
      >
        <span
          className="nvim-mode-pill"
          style={{
            backgroundColor: palette.accent,
            color: palette.background,
          }}
        >
          NORMAL
        </span>
        <span style={{ color: palette.foreground }}>{theme.slug}/{buf}</span>
        <span className="nvim-status-right" style={{ color: palette.muted }}>
          utf-8 · {buf.endsWith(".lua") ? "lua" : "toml"} · {lines.length}L
        </span>
      </div>
    </div>
  );
};
