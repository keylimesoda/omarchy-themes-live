# Omarchy Theme Playground

[![Live Playground](https://img.shields.io/badge/Live%20Playground-Launch%20Now-8bc9eb?style=for-the-badge)](https://keylimesoda.github.io/omarchy-themes-live/)
[![Compare Demo](https://img.shields.io/badge/Side--by--Side-Latte%20vs%20Dark-6fb8e3?style=for-the-badge)](https://keylimesoda.github.io/omarchy-themes-live/#catppuccin-latte-vs-catppuccin)
[![Rust WASM](https://img.shields.io/badge/Engine-Rust%20%2F%20WASM-dea584?style=for-the-badge)](wasm/omarchy-theme-engine/src/lib.rs)
[![License: MIT](https://img.shields.io/badge/License-MIT-9ece6a?style=for-the-badge)](LICENSE)

**A live Omarchy 4 Quattro desktop renderer running entirely in your browser, powered by Rust/WebAssembly.**

Instead of browsing static screenshots, test-drive your next Omarchy desktop directly from real theme files (`colors.toml`, `shell.toml`, `hyprland.lua`, `btop.theme`, `chromium.theme`)—complete with built-in `.mp4` animated wallpapers, Omarchy's slanted `-0.18` background reveal, authentic Omarchy About & GTK Chromium windows, 1-click install commands, and interactive side-by-side comparison. No installation required.

[![Omarchy Theme Playground — Interactive Side-by-Side Comparison](public/og-preview.png)](https://keylimesoda.github.io/omarchy-themes-live/)

**[Launch Live Playground →](https://keylimesoda.github.io/omarchy-themes-live/)** · **[Try Interactive Comparison Slider →](https://keylimesoda.github.io/omarchy-themes-live/#catppuccin-latte-vs-catppuccin)** · **[Watch 1080p Sizzle Video (`docs/sizzle.mp4`) →](docs/sizzle.mp4)**

---

## Highlights

- **445 Pre-Indexed Themes (Instant Switching, Zero API Rate Limits)**
  - **24 Built-in Omarchy themes** (all 24 with built-in H.264 `.mp4` intro videos, 12 with ambient `.mp4` loops)
  - **421 Official community themes** pre-indexed from [`omacom/omarchy-theme-registry`](https://github.com/omacom/omarchy-theme-registry) (including 10 curated Featured picks, 23 community themes with video intros, 17 with video loops, GitHub star counts, tags, and daily automatic Pages refresh)
  - **Bring your own theme:** paste any public GitHub repo (`owner/omarchy-my-theme`) or **drag-and-drop a local theme folder** directly onto the desktop to render it live in Rust/WASM
- **Renders Directly From Real Theme Files (Rust/WASM)**
  - [`wasm/omarchy-theme-engine`](wasm/omarchy-theme-engine/src/lib.rs) compiles to a tiny 121 KB `.wasm` module with zero external crates.
  - Parses `colors.toml` (plus legacy `alacritty.toml` fallback), `shell.toml` (mirroring Quattro's `Color.qml` section walker), `hyprland.lua` (solid & multi-stop gradient borders, glow shadows, rounding, gaps), `btop.theme`, and `chromium.theme` into normalized surface tokens and WCAG contrast diagnostics.
- **Authentic Omarchy Wallpaper & Intro Choreography**
  - Mirrors `BackgroundIntro.qml` (outgoing cover snapshot + `420ms OutCubic` cover fade on first video frame → `.mp4` intro → `.mp4` ambient loop / still) and `Background.qml` (`840ms OutCubic` slanted `-0.18` center-cut reveal).
  - Compact horizontal wallpaper filmstrip tray docked above the bottom bar so you can watch transitions play live without obscuring the desktop.
- **Faithful Quattro Desktop & Simulated Apps**
  - Borderless 3-tile Hyprland dwindle workspace (`Neovim`, `btop`, `ghostty` Terminal with fastfetch & faux prompt) + workspaces `1–5` + floating draggable windows
  - **Exact Omarchy About screen** (`Alt+Shift+F`): verbatim 26×54 block logo with the 45° diagonal bright sheen sweep (`omarchy-branding-about-animation`) and the three 52-column `Hardware` / `Software` / `Age` boxes
  - **Authentic GTK3/GTK4 + Material-You Chromium** (`Alt+Shift+B`): applies `chromium.theme` to Chromium's tonal frame while web pages follow standard `Adwaita` / `Adwaita-dark` rendering
  - Clickable non-active Quattro bar widgets (Calendar, Weather, Keyboard, Agents, Bluetooth, Audio, Network, Display, Power), Omarchy Menu, and Lock Screen preview
- **Interactive Side-by-Side Comparison (`C` or `Alt+C`)**
  - **Comparison Slider:** drag a precision divider across the live desktop to wipe between Light and Dark themes pixel-for-pixel across the bar, borders, windows, and animated wallpapers.
  - **Dual 50/50 Desktops:** two synchronized desktops side-by-side, with **Swap A↔B**, **Random Matchup**, and **Keep** (which jumps straight into 1-click install for your winner).
- **1-Click Install (`I` or `Install` button)**
  - Immediately copies the exact working command (`omarchy theme install https://github.com/<owner>/<repo>` for community themes, or `omarchy theme set "<Name>"` for built-ins) to your clipboard and opens a compact paste-ready tray.

---

## Shareable Deep Links

Every state has a clean shareable URL (also handy for theme authors who want a **"Try Live in Browser"** badge in their README):

- **Single theme:** `https://keylimesoda.github.io/omarchy-themes-live/#retro-82`
- **Side-by-side comparison:** `https://keylimesoda.github.io/omarchy-themes-live/#catppuccin-latte-vs-catppuccin`
- **Any public GitHub theme repo:** `https://keylimesoda.github.io/omarchy-themes-live/#gh/<owner>/<repo>`

---

## Keybindings

Browser-safe `Alt` chords mirror native Hyprland `SUPER` bindings so your host desktop stays untouched:

| Shortcut | Native Omarchy | Action |
|---|---|---|
| `[` / `]` or `←` / `→` | Quick Browse | Previous / Next Theme |
| `T` or `Alt+Ctrl+T` | `SUPER+CTRL+T` | Open 445-Theme Playground Picker |
| `I` | Install Theme | Copy Install Command & Open Install Tray |
| `B` or `Alt+Ctrl+Space` | `SUPER+CTRL+SPACE` | Toggle Horizontal Wallpaper Filmstrip |
| `W` | `omarchy-theme-bg-next` | Cycle Next Wallpaper |
| `R` | Replay Intro | Replay Built-in MP4 Intro |
| `C` or `Alt+C` | Compare | Toggle Interactive Side-by-Side Comparison |
| `Alt+Enter` | `SUPER+RETURN` | Launch Terminal (`ghostty`) |
| `Alt+Shift+B` | `SUPER+SHIFT+B` | Launch Faux GTK Chromium Browser |
| `Alt+Shift+T` | `SUPER+SHIFT+T` | Launch Activity Monitor (`btop`) |
| `Alt+Shift+N` | `SUPER+SHIFT+N` | Launch Neovim Theme Inspector |
| `Alt+Shift+F` | `SUPER+SHIFT+F` | Launch Omarchy About Screen |
| `Alt+Space` | `SUPER+SPACE` | Toggle Omarchy Menu |
| `Alt+W` / `Alt+Q` | `SUPER+W` / `Q` | Close Active Window |
| `Alt+1`..`5` | `SUPER+1`..`5` | Switch Workspaces 1–5 |
| `Alt+J` / `Alt+T` / `Alt+F` | `SUPER+J/T/F` | Toggle Split / Float / Fullscreen |
| `Alt+Shift+Space` | `SUPER+SHIFT+SPACE` | Toggle Top Bar |
| `Alt+Shift+Backspace` | `SUPER+SHIFT+BS` | Toggle Window Gaps |
| `Alt+Backspace` | `SUPER+BACKSPACE` | Toggle Window Transparency |
| `Alt+Ctrl+L` | `SUPER+CTRL+L` | Preview Omarchy Lock Screen |
| `Alt+K` or `?` | `SUPER+K` | Show Keybindings Sheet |

---

## Local Development

```bash
pnpm install
pnpm dev
```

Open `http://127.0.0.1:4173`.

### Scripts

- `pnpm dev` — start Vite dev server
- `pnpm build:wasm` — rebuild `wasm/omarchy-theme-engine` → `public/omarchy_theme_engine.wasm`
- `pnpm build:media` — export web-optimized built-in wallpapers & 720p H.264 MP4 intros/loops into `public/media/builtin/`
- `pnpm hydrate:registry` — sync and pre-index all 420+ themes from `omacom/omarchy-theme-registry` into `public/data/registry-index.json` via GitHub GraphQL
- `pnpm build:public` — full standalone static build (WASM + media + catalog + TypeScript + Vite)
- `node scripts/record-sizzle.mjs` — record the 1080p 30fps choreographed demo video (`sizzle.mp4`)

---

## Theme Authors & Attribution

Community themes are indexed exclusively from public repositories listed in the official [`omacom/omarchy-theme-registry`](https://github.com/omacom/omarchy-theme-registry). Every theme credits its author, links directly to their GitHub repository, streams community wallpapers directly from their repository, and provides their exact `omarchy theme install` command. If you are a theme author and would like your theme updated or removed, please open an issue.
