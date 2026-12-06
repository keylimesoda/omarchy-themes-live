import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DATA_DIR = path.resolve(process.cwd(), "src/data");
const REGISTRY_PATH = path.join(DATA_DIR, "registry-index.json");

const IMAGE_RE = /\.(webp|jpe?g|png|gif)$/i;
const VIDEO_RE = /\.(mp4|webm|mov)$/i;

function titleCase(slug) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function escapeGql(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function buildBatchQuery(batch) {
  const parts = batch.map((entry, idx) => {
    const owner = escapeGql(entry.repoOwner);
    const name = escapeGql(entry.repoName);
    return `
    r${idx}: repository(owner: "${owner}", name: "${name}") {
      isArchived
      stargazerCount
      defaultBranchRef {
        name
        target { oid }
      }
      rootTree: object(expression: "HEAD:") {
        ... on Tree { entries { name type } }
      }
      colorsToml: object(expression: "HEAD:colors.toml") {
        ... on Blob { text }
      }
      alacrittyToml: object(expression: "HEAD:alacritty.toml") {
        ... on Blob { text }
      }
      shellToml: object(expression: "HEAD:shell.toml") {
        ... on Blob { text }
      }
      hyprlandLua: object(expression: "HEAD:hyprland.lua") {
        ... on Blob { text }
      }
      btopTheme: object(expression: "HEAD:btop.theme") {
        ... on Blob { text }
      }
      chromiumTheme: object(expression: "HEAD:chromium.theme") {
        ... on Blob { text }
      }
      bgTree: object(expression: "HEAD:backgrounds") {
        ... on Tree { entries { name type } }
      }
      introsTree: object(expression: "HEAD:backgrounds/intros") {
        ... on Tree { entries { name type } }
      }
      loopsTree: object(expression: "HEAD:backgrounds/loops") {
        ... on Tree { entries { name type } }
      }
    }`;
  });
  return `query {\n${parts.join("\n")}\n}`;
}

function parseHexSwatches(colorsToml, alacrittyToml) {
  const src = colorsToml || "";
  const extractHex = (key) => {
    const m = src.match(new RegExp(`^\\s*${key}\\s*=\\s*["']?(#[0-9A-Fa-f]{6})["']?`, "m"));
    return m ? m[1].toLowerCase() : null;
  };
  let swatches = [
    extractHex("background") || extractHex("color0"),
    extractHex("foreground") || extractHex("color7"),
    extractHex("accent") || extractHex("blue") || extractHex("color4"),
    extractHex("red") || extractHex("color1"),
    extractHex("green") || extractHex("color2"),
    extractHex("yellow") || extractHex("color3"),
  ].filter(Boolean);

  if (swatches.length === 0 && alacrittyToml) {
    const pickAlac = (k) => {
      const m = alacrittyToml.match(new RegExp(`^\\s*${k}\\s*=\\s*["']?(#[0-9A-Fa-f]{6})["']?`, "m"));
      return m ? m[1].toLowerCase() : null;
    };
    swatches = [
      pickAlac("background"),
      pickAlac("foreground"),
      pickAlac("blue"),
      pickAlac("red"),
      pickAlac("green"),
      pickAlac("yellow"),
    ].filter(Boolean);
  }
  return swatches;
}

function detectModeHint(colorsToml, swatches) {
  const m = (colorsToml || "").match(/^\s*mode\s*=\s*["']?(light|dark)["']?/im);
  if (m) return m[1].toLowerCase();
  const bg = swatches[0];
  if (bg && bg.length === 7) {
    const r = parseInt(bg.slice(1, 3), 16) / 255;
    const g = parseInt(bg.slice(3, 5), 16) / 255;
    const b = parseInt(bg.slice(5, 7), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.55 ? "light" : "dark";
  }
  return "dark";
}

const rawRegistry = JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8"));
console.log(`Hydrating ${rawRegistry.length} official registry themes via GitHub GraphQL...`);

const BATCH_SIZE = 12;
const hydrated = [];
let okCount = 0;
let skippedCount = 0;
let withIntroCount = 0;

function runGraphqlWithRetry(query, attempts = 3) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const stdout = execFileSync("gh", ["api", "graphql", "-f", `query=${query}`], {
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
        timeout: 45000,
        stdio: ["pipe", "pipe", "pipe"],
      });
      return JSON.parse(stdout);
    } catch (err) {
      if (i === attempts) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500 * i);
    }
  }
}

for (let offset = 0; offset < rawRegistry.length; offset += BATCH_SIZE) {
  const batch = rawRegistry.slice(offset, offset + BATCH_SIZE);
  const query = buildBatchQuery(batch);

  const res = runGraphqlWithRetry(query);
  const data = res.data || {};

  for (let i = 0; i < batch.length; i++) {
    const base = batch[i];
    const repo = data[`r${i}`];
    if (!repo || !repo.defaultBranchRef) {
      skippedCount++;
      continue;
    }

    const sha = repo.defaultBranchRef.target?.oid || repo.defaultBranchRef.name || "HEAD";
    const rawBase = `https://raw.githubusercontent.com/${base.repoOwner}/${base.repoName}/${sha}`;

    const colorsToml = repo.colorsToml?.text || "";
    const alacrittyToml = repo.alacrittyToml?.text || "";
    if (!colorsToml && !alacrittyToml) {
      skippedCount++;
      continue;
    }

    const files = {
      colorsToml,
      alacrittyToml,
      shellToml: repo.shellToml?.text || "",
      hyprlandLua: repo.hyprlandLua?.text || "",
      btopTheme: repo.btopTheme?.text || "",
      chromiumTheme: repo.chromiumTheme?.text || "",
    };

    const introByStem = new Map();
    for (const e of repo.introsTree?.entries || []) {
      if (e.type === "blob" && VIDEO_RE.test(e.name)) {
        const stem = e.name.replace(VIDEO_RE, "");
        introByStem.set(stem, `${rawBase}/backgrounds/intros/${encodeURIComponent(e.name)}`);
      }
    }

    const loopByStem = new Map();
    for (const e of repo.loopsTree?.entries || []) {
      if (e.type === "blob" && VIDEO_RE.test(e.name)) {
        const stem = e.name.replace(VIDEO_RE, "");
        loopByStem.set(stem, `${rawBase}/backgrounds/loops/${encodeURIComponent(e.name)}`);
      }
    }

    const rootNames = (repo.rootTree?.entries || []).map((e) => e.name);
    const previewFile = rootNames.find((n) => /^preview\.(webp|png|jpe?g)$/i.test(n));
    let previewUrl = previewFile ? `${rawBase}/${encodeURIComponent(previewFile)}` : null;

    const backgrounds = [];
    const bgEntries = (repo.bgTree?.entries || [])
      .filter((e) => e.type === "blob" && (IMAGE_RE.test(e.name) || VIDEO_RE.test(e.name)))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const e of bgEntries) {
      const isVideo = VIDEO_RE.test(e.name);
      const stem = e.name.replace(/\.[a-z0-9]+$/i, "");
      const url = `${rawBase}/backgrounds/${encodeURIComponent(e.name)}`;
      backgrounds.push({
        id: e.name,
        label: titleCase(stem.replace(/^\d+[-_]?/, "") || stem),
        stillUrl: isVideo ? "" : url,
        introUrl: introByStem.get(stem) || null,
        loopUrl: loopByStem.get(stem) || (isVideo ? url : null),
      });
    }

    if (!previewUrl && backgrounds[0]?.stillUrl) {
      previewUrl = backgrounds[0].stillUrl;
    }

    const swatches = parseHexSwatches(colorsToml, alacrittyToml);
    const modeHint = detectModeHint(colorsToml, swatches);
    const hasIntro = backgrounds.some((b) => Boolean(b.introUrl));
    const hasLoop = backgrounds.some((b) => Boolean(b.loopUrl));
    if (hasIntro) withIntroCount++;

    hydrated.push({
      id: base.id,
      slug: base.slug,
      name: base.name,
      source: "registry",
      author: base.author,
      repoOwner: base.repoOwner,
      repoName: base.repoName,
      repoUrl: base.repoUrl,
      addedAt: base.addedAt || null,
      stars: repo.stargazerCount || 0,
      installCmd: base.repoUrl ? `omarchy theme install ${base.repoUrl}` : base.installCmd,
      previewUrl,
      modeHint,
      swatches,
      hasIntro,
      hasLoop,
      backgrounds,
      files,
      loaded: true,
    });
    okCount++;
  }
  console.log(`  batch ${Math.min(offset + BATCH_SIZE, rawRegistry.length)}/${rawRegistry.length} done (${okCount} hydrated)`);
}

fs.writeFileSync(REGISTRY_PATH, JSON.stringify(hydrated));
const sizeKb = Math.round(fs.statSync(REGISTRY_PATH).size / 1024);
console.log(
  `Pre-indexed ${okCount} official registry themes (${skippedCount} skipped, ${withIntroCount} with intros) -> ${sizeKb} KB`
);
