import type { CompiledTheme, ThemeFiles } from "../types";

interface WasmExports {
  memory: WebAssembly.Memory;
  alloc(len: number): number;
  dealloc(ptr: number, len: number): void;
  compile_theme(ptr: number, len: number): number;
  last_result_len(): number;
}

let wasmExports: WasmExports | null = null;
let wasmInitPromise: Promise<WasmExports | null> | null = null;
const compileCache = new Map<string, CompiledTheme>();

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function initThemeWasm(): Promise<boolean> {
  if (wasmExports) return true;
  if (!wasmInitPromise) {
    wasmInitPromise = (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}omarchy_theme_engine.wasm`);
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(buf, {});
        wasmExports = instance.exports as unknown as WasmExports;
        return wasmExports;
      } catch {
        return null;
      }
    })();
  }
  const exports = await wasmInitPromise;
  return exports !== null;
}

export function isWasmReady(): boolean {
  return wasmExports !== null;
}

function packBundle(files: ThemeFiles): string {
  const parts: string[] = [];
  if (files.colorsToml) parts.push(`\x1ecolors\n${files.colorsToml}`);
  if (files.alacrittyToml) parts.push(`\x1ealacritty\n${files.alacrittyToml}`);
  if (files.shellToml) parts.push(`\x1eshell\n${files.shellToml}`);
  if (files.hyprlandLua) parts.push(`\x1ehyprland\n${files.hyprlandLua}`);
  if (files.btopTheme) parts.push(`\x1ebtop\n${files.btopTheme}`);
  if (files.chromiumTheme) parts.push(`\x1echromium\n${files.chromiumTheme}`);
  return parts.join("");
}

export function compileThemeSync(cacheKey: string, files: ThemeFiles | null): CompiledTheme {
  const effectiveKey = `${wasmExports ? "wasm" : "ts"}:${cacheKey}`;
  const cached = compileCache.get(effectiveKey);
  if (cached) return cached;

  const safeFiles: ThemeFiles = files ?? {
    colorsToml: "",
    alacrittyToml: "",
    shellToml: "",
    hyprlandLua: "",
    btopTheme: "",
    chromiumTheme: "",
  };

  let compiled: CompiledTheme;
  if (wasmExports) {
    try {
      const payload = packBundle(safeFiles);
      const bytes = encoder.encode(payload);
      const inPtr = wasmExports.alloc(bytes.length || 1);
      new Uint8Array(wasmExports.memory.buffer, inPtr, bytes.length).set(bytes);
      const outPtr = wasmExports.compile_theme(inPtr, bytes.length);
      const outLen = wasmExports.last_result_len();
      const jsonStr = decoder.decode(new Uint8Array(wasmExports.memory.buffer, outPtr, outLen));
      wasmExports.dealloc(inPtr, bytes.length || 1);
      wasmExports.dealloc(outPtr, outLen);
      compiled = JSON.parse(jsonStr) as CompiledTheme;
    } catch {
      compiled = compileFallbackTS(safeFiles);
    }
  } else {
    compiled = compileFallbackTS(safeFiles);
  }

  compileCache.set(effectiveKey, compiled);
  return compiled;
}

/** Pure TypeScript fallback mirror (used only before WASM finishes instantiating). */
function compileFallbackTS(files: ThemeFiles): CompiledTheme {
  const map: Record<string, string> = {};
  for (const line of (files.colorsToml || "").split("\n")) {
    const m = line.match(/^\s*([A-Za-z0-9_-]+)\s*=\s*["']?([^"'\s#]+|#[0-9A-Fa-f]{6})["']?/);
    if (m) map[m[1]] = m[2];
  }
  const pick = (keys: string[], fb: string) => {
    for (const k of keys) {
      if (map[k] && /^#[0-9a-fA-F]{6}$/.test(map[k])) return map[k].toLowerCase();
    }
    return fb;
  };
  const bg = pick(["background", "color0"], "#101315");
  const fg = pick(["foreground", "color7"], "#cacccc");
  const accent = pick(["accent", "blue", "color4"], "#7aa2f7");
  const red = pick(["red", "color1"], "#f7768e");
  const green = pick(["green", "color2"], "#9ece6a");
  const yellow = pick(["yellow", "color3"], "#e0af68");
  const blue = pick(["blue", "color4"], accent);
  const magenta = pick(["magenta", "color5"], "#bb9af7");
  const cyan = pick(["cyan", "color6"], "#7dcfff");
  const orange = pick(["orange"], yellow);
  const brown = pick(["brown"], orange);
  const muted = pick(["muted", "color8"], "#6c7684");
  const selection = pick(["selection"], "#28344a");
  const mode = (map.mode?.toLowerCase() === "light" ? "light" : "dark") as "dark" | "light";
  const darkBg = pick(["dark_background"], bg);
  const darkerBg = pick(["darker_background"], bg);
  const lighterBg = pick(["lighter_background"], selection);
  const darkFg = pick(["dark_foreground"], muted);
  const lightFg = pick(["light_foreground"], fg);
  const brightFg = pick(["bright_foreground", "color15"], fg);
  const activeBorder = pick(["active_border_color", "hyprland_active_border"], accent);

  return {
    engine: "ts-fallback",
    mode,
    backgroundLuminance: mode === "light" ? 0.85 : 0.04,
    contrastFgBg: 10.5,
    contrastAccentBg: 6.2,
    contrastBar: 10.5,
    palette: {
      background: bg,
      darkBackground: darkBg,
      darkerBackground: darkerBg,
      lighterBackground: lighterBg,
      foreground: fg,
      darkForeground: darkFg,
      lightForeground: lightFg,
      brightForeground: brightFg,
      accent,
      selection,
      muted,
      red,
      yellow,
      orange,
      green,
      cyan,
      blue,
      magenta,
      brown,
      brightRed: pick(["bright_red", "color9"], red),
      brightYellow: pick(["bright_yellow", "color11"], yellow),
      brightGreen: pick(["bright_green", "color10"], green),
      brightCyan: pick(["bright_cyan", "color14"], cyan),
      brightBlue: pick(["bright_blue", "color12"], blue),
      brightMagenta: pick(["bright_magenta", "color13"], magenta),
      activeTabBackground: pick(["active_tab_background"], accent),
      chromiumTheme: accent,
      ansi: [
        darkBg,
        red,
        green,
        yellow,
        blue,
        magenta,
        cyan,
        fg,
        muted,
        pick(["bright_red", "color9"], red),
        pick(["bright_green", "color10"], green),
        pick(["bright_yellow", "color11"], yellow),
        pick(["bright_blue", "color12"], blue),
        pick(["bright_magenta", "color13"], magenta),
        pick(["bright_cyan", "color14"], cyan),
        brightFg,
      ],
    },
    shell: {
      barBg: bg,
      barBgSolid: bg,
      barText: fg,
      barActive: red,
      barHeight: 26,
      popupBg: bg,
      popupText: fg,
      popupBorder: accent,
      menuBg: bg,
      menuText: fg,
      menuBorder: fg,
      menuSelectedText: accent,
      notifBg: bg,
      notifText: fg,
      notifBorder: accent,
      lockBg: bg,
      lockText: fg,
      lockBorder: accent,
    },
    hyprland: {
      activeBorder,
      inactiveBorder: muted,
      shadowEnabled: false,
      shadowRange: 8,
      shadowColor: accent,
      rounding: 0,
      borderSize: 2,
      gapsIn: 5,
      gapsOut: 10,
    },
    btop: {
      mainBg: bg,
      mainFg: fg,
      title: fg,
      hiFg: accent,
      selectedBg: selection,
      selectedFg: accent,
      inactiveFg: muted,
      cpuBox: magenta,
      memBox: green,
      netBox: red,
      procBox: accent,
      divLine: muted,
      cpuStart: cyan,
      cpuMid: blue,
      cpuEnd: magenta,
      usedStart: green,
      usedMid: cyan,
      usedEnd: blue,
      tempStart: green,
      tempMid: yellow,
      tempEnd: red,
    },
  };
}
