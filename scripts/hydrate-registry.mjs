import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const PUBLIC_DATA_DIR = path.resolve(process.cwd(), "public/data");
const REGISTRY_PATH = path.join(PUBLIC_DATA_DIR, "registry-index.json");
const REGISTRY_REPO = "omacom/omarchy-theme-registry";

const IMAGE_RE = /\.(webp|jpe?g|png|gif)$/i;
const VIDEO_RE = /\.(mp4|webm|mov)$/i;

const BOILERPLATE_TOPICS = new Set([
  "omarchy",
  "omarchy-theme",
  "omarchy-themes",
  "hyprland",
  "hyprland-theme",
  "arch",
  "archlinux",
  "linux",
  "theme",
  "themes",
  "dotfiles",
  "rice",
  "dark",
  "light",
  "dark-theme",
  "light-theme",
  "colorscheme",
  "color-scheme",
]);

function titleCase(slug) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function escapeGql(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function resolveGithubToken() {
  const envToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (envToken && envToken.trim()) return envToken.trim();
  try {
    const token = execFileSync("gh", ["auth", "token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (token) return token;
  } catch {
    // fall through
  }
  throw new Error(
    "No GitHub token available. Set GITHUB_TOKEN / GH_TOKEN or authenticate with `gh auth login`."
  );
}

async function fetchRegistryEntries(token) {
  console.log(`Downloading ${REGISTRY_REPO} tarball...`);
  const res = await fetch(`https://api.github.com/repos/${REGISTRY_REPO}/tarball`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": "omarchy-themes-live",
      Accept: "application/vnd.github+json",
    },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch registry tarball: HTTP ${res.status} ${res.statusText}`);
  }

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "omarchy-registry-"));
  const tarPath = path.join(tmpBase, "registry.tar.gz");
  const extractDir = path.join(tmpBase, "extract");
  fs.mkdirSync(extractDir, { recursive: true });

  try {
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(tarPath, buf);
    execFileSync("tar", ["-xzf", tarPath, "-C", extractDir], { timeout: 30000 });

    const rootFolder = fs.readdirSync(extractDir)[0];
    if (!rootFolder) throw new Error("Empty registry tarball");
    const repoRoot = path.join(extractDir, rootFolder);

    let featuredSlugs = [];
    const featuredPath = path.join(repoRoot, "overrides", "featured.json");
    if (fs.existsSync(featuredPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(featuredPath, "utf8"));
        if (Array.isArray(parsed)) featuredSlugs = parsed.map(String);
      } catch {
        // ignore malformed override
      }
    }

    const hiddenSlugs = new Set();
    const hiddenPath = path.join(repoRoot, "overrides", "hidden.json");
    if (fs.existsSync(hiddenPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(hiddenPath, "utf8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const slug of Object.keys(parsed)) hiddenSlugs.add(slug);
        } else if (Array.isArray(parsed)) {
          for (const slug of parsed) hiddenSlugs.add(String(slug));
        }
      } catch {
        // ignore malformed override
      }
    }

    const themesFolder = path.join(repoRoot, "themes");
    const entries = [];
    let hiddenCount = 0;

    for (const file of fs.readdirSync(themesFolder).sort()) {
      if (!file.endsWith(".json")) continue;
      try {
        const entry = JSON.parse(fs.readFileSync(path.join(themesFolder, file), "utf8"));
        if (!entry.slug || !entry.repo) continue;
        if (hiddenSlugs.has(entry.slug)) {
          hiddenCount++;
          continue;
        }
        const repoMatch = String(entry.repo).match(/github\.com\/([^/]+)\/([^/]+)/i);
        if (!repoMatch) continue;
        const owner = repoMatch[1];
        const repoName = repoMatch[2].replace(/\.git$/, "");
        entries.push({
          id: `registry:${entry.slug}`,
          slug: entry.slug,
          name: entry.name || titleCase(entry.slug),
          source: "registry",
          author: owner,
          repoOwner: owner,
          repoName,
          repoUrl: entry.repo,
          addedAt: entry.added_at || null,
          curatedTags: Array.isArray(entry.tags) ? entry.tags.map(String) : [],
          installCmd: `omarchy theme install ${entry.repo}`,
        });
      } catch {
        // ignore bad json
      }
    }

    console.log(
      `Loaded ${entries.length} themes from ${REGISTRY_REPO} (${featuredSlugs.length} featured, ${hiddenCount} hidden).`
    );
    return { entries, featuredOrder: new Map(featuredSlugs.map((s, idx) => [s, idx])) };
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}

function buildBatchQuery(batch) {
  const parts = batch.map((entry, idx) => {
    const owner = escapeGql(entry.repoOwner);
    const name = escapeGql(entry.repoName);
    return `
    r${idx}: repository(owner: "${owner}", name: "${name}") {
      isArchived
      stargazerCount
      description
      repositoryTopics(first: 8) {
        nodes { topic { name } }
      }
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

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runGraphqlWithRetry(token, query, attempts = 4) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "User-Agent": "omarchy-themes-live",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
      });

      if (res.status === 403 || res.status === 429 || res.status >= 500) {
        const text = await res.text().catch(() => "");
        if (i === attempts) {
          throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text.slice(0, 200)}`);
        }
        const retryAfter = Number(res.headers.get("retry-after") || "0");
        await sleep(Math.max(retryAfter * 1000, 1500 * i));
        continue;
      }

      const json = await res.json();
      // Partial errors (e.g. a deleted/renamed repository in the batch) still return valid `data` for other aliases.
      if (json && json.data) {
        return json;
      }
      if (i === attempts) {
        throw new Error(`GitHub GraphQL returned no data: ${JSON.stringify(json?.errors || json).slice(0, 240)}`);
      }
      await sleep(1500 * i);
    } catch (err) {
      if (i === attempts) throw err;
      await sleep(1500 * i);
    }
  }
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

function relativeLuminance(hex) {
  if (!hex || hex.length !== 7) return 0;
  const channel = (slice) => {
    const s = parseInt(slice, 16) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = channel(hex.slice(1, 3));
  const g = channel(hex.slice(3, 5));
  const b = channel(hex.slice(5, 7));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function detectModeHint(colorsToml, swatches, hasLightModeFile) {
  const m = (colorsToml || "").match(/^\s*mode\s*=\s*["']?(light|dark)["']?/im);
  if (m) return m[1].toLowerCase();
  if (hasLightModeFile) return "light";
  const bg = swatches[0];
  if (bg && bg.length === 7) {
    return relativeLuminance(bg) > 0.36 ? "light" : "dark";
  }
  return "dark";
}

function collectTags(curatedTags, topicNodes) {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const norm = String(raw || "").trim().toLowerCase();
    if (!norm || BOILERPLATE_TOPICS.has(norm) || seen.has(norm)) return;
    seen.add(norm);
    out.push(norm);
  };
  for (const t of curatedTags || []) push(t);
  for (const node of topicNodes || []) push(node?.topic?.name);
  return out.slice(0, 6);
}

function compactFiles(files) {
  const out = {};
  for (const [k, v] of Object.entries(files)) {
    if (v && v.length > 0) out[k] = v;
  }
  return out;
}

const token = resolveGithubToken();
const { entries: rawRegistry, featuredOrder } = await fetchRegistryEntries(token);

console.log(`Hydrating ${rawRegistry.length} official registry themes via GitHub GraphQL...`);

const BATCH_SIZE = 15;
const hydrated = [];
const skippedReasons = { missingRepo: 0, missingPalette: 0 };
let okCount = 0;
let withIntroCount = 0;
let withLoopCount = 0;
let lightCount = 0;

for (let offset = 0; offset < rawRegistry.length; offset += BATCH_SIZE) {
  const batch = rawRegistry.slice(offset, offset + BATCH_SIZE);
  const query = buildBatchQuery(batch);

  const res = await runGraphqlWithRetry(token, query);
  const data = res.data || {};

  for (let i = 0; i < batch.length; i++) {
    const base = batch[i];
    const repo = data[`r${i}`];
    if (!repo || !repo.defaultBranchRef) {
      skippedReasons.missingRepo++;
      continue;
    }

    const sha = repo.defaultBranchRef.target?.oid || repo.defaultBranchRef.name || "HEAD";
    const rawBase = `https://raw.githubusercontent.com/${base.repoOwner}/${base.repoName}/${sha}`;

    const colorsToml = repo.colorsToml?.text || "";
    const alacrittyToml = repo.alacrittyToml?.text || "";
    if (!colorsToml && !alacrittyToml) {
      skippedReasons.missingPalette++;
      continue;
    }

    const rootNames = (repo.rootTree?.entries || []).map((e) => e.name);
    const hasLightModeFile = rootNames.some((n) => n.toLowerCase() === "light.mode");

    const files = compactFiles({
      colorsToml:
        colorsToml && !/^\s*mode\s*=/m.test(colorsToml) && hasLightModeFile
          ? `mode = "light"\n${colorsToml}`
          : colorsToml,
      alacrittyToml,
      shellToml: repo.shellToml?.text || "",
      hyprlandLua: repo.hyprlandLua?.text || "",
      btopTheme: repo.btopTheme?.text || "",
      chromiumTheme: repo.chromiumTheme?.text || "",
    });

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
    const modeHint = detectModeHint(colorsToml, swatches, hasLightModeFile);
    const hasIntro = backgrounds.some((b) => Boolean(b.introUrl));
    const hasLoop = backgrounds.some((b) => Boolean(b.loopUrl));
    if (hasIntro) withIntroCount++;
    if (hasLoop) withLoopCount++;
    if (modeHint === "light") lightCount++;

    const featured = featuredOrder.has(base.slug);
    const tags = collectTags(base.curatedTags, repo.repositoryTopics?.nodes);
    const description =
      typeof repo.description === "string" && repo.description.trim()
        ? repo.description.trim().slice(0, 180)
        : undefined;

    const record = {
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
      ...(featured ? { featured: true } : {}),
      ...(description ? { description } : {}),
      ...(tags.length > 0 ? { tags } : {}),
      installCmd: base.installCmd,
      previewUrl,
      modeHint,
      swatches,
      hasIntro,
      hasLoop,
      backgrounds,
      files,
      loaded: true,
    };

    hydrated.push(record);
    okCount++;
  }
  console.log(
    `  batch ${Math.min(offset + BATCH_SIZE, rawRegistry.length)}/${rawRegistry.length} done (${okCount} hydrated)`
  );
}

// Keep featured themes first (in curated order), then alphabetical by name/slug
hydrated.sort((a, b) => {
  const fa = featuredOrder.has(a.slug) ? featuredOrder.get(a.slug) : Number.POSITIVE_INFINITY;
  const fb = featuredOrder.has(b.slug) ? featuredOrder.get(b.slug) : Number.POSITIVE_INFINITY;
  if (fa !== fb) return fa - fb;
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
});

fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
fs.writeFileSync(REGISTRY_PATH, JSON.stringify(hydrated));

const sizeKb = Math.round(fs.statSync(REGISTRY_PATH).size / 1024);
const skippedTotal = skippedReasons.missingRepo + skippedReasons.missingPalette;
console.log(
  `Pre-indexed ${okCount} official registry themes (${skippedTotal} skipped: ${skippedReasons.missingRepo} missing/private repo, ${skippedReasons.missingPalette} missing palette; ${lightCount} light, ${withIntroCount} with intros, ${withLoopCount} with loops) -> ${sizeKb} KB`
);
