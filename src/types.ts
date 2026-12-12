export type ThemeSource = "builtin" | "local" | "registry" | "custom";

export interface ThemeBackground {
  id: string;
  label: string;
  stillUrl: string;
  introUrl: string | null;
  loopUrl: string | null;
}

export interface ThemeFiles {
  colorsToml: string;
  alacrittyToml: string;
  shellToml: string;
  hyprlandLua: string;
  btopTheme: string;
  chromiumTheme: string;
}

export interface ThemeRecord {
  id: string;
  slug: string;
  name: string;
  source: ThemeSource;
  author: string;
  installCmd: string;
  repoUrl: string | null;
  repoOwner?: string;
  repoName?: string;
  addedAt?: string | null;
  stars?: number;
  featured?: boolean;
  description?: string;
  tags?: string[];
  previewUrl: string | null;
  modeHint: "dark" | "light" | null;
  swatches: string[];
  hasIntro: boolean;
  hasLoop: boolean;
  backgrounds: ThemeBackground[];
  files: ThemeFiles | null;
  loaded: boolean;
}

export interface CompiledPalette {
  background: string;
  darkBackground: string;
  darkerBackground: string;
  lighterBackground: string;
  foreground: string;
  darkForeground: string;
  lightForeground: string;
  brightForeground: string;
  accent: string;
  selection: string;
  muted: string;
  red: string;
  yellow: string;
  orange: string;
  green: string;
  cyan: string;
  blue: string;
  magenta: string;
  brown: string;
  brightRed: string;
  brightYellow: string;
  brightGreen: string;
  brightCyan: string;
  brightBlue: string;
  brightMagenta: string;
  activeTabBackground: string;
  chromiumTheme: string;
  ansi: string[];
}

export interface CompiledShell {
  barBg: string;
  barBgSolid: string;
  barText: string;
  barActive: string;
  barHeight: number;
  popupBg: string;
  popupText: string;
  popupBorder: string;
  menuBg: string;
  menuText: string;
  menuBorder: string;
  menuSelectedText: string;
  notifBg: string;
  notifText: string;
  notifBorder: string;
  lockBg: string;
  lockText: string;
  lockBorder: string;
}

export interface CompiledHyprland {
  activeBorder: string;
  inactiveBorder: string;
  shadowEnabled: boolean;
  shadowRange: number;
  shadowColor: string;
  rounding: number;
  borderSize: number;
  gapsIn: number;
  gapsOut: number;
}

export interface CompiledBtop {
  mainBg: string;
  mainFg: string;
  title: string;
  hiFg: string;
  selectedBg: string;
  selectedFg: string;
  inactiveFg: string;
  cpuBox: string;
  memBox: string;
  netBox: string;
  procBox: string;
  divLine: string;
  cpuStart: string;
  cpuMid: string;
  cpuEnd: string;
  usedStart: string;
  usedMid: string;
  usedEnd: string;
  tempStart: string;
  tempMid: string;
  tempEnd: string;
}

export interface CompiledTheme {
  engine: "rust-wasm" | "ts-fallback";
  mode: "dark" | "light";
  backgroundLuminance: number;
  contrastFgBg: number;
  contrastAccentBg: number;
  contrastBar: number;
  palette: CompiledPalette;
  shell: CompiledShell;
  hyprland: CompiledHyprland;
  btop: CompiledBtop;
}

export type WindowKind = "terminal" | "browser" | "btop" | "neovim" | "about";

export interface DesktopWindow {
  id: string;
  kind: WindowKind;
  title: string;
  workspace: number;
  floating: boolean;
  floatX?: number;
  floatY?: number;
  floatW?: number;
  floatH?: number;
  transparent?: boolean;
}

export type BarPopoverId =
  | "menu"
  | "clock"
  | "weather"
  | "keyboard"
  | "agents"
  | "bluetooth"
  | "audio"
  | "network"
  | "monitor"
  | "power"
  | null;

export type OverlayModalId =
  | "themes"
  | "backgrounds"
  | "install"
  | "keybindings"
  | "lock"
  | null;

export type H2HLayout = "curtain" | "dual";
