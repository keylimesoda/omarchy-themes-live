# Omarchy Theme Playground

A **live Omarchy 4 Quattro desktop renderer** that runs entirely in your browser, powered by **Rust/WebAssembly**.

Instead of static screenshots, test-drive your next desktop directly from real theme files (`colors.toml`, `shell.toml`, `hyprland.lua`, `btop.theme`, `chromium.theme`)—complete with built-in `.mp4` animated wallpapers, Omarchy's slanted `-0.18` background reveal, authentic Omarchy About & GTK Chromium windows, and **interactive side-by-side comparison**. No installation required.

**Live Playground:** https://keylimesoda.github.io/omarchy-themes-live/

## Highlights

- **192 Pre-Indexed Themes (Instant Switching, Zero API Limits)**:
  - **24 Built-in Omarchy themes** (all 24 with built-in H.264 `.mp4` intro videos, 12 with ambient `.mp4` loops)
  - **168 Official community themes** pre-indexed from [`omacom/omarchy-theme-registry`](https://github.com/omacom/omarchy-theme-registry) (including 9 community themes with video intros)
  - **Paste any GitHub repo URL** (`owner/omarchy-my-theme`) or **drag-and-drop a local theme folder** directly onto the desktop
- **Renders Directly From Real Theme Files (Rust/WASM)** (`wasm/omarchy-theme-engine`):
  - Compiles `colors.toml` (plus legacy `alacritty.toml` fallback), `shell.toml`, `hyprland.lua` (solid & multi-stop gradient borders + shadows), `btop.theme`, and `chromium.theme` into normalized Quattro tokens and WCAG contrast diagnostics client-side.
- **Authentic Omarchy Background & Intro Engine**:
  - Reproduces `BackgroundIntro.qml` (outgoing cover snapshot + `420ms OutCubic` fade on first video frame → intro `.mp4` → loop `.mp4` / still) and `Background.qml` (`840ms OutCubic` slanted `-0.18` center-cut reveal).
- **Simulated Quattro Desktop & Dummy Windows**:
  - Tiled Hyprland dwindle layout + floating/draggable windows + workspaces `1–5`
  - **Terminal** (Ghostty + Omarchy fastfetch + interactive faux prompt: `help`, `theme <name>`, `bg`, `ls`, `clear`)
  - **Faux Chromium Browser** (themed tabs, omnibox, static Omarchy manual & token inspector)
  - **Activity (`btop`)** (themed CPU/RAM/Net/Process telemetry)
  - **Neovim** (syntax-highlighted live `colors.toml`, `hyprland.lua`, and `shell.toml` with inline hex swatches)
  - **About Omarchy** (install command copy, contrast metrics, clickable palette swatches, wallpaper strip)
  - **Dummy Quattro Bar Widgets** (non-active preview popovers for Calendar, Weather, Keyboard, Agents, Bluetooth, Audio, Network, Display, Power + Omarchy Menu + Lock Screen preview)
- **Interactive Side-by-Side Comparison (`C` or `Alt+C`)**:
  - **Comparison Slider**: drag a precision divider across the live desktop to wipe between Light and Dark themes pixel-for-pixel across the Quattro bar, borders, windows, and animated wallpapers.
  - **Dual 50/50 Desktops**: two synchronized desktops side-by-side, with **Swap A↔B**, **Random Matchup**, and **Keep Winner**.

## Quick Start

```bash
cd ~/Projects/omarchy-themes-live
pnpm dev
```

Open `http://127.0.0.1:4173` in your browser.

### Scripts

- `pnpm dev` — start Vite dev server (streams `/usr/share/omarchy/themes` and `~/.config/omarchy/themes` with HTTP `Range` support for instant MP4 intro/loop playback)
- `pnpm build:wasm` — rebuild `wasm/omarchy-theme-engine` to `public/omarchy_theme_engine.wasm`
- `pnpm build:media` — export web-optimized built-in wallpapers, previews, and 720p H.264 MP4 intros/loops (~29 MB total) into `public/media/builtin/`
- `pnpm build:catalog` — re-scan themes and refresh `src/data/local-themes.json`
- `pnpm build:public` — full self-contained public static build (WASM + web-optimized media + catalog + TypeScript + Vite)
- `pnpm preview` — serve the built production app locally
- `node scripts/record-sizzle.mjs` — record a 1080p 30fps choreographed demo video (`sizzle.mp4`)

## Shareable Deep Links & Deploying

- Single theme: `/#lumon`, `/#retro-82`, `/#catppuccin-latte`
- Instant Head-to-Head compare: `/#catppuccin-latte-vs-catppuccin`
- Any public GitHub theme repository: `/#gh/owner/omarchy-my-theme`
- Includes `.github/workflows/deploy.yml` for zero-config **GitHub Pages** deployment and `public/_headers` for **Cloudflare Pages**.

## Keybindings

Browser-safe `Alt` chords mirror native Hyprland `SUPER` bindings so your host OS stays untouched:

| Shortcut | Native Omarchy | Action |
|---|---|---|
| `[` / `]` or `←` / `→` | Quick Browse | Previous / Next Theme |
| `T` or `Alt+Ctrl+T` | `SUPER+CTRL+T` | Open Theme Catalog (210 themes) |
| `B` or `Alt+Ctrl+Space` | `SUPER+CTRL+SPACE` | Open Background Switcher |
| `W` | `omarchy-theme-bg-next` | Cycle Next Wallpaper |
| `R` | Replay Intro | Replay Built-in MP4 Intro |
| `C` or `Alt+C` | Compare H2H | Toggle Head-to-Head Compare Mode |
| `Alt+Enter` | `SUPER+RETURN` | Launch Terminal |
| `Alt+Shift+B` | `SUPER+SHIFT+B` | Launch Faux Browser |
| `Alt+Shift+T` | `SUPER+SHIFT+T` | Launch Activity (`btop`) |
| `Alt+Shift+N` | `SUPER+SHIFT+N` | Launch Neovim |
| `Alt+Shift+F` | `SUPER+SHIFT+F` | Launch About Omarchy |
| `Alt+Space` | `SUPER+SPACE` | Toggle Omarchy Menu |
| `Alt+W` / `Alt+Q` | `SUPER+W` / `Q` | Close Active Window |
| `Alt+1`..`5` | `SUPER+1`..`5` | Switch Workspaces 1–5 |
| `Alt+J` / `Alt+T` / `Alt+F` | `SUPER+J/T/F` | Toggle Split / Float / Fullscreen |
| `Alt+Shift+Space` | `SUPER+SHIFT+SPACE` | Toggle Top Bar |
| `Alt+Shift+Backspace` | `SUPER+SHIFT+BS` | Toggle Window Gaps |
| `Alt+Backspace` | `SUPER+BACKSPACE` | Toggle Window Transparency |
| `Alt+Ctrl+L` | `SUPER+CTRL+L` | Preview Lock Screen |
| `Alt+K` or `?` | `SUPER+K` | Show Keybindings |
