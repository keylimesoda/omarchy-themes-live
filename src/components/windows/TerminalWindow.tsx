import React, { useRef, useState } from "react";
import type { CompiledTheme, ThemeBackground, ThemeRecord } from "../../types";
import { OmarchyWordmark } from "../OmarchyLogo";

interface TerminalWindowProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
  background: ThemeBackground | null;
  onRunThemeCommand?: (query: string) => void;
  onNextBackground?: () => void;
}

interface TermLine {
  id: number;
  kind: "cmd" | "out" | "accent" | "error";
  text: string;
}

export const TerminalWindow: React.FC<TerminalWindowProps> = ({
  theme,
  compiled,
  background,
  onRunThemeCommand,
  onNextBackground,
}) => {
  const { palette } = compiled;
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<TermLine[]>([]);
  const [showFetch, setShowFetch] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = input.trim();
    setInput("");
    if (!raw) return;

    const push = (kind: TermLine["kind"], text: string) => {
      setHistory((prev) => [...prev.slice(-24), { id: nextId.current++, kind, text }]);
    };

    push("cmd", raw);
    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === "clear") {
      setHistory([]);
      setShowFetch(false);
    } else if (cmd === "fastfetch" || cmd === "neofetch") {
      setShowFetch(true);
    } else if (cmd === "help") {
      push("accent", "Available preview commands:");
      push("out", "  fastfetch         show Omarchy & theme summary");
      push("out", "  theme <name>      switch active theme (e.g. theme gruvbox)");
      push("out", "  bg                cycle to next wallpaper");
      push("out", "  ls                list files in current theme");
      push("out", "  clear             clear terminal");
    } else if (cmd === "bg" || raw === "omarchy theme bg next") {
      onNextBackground?.();
      push("accent", "Cycling wallpaper with Omarchy background transition...");
    } else if (cmd === "theme" && parts.length > 1) {
      const target = parts.slice(1).join(" ");
      onRunThemeCommand?.(target);
      push("accent", `Switching theme → ${target}`);
    } else if (raw.startsWith("omarchy theme set ")) {
      const target = raw.slice("omarchy theme set ".length).replace(/^["']|["']$/g, "");
      onRunThemeCommand?.(target);
      push("accent", `omarchy-theme-set "${target}"`);
    } else if (cmd === "ls") {
      const present = [
        theme.files?.colorsToml && "colors.toml",
        theme.files?.shellToml && "shell.toml",
        theme.files?.hyprlandLua && "hyprland.lua",
        theme.files?.btopTheme && "btop.theme",
        theme.files?.chromiumTheme && "chromium.theme",
        "backgrounds/",
        "preview.png",
      ].filter(Boolean);
      push("out", present.join("   "));
    } else if (cmd === "whoami") {
      push("out", "omarchy@quattro-live");
    } else if (cmd === "uname") {
      push("out", "Linux omarchy-live 6.18.0-arch1-1 x86_64 GNU/Linux (WASM)");
    } else {
      push("error", `zsh: command not found: ${cmd} (try 'help')`);
    }
  };

  return (
    <div
      className="term-body"
      style={{
        backgroundColor: palette.background,
        color: palette.foreground,
      }}
      onClick={() => inputRef.current?.focus()}
    >
      {showFetch && (
        <div className="term-fetch">
          <div className="term-fetch-logo">
            <OmarchyWordmark color={palette.accent} className="term-wordmark" />
            <div className="term-swatches-row">
              {palette.ansi.slice(0, 8).map((c, idx) => (
                <span key={idx} className="term-swatch" style={{ backgroundColor: c }} title={`color${idx}: ${c}`} />
              ))}
            </div>
            <div className="term-swatches-row">
              {palette.ansi.slice(8, 16).map((c, idx) => (
                <span key={idx} className="term-swatch" style={{ backgroundColor: c }} title={`color${idx + 8}: ${c}`} />
              ))}
            </div>
          </div>

          <div className="term-fetch-info">
            <div className="term-fetch-title">
              <span style={{ color: palette.accent, fontWeight: 700 }}>omarchy</span>
              <span style={{ color: palette.muted }}>@</span>
              <span style={{ color: palette.cyan, fontWeight: 700 }}>quattro-live</span>
            </div>
            <div className="term-fetch-sep" style={{ color: palette.muted }}>
              ────────────────────────────
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Theme</span>
              <span>
                {theme.name}{" "}
                <span style={{ color: palette.muted }}>({compiled.mode})</span>
              </span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Source</span>
              <span>
                {theme.source} · {theme.author}
              </span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Engine</span>
              <span style={{ color: palette.green }}>
                {compiled.engine === "rust-wasm" ? "Rust WebAssembly" : "TS Fallback"}
              </span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>WM</span>
              <span>Hyprland (dwindle · {compiled.hyprland.borderSize}px border)</span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Backdrop</span>
              <span>
                {background ? background.label : "Palette gradient"}
                {background?.introUrl ? " · MP4 Intro" : ""}
                {background?.loopUrl ? " · Loop" : ""}
              </span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Contrast</span>
              <span>
                fg/bg <strong style={{ color: palette.yellow }}>{compiled.contrastFgBg}:1</strong> · accent{" "}
                <strong style={{ color: palette.magenta }}>{compiled.contrastAccentBg}:1</strong>
              </span>
            </div>
            <div className="term-kv">
              <span style={{ color: palette.blue }}>Install</span>
              <span style={{ color: palette.cyan }}>{theme.installCmd}</span>
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="term-history">
          {history.map((line) => (
            <div
              key={line.id}
              className="term-line"
              style={{
                color:
                  line.kind === "error"
                    ? palette.red
                    : line.kind === "accent"
                    ? palette.accent
                    : line.kind === "cmd"
                    ? palette.brightForeground
                    : palette.foreground,
              }}
            >
              {line.kind === "cmd" && (
                <span style={{ color: palette.green, marginRight: 8 }}>❯</span>
              )}
              {line.text}
            </div>
          ))}
        </div>
      )}

      <form className="term-prompt-row" onSubmit={handleSubmit}>
        <span style={{ color: palette.blue }}>~/themes/{theme.slug}</span>
        <span style={{ color: palette.green }}>❯</span>
        <input
          ref={inputRef}
          type="text"
          className="term-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="type 'help', 'theme nord', or 'bg'..."
          style={{
            color: palette.brightForeground,
            caretColor: palette.accent,
          }}
          spellCheck={false}
          autoComplete="off"
        />
      </form>
    </div>
  );
};
