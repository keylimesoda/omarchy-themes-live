import React, { useState } from "react";
import { Check, Copy, ExternalLink, Link2, Terminal, X } from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../types";

interface InstallPopoverProps {
  open: boolean;
  theme: ThemeRecord;
  compiled: CompiledTheme;
  justCopied: boolean;
  onClose: () => void;
  onCopyText: (text: string, label: string) => void;
}

export const InstallPopover: React.FC<InstallPopoverProps> = ({
  open,
  theme,
  compiled,
  justCopied,
  onClose,
  onCopyText,
}) => {
  const [copiedWhich, setCopiedWhich] = useState<"cmd" | "url" | null>(null);

  if (!open) return null;

  const { palette, shell } = compiled;
  const isBuiltin = theme.source === "builtin";
  const isCmdCopied = copiedWhich === "cmd" || (justCopied && copiedWhich === null);

  const copyCommand = () => {
    onCopyText(theme.installCmd, "install command");
    setCopiedWhich("cmd");
    window.setTimeout(() => setCopiedWhich(null), 1800);
  };

  const copyRepoUrl = () => {
    if (!theme.repoUrl) return;
    onCopyText(theme.repoUrl, "repo URL");
    setCopiedWhich("url");
    window.setTimeout(() => setCopiedWhich(null), 1800);
  };

  return (
    <div
      className="install-tray"
      style={{
        backgroundColor: shell.popupBg,
        color: shell.popupText,
        borderColor: palette.accent,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="install-tray-head" style={{ borderColor: `${palette.muted}3a` }}>
        <div className="install-tray-title">
          <strong style={{ color: palette.brightForeground }}>
            {isBuiltin ? `Apply ${theme.name}` : `Install ${theme.name}`}
          </strong>
          {isCmdCopied ? (
            <span
              className="install-copied-pill"
              style={{
                backgroundColor: `${palette.green}22`,
                color: palette.green,
                borderColor: `${palette.green}55`,
              }}
            >
              <Check size={11} />
              Copied to clipboard
            </span>
          ) : (
            <span style={{ color: palette.lightForeground, opacity: 0.72 }}>
              {isBuiltin ? "Pre-installed in Omarchy" : `by ${theme.author}`}
            </span>
          )}
        </div>
        <button
          type="button"
          className="bg-tray-close"
          onClick={onClose}
          style={{ color: palette.lightForeground }}
          aria-label="Close install card"
        >
          <X size={14} />
        </button>
      </div>

      <div className="install-tray-body">
        <div
          className="install-cmd-box"
          style={{
            backgroundColor: palette.darkerBackground,
            borderColor: `${palette.accent}66`,
          }}
        >
          <Terminal size={13} style={{ color: palette.accent, flexShrink: 0 }} />
          <code style={{ color: palette.brightForeground }}>{theme.installCmd}</code>
          <button
            type="button"
            className="install-copy-btn"
            onClick={copyCommand}
            style={{
              backgroundColor: isCmdCopied ? palette.green : palette.accent,
              color: palette.background,
            }}
          >
            {isCmdCopied ? <Check size={12} /> : <Copy size={12} />}
            <span>{isCmdCopied ? "Copied" : "Copy"}</span>
          </button>
        </div>

        <div className="install-steps-row" style={{ color: palette.lightForeground }}>
          {isBuiltin ? (
            <span>
              Already ships with Omarchy — paste in terminal or press{" "}
              <kbd style={{ borderColor: `${palette.muted}66`, backgroundColor: palette.darkerBackground }}>
                Super+Ctrl+T
              </kbd>{" "}
              on your desktop.
            </span>
          ) : (
            <span>
              Paste in your Omarchy terminal (
              <kbd style={{ borderColor: `${palette.muted}66`, backgroundColor: palette.darkerBackground }}>
                Super+Return
              </kbd>{" "}
              →{" "}
              <kbd style={{ borderColor: `${palette.muted}66`, backgroundColor: palette.darkerBackground }}>
                Ctrl+Shift+V
              </kbd>{" "}
              →{" "}
              <kbd style={{ borderColor: `${palette.muted}66`, backgroundColor: palette.darkerBackground }}>
                Enter
              </kbd>
              ).
            </span>
          )}
        </div>

        {!isBuiltin && theme.repoUrl && (
          <div className="install-alt-row" style={{ borderColor: `${palette.muted}2e` }}>
            <button
              type="button"
              className="install-alt-btn"
              onClick={copyRepoUrl}
              style={{
                borderColor: `${palette.muted}55`,
                color: copiedWhich === "url" ? palette.green : palette.foreground,
              }}
              title="Copy only the GitHub URL for Super+Space → Install → Style → Theme"
            >
              {copiedWhich === "url" ? <Check size={11} /> : <Link2 size={11} />}
              <span>{copiedWhich === "url" ? "URL Copied" : "Copy Repo URL (for GUI menu)"}</span>
            </button>
            <a
              href={theme.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="install-alt-btn"
              style={{
                borderColor: `${palette.muted}55`,
                color: palette.accent,
                textDecoration: "none",
              }}
            >
              <span>GitHub</span>
              <ExternalLink size={11} />
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
