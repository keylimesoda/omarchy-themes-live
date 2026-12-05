# Design System — Omarchy Theme Playground

## Surface Mode & Visual Authority
- **Mode:** `Experience` (full-viewport simulated desktop; the active theme and wallpaper lead from pixel one while catalog chrome recedes until summoned).
- **World:** Faithful web counterpart of **Omarchy 4 Quattro** — sharp `0px` architectural corners by default (overridden when a theme's `hyprland.lua` sets `rounding`), `2px` active/inactive window borders (including gradient borders and optional glow shadows), `26px` Quattro top bar, and zero decorative chrome outside the OS grammar.

## Dynamic Token Pipeline (Rust → WebAssembly)
Every visible color, surface alpha, border, shadow, and contrast metric is compiled at runtime by `wasm/omarchy-theme-engine` (`public/omarchy_theme_engine.wasm`) directly from the active theme's real files:
1. **`colors.toml`** (or legacy `alacritty.toml` fallback): foundational `background`, `foreground`, `accent`, `selection`, `muted`, ANSI `color0..color15`, `active_border_color`, `active_tab_background`.
2. **`shell.toml`**: exact Quattro `Color.qml` section walker (`[bar]`, `[popups]`, `[menu]`, `[notifications]`, `[lock]`, `[hyprland]`).
3. **`hyprland.lua`**: `active_border`, `inactive_border` (solid or multi-stop gradient), `shadow` (`enabled`, `range`, `color`), `rounding`, `border_size`, `gaps_in`, `gaps_out`.
4. **`btop.theme` & `chromium.theme`**: exact activity monitor gradient ramps and browser tint.

## Typography
- **Desktop Shell, Bar, Terminal, Neovim, btop, Modals:** `"JetBrainsMono Nerd Font", "JetBrains Mono", "Cascadia Code NF", "Berkeley Mono", ui-monospace, monospace` (`12px` base, `tabular-nums` for clocks, contrast ratios, and telemetry).
- **Faux Browser Document Content:** `"Inter", "Segoe UI", system-ui, sans-serif` (`14px` body, max-width `620px`).

## Motion Grammar
- **Built-in Video Intro Reveal** (`BackgroundStage.tsx`): mirrors `BackgroundIntro.qml` — holds the outgoing wallpaper/video frame as a cover, starts `backgrounds/intros/<stem>.mp4`, waits two frames after `playing`, fades cover over **420ms `cubic-bezier(0.215, 0.61, 0.355, 1)`** (`OutCubic`), then hands off seamlessly to `backgrounds/loops/<stem>.mp4` or the crisp still image.
- **Slanted Center-Cut Reveal** (`BackgroundStage.tsx`): mirrors `Background.qml` — `840ms OutCubic` diagonal parallelogram `clip-path` (`slant = -0.18`) expanding outward from screen center.
- **Window & Popover Transitions:** `130ms–160ms` exponential ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`), subtle `0.94` frosted window translucency (`backdrop-filter: blur(12px)`) so animated backgrounds visibly breathe behind tiled panes while keeping text contrast sharp.

## Browser Surfaces
Root CSS custom properties (`--root-bg`, `--root-fg`, `--root-accent`, `--root-selection`, `--root-muted`, and `color-scheme`) update live on every theme switch to theme text selection, carets, custom scrollbars, and keyboard focus outlines.
