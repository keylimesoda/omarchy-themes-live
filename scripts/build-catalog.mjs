import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";

const BUILTIN_DIR = "/usr/share/omarchy/themes";
const PUBLIC_BUILTIN_DIR = path.resolve(process.cwd(), "public/media/builtin");
const LOCAL_DIR = path.join(os.homedir(), ".config/omarchy/themes");
const OUT_DIR = path.resolve(process.cwd(), "src/data");
const IS_PUBLIC_BUILD =
  process.env.PUBLIC_EXPORT === "1" || process.argv.includes("--public") || fs.existsSync(PUBLIC_BUILTIN_DIR);
fs.mkdirSync(OUT_DIR, { recursive: true });

const IMAGE_EXTS = new Set([".webp", ".jpg", ".jpeg", ".png", ".gif"]);
const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov"]);

function readOptional(filePath) {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, "utf8");
    }
  } catch {
    // ignore
  }
  return "";
}

function titleCase(slug) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function scanThemeDir(dirPath, slug, source, urlPrefix, mediaOverrideDir = null) {
  const colorsToml = readOptional(path.join(dirPath, "colors.toml"));
  const alacrittyToml = readOptional(path.join(dirPath, "alacritty.toml"));
  if (!colorsToml && !alacrittyToml) return null;

  const shellToml = readOptional(path.join(dirPath, "shell.toml"));
  const hyprlandLua = readOptional(path.join(dirPath, "hyprland.lua"));
  const btopTheme = readOptional(path.join(dirPath, "btop.theme"));
  const chromiumTheme = readOptional(path.join(dirPath, "chromium.theme"));

  const mediaRoot = mediaOverrideDir && fs.existsSync(mediaOverrideDir) ? mediaOverrideDir : dirPath;
  const bgDir = path.join(mediaRoot, "backgrounds");
  const introsDir = path.join(bgDir, "intros");
  const loopsDir = path.join(bgDir, "loops");

  const introByStem = new Map();
  if (fs.existsSync(introsDir)) {
    for (const f of fs.readdirSync(introsDir).sort()) {
      const ext = path.extname(f).toLowerCase();
      if (!VIDEO_EXTS.has(ext)) continue;
      const stem = path.basename(f, ext);
      introByStem.set(stem, `${urlPrefix}/${encodeURIComponent(slug)}/backgrounds/intros/${encodeURIComponent(f)}`);
    }
  }

  const loopByStem = new Map();
  if (fs.existsSync(loopsDir)) {
    for (const f of fs.readdirSync(loopsDir).sort()) {
      const ext = path.extname(f).toLowerCase();
      if (!VIDEO_EXTS.has(ext)) continue;
      const stem = path.basename(f, ext);
      loopByStem.set(stem, `${urlPrefix}/${encodeURIComponent(slug)}/backgrounds/loops/${encodeURIComponent(f)}`);
    }
  }

  const backgrounds = [];
  if (fs.existsSync(bgDir)) {
    for (const f of fs.readdirSync(bgDir).sort()) {
      const full = path.join(bgDir, f);
      if (!fs.statSync(full).isFile()) continue;
      const ext = path.extname(f).toLowerCase();
      if (!IMAGE_EXTS.has(ext) && !VIDEO_EXTS.has(ext)) continue;
      const stem = path.basename(f, ext);
      const isVideo = VIDEO_EXTS.has(ext);
      backgrounds.push({
        id: f,
        label: titleCase(stem.replace(/^\d+[-_]?/, "") || stem),
        stillUrl: isVideo ? "" : `${urlPrefix}/${encodeURIComponent(slug)}/backgrounds/${encodeURIComponent(f)}`,
        introUrl: introByStem.get(stem) || null,
        loopUrl: loopByStem.get(stem) || (isVideo ? `${urlPrefix}/${encodeURIComponent(slug)}/backgrounds/${encodeURIComponent(f)}` : null),
      });
    }
  }

  const previewFile = ["preview.webp", "preview.png", "preview.jpg"].find((f) =>
    fs.existsSync(path.join(mediaRoot, f))
  );
  const previewUrl = previewFile
    ? `${urlPrefix}/${encodeURIComponent(slug)}/${encodeURIComponent(previewFile)}`
    : backgrounds[0]?.stillUrl || null;

  // Quick color preview extraction for instant swatch rendering before WASM compiles
  const extractHex = (key) => {
    const m = colorsToml.match(new RegExp(`^\\s*${key}\\s*=\\s*["']?(#[0-9A-Fa-f]{6})["']?`, "m"));
    return m ? m[1].toLowerCase() : null;
  };
  const modeMatch = colorsToml.match(/^\s*mode\s*=\s*["']?(light|dark)["']?/im);

  return {
    id: `${source}:${slug}`,
    slug,
    name: titleCase(slug),
    source,
    author: source === "builtin" ? "Omarchy" : "Local",
    installCmd: source === "builtin" ? `omarchy theme set "${titleCase(slug)}"` : `omarchy theme set "${slug}"`,
    repoUrl: source === "builtin" ? `https://github.com/basecamp/omarchy/tree/master/themes/${slug}` : null,
    previewUrl,
    modeHint: modeMatch ? modeMatch[1].toLowerCase() : null,
    swatches: [
      extractHex("background") || extractHex("color0"),
      extractHex("foreground") || extractHex("color7"),
      extractHex("accent") || extractHex("blue") || extractHex("color4"),
      extractHex("red") || extractHex("color1"),
      extractHex("green") || extractHex("color2"),
      extractHex("yellow") || extractHex("color3"),
    ].filter(Boolean),
    hasIntro: backgrounds.some((b) => Boolean(b.introUrl)),
    hasLoop: backgrounds.some((b) => Boolean(b.loopUrl)),
    backgrounds,
    files: {
      colorsToml,
      alacrittyToml,
      shellToml,
      hyprlandLua,
      btopTheme,
      chromiumTheme,
    },
  };
}

const builtins = [];
if (fs.existsSync(BUILTIN_DIR)) {
  for (const entry of fs.readdirSync(BUILTIN_DIR).sort()) {
    const full = path.join(BUILTIN_DIR, entry);
    if (!fs.statSync(full).isDirectory()) continue;
    const publicMedia = IS_PUBLIC_BUILD ? path.join(PUBLIC_BUILTIN_DIR, entry) : null;
    const urlPrefix = IS_PUBLIC_BUILD ? "./media/builtin" : "/media/builtin";
    const item = scanThemeDir(full, entry, "builtin", urlPrefix, publicMedia);
    if (item) builtins.push(item);
  }
}

const builtinSlugs = new Set(builtins.map((t) => t.slug));
const locals = [];
if (!process.argv.includes("--public") && process.env.PUBLIC_EXPORT !== "1" && fs.existsSync(LOCAL_DIR)) {
  for (const entry of fs.readdirSync(LOCAL_DIR).sort()) {
    if (entry.includes("backup") || entry.startsWith(".")) continue;
    const full = path.join(LOCAL_DIR, entry);
    if (!fs.statSync(full).isDirectory()) continue;
    // Skip duplicates of built-in themes unless user has unique custom files (like shell.toml)
    if (builtinSlugs.has(entry) && !fs.existsSync(path.join(full, "shell.toml"))) continue;
    const item = scanThemeDir(full, entry, "local", "/media/local");
    if (item) locals.push(item);
  }
}

// Fetch omacom/omarchy-theme-registry index (lightweight metadata) if not cached or refreshing
const registryOutPath = path.join(OUT_DIR, "registry-index.json");
let registry = [];
if (fs.existsSync(registryOutPath)) {
  try {
    registry = JSON.parse(fs.readFileSync(registryOutPath, "utf8"));
  } catch {
    registry = [];
  }
}

if (registry.length === 0) {
  try {
    console.log("Fetching omacom/omarchy-theme-registry tree via GitHub API...");
    // Fetch the tarball or tree in a single fast call!
    const treeJson = execSync(
      'gh api repos/omacom/omarchy-theme-registry/git/trees/HEAD?recursive=1 --jq "[.tree[] | select(.path | startswith(\\"themes/\\") and endswith(\\".json\\")) | .path]"',
      { encoding: "utf8", timeout: 15000 }
    );
    const paths = JSON.parse(treeJson);
    // Download the repo archive once in /tmp to parse all 168 JSON files instantaneously without 168 API calls!
    const tmpTar = path.join(os.tmpdir(), "omarchy-theme-registry.tar.gz");
    execSync(
      `gh api repos/omacom/omarchy-theme-registry/tarball > "${tmpTar}"`,
      { timeout: 25000 }
    );
    const tmpExtract = path.join(os.tmpdir(), "omarchy-theme-registry-extract");
    fs.rmSync(tmpExtract, { recursive: true, force: true });
    fs.mkdirSync(tmpExtract, { recursive: true });
    execSync(`tar -xzf "${tmpTar}" -C "${tmpExtract}"`, { timeout: 15000 });
    const rootFolder = fs.readdirSync(tmpExtract)[0];
    const themesFolder = path.join(tmpExtract, rootFolder, "themes");
    const parsed = [];
    for (const file of fs.readdirSync(themesFolder).sort()) {
      if (!file.endsWith(".json")) continue;
      try {
        const entry = JSON.parse(fs.readFileSync(path.join(themesFolder, file), "utf8"));
        if (!entry.slug || !entry.repo) continue;
        const repoMatch = String(entry.repo).match(/github\.com\/([^/]+)\/([^/]+)/i);
        if (!repoMatch) continue;
        const owner = repoMatch[1];
        const repoName = repoMatch[2].replace(/\.git$/, "");
        parsed.push({
          id: `registry:${entry.slug}`,
          slug: entry.slug,
          name: entry.name || titleCase(entry.slug),
          source: "registry",
          author: owner,
          repoOwner: owner,
          repoName,
          repoUrl: entry.repo,
          addedAt: entry.added_at || null,
          installCmd: `omarchy theme install ${entry.repo}`,
          previewUrl: `https://raw.githubusercontent.com/${owner}/${repoName}/HEAD/preview.png`,
        });
      } catch {
        // ignore bad json
      }
    }
    fs.rmSync(tmpExtract, { recursive: true, force: true });
    fs.rmSync(tmpTar, { force: true });
    registry = parsed;
    fs.writeFileSync(registryOutPath, JSON.stringify(registry, null, 2));
    console.log(`Indexed ${registry.length} community themes from omacom/omarchy-theme-registry (expected ${paths.length}).`);
  } catch (err) {
    console.warn("Could not refresh registry from GitHub:", err.message);
  }
}

fs.writeFileSync(
  path.join(OUT_DIR, "local-themes.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), builtins, locals }, null, 2)
);

console.log(
  `Catalog built: ${builtins.length} built-in themes (${builtins.filter((t) => t.hasIntro).length} with video intros, ${builtins.filter((t) => t.hasLoop).length} with video loops), ${locals.length} local installed themes, ${registry.length} community registry themes.`
);
