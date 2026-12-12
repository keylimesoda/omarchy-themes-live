# Omarchy Theme Playground — Product Context

## What this is
An interactive, live in-browser **Omarchy 4 Quattro** desktop & theme catalog. Instead of static PNG galleries, visitors step directly into a faithful simulated Omarchy desktop powered by a Rust-compiled WebAssembly theme engine, experiencing real `colors.toml` + `shell.toml` + `hyprland.lua` palettes, built-in `.mp4` intro & loop wallpapers, Omarchy's slanted `-0.18` background reveal, authentic tiling hotkeys, dummy Quattro bar widgets, and optional side-by-side Head-to-Head (H2H) theme comparison.

## Audience & Scene
Omarchy users, Linux ricers, and theme authors evaluating themes before running `omarchy theme install <slug>`, or testing their own GitHub repository / local theme folder live in the browser without modifying their host desktop.

## Core Capabilities
1. **Instant Live Rendering (Rust → WASM)**: Compiles real `colors.toml` (and legacy `alacritty.toml`), `shell.toml`, `hyprland.lua`, `btop.theme`, and `chromium.theme` files client-side into exact Omarchy Quattro surface tokens.
2. **Authentic Omarchy Backgrounds & Animated Intros**: Plays built-in `backgrounds/intros/*.mp4` videos with the exact 420ms OutCubic outgoing cover fade, hands off cleanly to `backgrounds/loops/*.mp4` or crisp stills, and uses Omarchy's signature 840ms OutCubic slanted (`-0.18`) center-cut reveal when switching still wallpapers.
3. **Interactive Faux Desktop & Omarchy Hotkeys**: Tiled Hyprland-style windows (Terminal with fastfetch + faux prompt, Faux Chromium browser, `btop` activity monitor, Neovim code viewer, About Omarchy inspector), workspaces 1–5, clickable non-active Quattro bar widgets with styled popovers, Omarchy root menu, keybindings legend, and lockscreen preview.
4. **Blazing-Fast Theme Switching & Universal Sources**: Instant prev/next hotkeys, searchable/sortable catalog across all 24 built-in themes, locally installed `~/.config/omarchy/themes`, and the full 420+ `omacom/omarchy-theme-registry` community catalog (pre-indexed asynchronously into `public/data/registry-index.json` with Featured picks, star counts, and tags), plus paste-any-GitHub-URL and drag-and-drop local theme folder support.
5. **Opt-in Head-to-Head (H2H) Compare Mode**: Off by default; activates an interactive draggable Split-Curtain Wipe or Dual Desktops side-by-side view over synchronized windows to compare two themes pixel-for-pixel and crown a winner.

## Visual Authority
Brief-pinned to **Omarchy 4 Quattro** (`Experience` mode): the desktop wallpaper and active theme own 100% of the viewport; catalog controls recede cleanly until summoned. Sharp 0px geometry by default, authentic 26px Quattro bar, theme-driven active/inactive borders and shadows, zero decorative clutter.
