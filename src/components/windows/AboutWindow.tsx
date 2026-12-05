import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Cpu,
  HardDrive,
  Laptop,
  LayoutGrid,
  MemoryStick,
  Monitor,
  Package,
  Palette,
  Radio,
  RefreshCw,
  Server,
  Settings,
  Type,
} from "lucide-react";
import type { CompiledTheme, ThemeRecord } from "../../types";
import { OmarchyMark } from "../OmarchyLogo";

interface AboutWindowProps {
  theme: ThemeRecord;
  compiled: CompiledTheme;
}

// Verbatim /usr/share/omarchy/icon.txt (26 rows x 54 columns)
const OMARCHY_ICON_LINES = [
  "██████████████████████████████████████████████████████",
  "██████████████████████████████████████████████████████",
  "████                     ████                     ████",
  "████                     ████                     ████",
  "████    █████████████████████         ████████    ████",
  "████    █████████████████████         ████████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████████████                              ████    ████",
  "████████████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ████                              ████    ████",
  "████    ██████████████████████████████████████    ████",
  "████    ██████████████████████████████████████    ████",
  "████                     ████                     ████",
  "████                     ████                     ████",
  "█████████████████████████████     ████████████████████",
  "█████████████████████████████     ████████████████████",
];

// Exact physics from /usr/share/omarchy/bin/omarchy-branding-about-animation:
// SHEEN_SLANT=2, SHEEN_HALF=2, SHEEN_FRAME_SECONDS=0.025 (25ms), rest 8 * 0.5s = 4s
const SHEEN_SLANT = 2;
const SHEEN_HALF = 2;
const LOGO_WIDTH = 54;
const LOGO_ROWS = OMARCHY_ICON_LINES.length;
const SHEEN_LAST = LOGO_WIDTH + LOGO_ROWS * SHEEN_SLANT + SHEEN_HALF;
const SHEEN_START = -SHEEN_HALF;

function boxHeading(title: string): string {
  const totalInner = 52;
  const left = Math.max(1, Math.floor((totalInner - title.length + 1) / 2));
  const right = Math.max(1, totalInner - title.length - left);
  return `┌${"─".repeat(left)}${title}${"─".repeat(right)}┐`;
}

const BOX_BOTTOM = `└${"─".repeat(52)}┘`;

export const AboutWindow: React.FC<AboutWindowProps> = ({ theme, compiled }) => {
  const { palette } = compiled;
  const [sheenCentre, setSheenCentre] = useState<number>(SHEEN_START);

  // Exact diagonal sheen sweep + 4s rest cadence from omarchy-branding-about-animation
  useEffect(() => {
    let centre = SHEEN_START;
    let resting = false;
    let timerId = 0;

    const tick = () => {
      if (resting) {
        resting = false;
        centre = SHEEN_START;
        setSheenCentre(centre);
        timerId = window.setTimeout(tick, 25);
        return;
      }

      centre += 1;
      if (centre > SHEEN_LAST) {
        resting = true;
        setSheenCentre(-999);
        timerId = window.setTimeout(tick, 4000);
      } else {
        setSheenCentre(centre);
        timerId = window.setTimeout(tick, 25);
      }
    };

    timerId = window.setTimeout(tick, 350);
    return () => window.clearTimeout(timerId);
  }, []);

  const sheenRows = useMemo(() => {
    return OMARCHY_ICON_LINES.map((line, row) => {
      if (sheenCentre < -100) {
        return { pre: line, hi: "", post: "" };
      }
      const at = sheenCentre - row * SHEEN_SLANT;
      const from = Math.max(0, Math.min(line.length, at - SHEEN_HALF));
      const to = Math.max(from, Math.min(line.length, at + SHEEN_HALF + 1));
      return {
        pre: line.slice(0, from),
        hi: line.slice(from, to),
        post: line.slice(to),
      };
    });
  }, [sheenCentre]);

  // Exact fastfetch theme dots: \e[38m●\e[37m●\e[36m●\e[35m●\e[34m●\e[33m●\e[32m●\e[31m●
  const dotColors = [
    palette.foreground,
    palette.lightForeground,
    palette.cyan,
    palette.magenta,
    palette.blue,
    palette.yellow,
    palette.green,
    palette.red,
  ];

  const boxColor = palette.muted;
  const hwColor = palette.green;
  const swColor = palette.blue;
  const ageColor = palette.magenta;
  const glintColor = "#ffffff";

  return (
    <div
      className="about-tui"
      style={{
        backgroundColor: palette.background,
        color: palette.foreground,
      }}
    >
      <div className="about-tui-grid">
        {/* Left: Exact 26x54 Omarchy ASCII block logo in green with 45-degree bright glint */}
        <pre
          className="about-tui-logo"
          style={{ color: hwColor }}
          aria-label="Omarchy logo"
        >
          {sheenRows.map((seg, idx) => (
            <div key={idx} className="about-tui-logo-row">
              <span>{seg.pre}</span>
              {seg.hi && (
                <span style={{ color: glintColor, fontWeight: 700 }}>{seg.hi}</span>
              )}
              <span>{seg.post}</span>
            </div>
          ))}
        </pre>

        {/* Right: Exact 3 fastfetch box sections from /etc/fastfetch/config.jsonc */}
        <div className="about-tui-modules">
          {/* Section 1: Hardware */}
          <div className="about-tui-section">
            <div className="about-tui-border" style={{ color: boxColor }}>
              {boxHeading("Hardware")}
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <Laptop size={11} className="about-tui-icon" />
                <span>PC:</span>
              </span>
              <span>Omarchy Workstation</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <span>│ ├</span>
                <Cpu size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>AMD Ryzen 9 9950X (32) @ 5.76 GHz</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <span>│ ├</span>
                <Monitor size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>GeForce RTX 4090</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <span>│ ├</span>
                <Monitor size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>3840x2160 in 32&quot;, 120 Hz [External, HDR]</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <span>│ ├</span>
                <HardDrive size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>242.86 GiB / 463.75 GiB (52%) - btrfs</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: hwColor }}>
                <span>└ └</span>
                <MemoryStick size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>24.60 GiB / 64.00 GiB (38%)</span>
            </div>

            <div className="about-tui-border" style={{ color: boxColor }}>
              {BOX_BOTTOM}
            </div>
          </div>

          {/* Section 2: Software */}
          <div className="about-tui-section">
            <div className="about-tui-border" style={{ color: boxColor }}>
              {boxHeading("Software")}
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <OmarchyMark size={10} color={swColor} />
                <span>OS:</span>
              </span>
              <span>Omarchy 4.6.0-1</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <Radio size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>stable</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <Server size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>omarchy-live</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <Settings size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>Linux 7.3.6-11-omarchy</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <LayoutGrid size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>Hyprland 0.57.2 (Wayland)</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <Package size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>1 (flatpak-user), 1245 (pacman)</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>│ ├</span>
                <Palette size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span className="about-tui-theme-val">
                <span>{theme.name}</span>
                <span className="about-tui-dots" aria-label="Theme color dots">
                  {dotColors.map((c, i) => (
                    <span key={i} style={{ color: c }}>
                      ●
                    </span>
                  ))}
                </span>
              </span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: swColor }}>
                <span>└ └</span>
                <Type size={11} className="about-tui-icon" />
                <span>:</span>
              </span>
              <span>JetBrainsMono Nerd Font (12pt)</span>
            </div>

            <div className="about-tui-border" style={{ color: boxColor }}>
              {BOX_BOTTOM}
            </div>
          </div>

          {/* Section 3: Age / Uptime / Update */}
          <div className="about-tui-section">
            <div className="about-tui-border" style={{ color: boxColor }}>
              {boxHeading("Age / Uptime / Update")}
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: ageColor }}>
                <Calendar size={11} className="about-tui-icon" />
                <span>OS Age:</span>
              </span>
              <span>62 days</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: ageColor }}>
                <Clock size={11} className="about-tui-icon" />
                <span>Uptime:</span>
              </span>
              <span>11h 15m</span>
            </div>

            <div className="about-tui-row">
              <span className="about-tui-key" style={{ color: ageColor }}>
                <RefreshCw size={11} className="about-tui-icon" />
                <span>Update:</span>
              </span>
              <span>Saturday 05 December 2026 at 00:47</span>
            </div>

            <div className="about-tui-border" style={{ color: boxColor }}>
              {BOX_BOTTOM}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
