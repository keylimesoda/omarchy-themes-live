import type { ThemeBackground, ThemeFiles, ThemeRecord } from "../types";

const IMAGE_RE = /\.(webp|jpe?g|png|gif)$/i;
const VIDEO_RE = /\.(mp4|webm|mov)$/i;

const memoryCache = new Map<string, ThemeRecord>();

function titleCase(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function parseGitHubRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim().replace(/\/+$/, "").replace(/\.git$/, "");
  const urlMatch = trimmed.match(/github\.com\/([^/\s]+)\/([^/\s]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }
  return null;
}

async function fetchTextSafe(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  }
}

export async function hydrateGitHubTheme(base: ThemeRecord): Promise<ThemeRecord> {
  if (base.loaded && base.files) return base;
  const cached = memoryCache.get(base.id);
  if (cached) return cached;

  const owner = base.repoOwner;
  const repo = base.repoName;
  if (!owner || !repo) return base;

  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/HEAD`;

  // Fetch files + repo tree in parallel
  const [colorsToml, alacrittyToml, shellToml, hyprlandLua, btopTheme, chromiumTheme, treeRes] =
    await Promise.all([
      fetchTextSafe(`${rawBase}/colors.toml`),
      fetchTextSafe(`${rawBase}/alacritty.toml`),
      fetchTextSafe(`${rawBase}/shell.toml`),
      fetchTextSafe(`${rawBase}/hyprland.lua`),
      fetchTextSafe(`${rawBase}/btop.theme`),
      fetchTextSafe(`${rawBase}/chromium.theme`),
      fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

  const files: ThemeFiles = {
    colorsToml,
    alacrittyToml,
    shellToml,
    hyprlandLua,
    btopTheme,
    chromiumTheme,
  };

  const introByStem = new Map<string, string>();
  const loopByStem = new Map<string, string>();
  const backgrounds: ThemeBackground[] = [];
  let previewUrl = base.previewUrl;

  if (treeRes && Array.isArray(treeRes.tree)) {
    const paths: string[] = treeRes.tree
      .filter((n: any) => n.type === "blob" && typeof n.path === "string")
      .map((n: any) => n.path)
      .sort();

    for (const p of paths) {
      if (p.startsWith("backgrounds/intros/") && VIDEO_RE.test(p)) {
        const name = p.slice("backgrounds/intros/".length);
        const stem = name.replace(VIDEO_RE, "");
        introByStem.set(stem, `${rawBase}/${p.split("/").map(encodeURIComponent).join("/")}`);
      } else if (p.startsWith("backgrounds/loops/") && VIDEO_RE.test(p)) {
        const name = p.slice("backgrounds/loops/".length);
        const stem = name.replace(VIDEO_RE, "");
        loopByStem.set(stem, `${rawBase}/${p.split("/").map(encodeURIComponent).join("/")}`);
      }
    }

    for (const p of paths) {
      if (/^preview\.(png|webp|jpe?g)$/i.test(p)) {
        previewUrl = `${rawBase}/${encodeURIComponent(p)}`;
      }
      if (!p.startsWith("backgrounds/")) continue;
      const rel = p.slice("backgrounds/".length);
      if (rel.includes("/")) continue;
      if (!IMAGE_RE.test(rel) && !VIDEO_RE.test(rel)) continue;
      const isVideo = VIDEO_RE.test(rel);
      const stem = rel.replace(/\.[a-z0-9]+$/i, "");
      const encoded = p.split("/").map(encodeURIComponent).join("/");
      backgrounds.push({
        id: rel,
        label: titleCase(stem.replace(/^\d+[-_]?/, "") || stem),
        stillUrl: isVideo ? "" : `${rawBase}/${encoded}`,
        introUrl: introByStem.get(stem) || (isVideo ? `${rawBase}/${encoded}` : null),
        loopUrl: loopByStem.get(stem) || null,
      });
    }
  }

  // Fallback to preview.png as backdrop if tree API was rate-limited
  if (backgrounds.length === 0 && previewUrl) {
    backgrounds.push({
      id: "preview.png",
      label: "Theme Preview",
      stillUrl: previewUrl,
      introUrl: null,
      loopUrl: null,
    });
  }

  const extractHex = (key: string) => {
    const m = colorsToml.match(new RegExp(`^\\s*${key}\\s*=\\s*["']?(#[0-9A-Fa-f]{6})["']?`, "m"));
    return m ? m[1].toLowerCase() : null;
  };
  const modeMatch = colorsToml.match(/^\s*mode\s*=\s*["']?(light|dark)["']?/im);

  const hydrated: ThemeRecord = {
    ...base,
    previewUrl,
    modeHint: modeMatch ? (modeMatch[1].toLowerCase() as "dark" | "light") : base.modeHint,
    swatches: [
      extractHex("background") || extractHex("color0"),
      extractHex("foreground") || extractHex("color7"),
      extractHex("accent") || extractHex("blue") || extractHex("color4"),
      extractHex("red") || extractHex("color1"),
      extractHex("green") || extractHex("color2"),
      extractHex("yellow") || extractHex("color3"),
    ].filter((v): v is string => Boolean(v)),
    hasIntro: backgrounds.some((b) => Boolean(b.introUrl)),
    hasLoop: backgrounds.some((b) => Boolean(b.loopUrl)),
    backgrounds,
    files,
    loaded: true,
  };

  memoryCache.set(hydrated.id, hydrated);
  return hydrated;
}

export async function loadCustomGitHubRepo(input: string): Promise<ThemeRecord> {
  const parsed = parseGitHubRepoInput(input);
  if (!parsed) {
    throw new Error("Enter a GitHub repository like owner/omarchy-my-theme or a full GitHub URL.");
  }
  const slug = parsed.repo.replace(/^omarchy-/i, "").replace(/-theme$/i, "") || parsed.repo;
  const stub: ThemeRecord = {
    id: `custom:gh:${parsed.owner}/${parsed.repo}`,
    slug,
    name: titleCase(slug),
    source: "custom",
    author: parsed.owner,
    repoOwner: parsed.owner,
    repoName: parsed.repo,
    repoUrl: `https://github.com/${parsed.owner}/${parsed.repo}`,
    installCmd: `omarchy theme install https://github.com/${parsed.owner}/${parsed.repo}`,
    previewUrl: `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/HEAD/preview.png`,
    modeHint: null,
    swatches: [],
    hasIntro: false,
    hasLoop: false,
    backgrounds: [],
    files: null,
    loaded: false,
  };
  const hydrated = await hydrateGitHubTheme(stub);
  if (!hydrated.files?.colorsToml && !hydrated.files?.alacrittyToml) {
    throw new Error(
      `No colors.toml or alacritty.toml found at the root of ${parsed.owner}/${parsed.repo}.`
    );
  }
  return hydrated;
}

export async function loadLocalDroppedFiles(fileList: FileList | File[]): Promise<ThemeRecord> {
  const filesArr = Array.from(fileList);
  if (filesArr.length === 0) {
    throw new Error("No files found in the dropped theme folder.");
  }

  let folderName = "Dropped Theme";
  const textFiles: ThemeFiles = {
    colorsToml: "",
    alacrittyToml: "",
    shellToml: "",
    hyprlandLua: "",
    btopTheme: "",
    chromiumTheme: "",
  };

  const introByStem = new Map<string, string>();
  const loopByStem = new Map<string, string>();
  const bgEntries: Array<{ id: string; stem: string; url: string; isVideo: boolean }> = [];
  let previewUrl: string | null = null;

  for (const f of filesArr) {
    const relRaw = (f as any).webkitRelativePath || f.name;
    const parts = relRaw.split("/").filter(Boolean);
    if (parts.length > 1) {
      folderName = parts[0];
    }
    const rel = parts.length > 1 ? parts.slice(1).join("/") : parts[0];
    const lower = rel.toLowerCase();

    if (lower === "colors.toml") textFiles.colorsToml = await f.text();
    else if (lower === "alacritty.toml") textFiles.alacrittyToml = await f.text();
    else if (lower === "shell.toml") textFiles.shellToml = await f.text();
    else if (lower === "hyprland.lua") textFiles.hyprlandLua = await f.text();
    else if (lower === "btop.theme") textFiles.btopTheme = await f.text();
    else if (lower === "chromium.theme") textFiles.chromiumTheme = await f.text();
    else if (/^preview\.(png|webp|jpe?g)$/i.test(lower)) {
      previewUrl = URL.createObjectURL(f);
    } else if (lower.startsWith("backgrounds/intros/") && VIDEO_RE.test(lower)) {
      const name = rel.slice("backgrounds/intros/".length);
      introByStem.set(name.replace(VIDEO_RE, ""), URL.createObjectURL(f));
    } else if (lower.startsWith("backgrounds/loops/") && VIDEO_RE.test(lower)) {
      const name = rel.slice("backgrounds/loops/".length);
      loopByStem.set(name.replace(VIDEO_RE, ""), URL.createObjectURL(f));
    } else if (lower.startsWith("backgrounds/")) {
      const name = rel.slice("backgrounds/".length);
      if (!name.includes("/") && (IMAGE_RE.test(name) || VIDEO_RE.test(name))) {
        bgEntries.push({
          id: name,
          stem: name.replace(/\.[a-z0-9]+$/i, ""),
          url: URL.createObjectURL(f),
          isVideo: VIDEO_RE.test(name),
        });
      }
    }
  }

  if (!textFiles.colorsToml && !textFiles.alacrittyToml) {
    throw new Error("Drop a folder containing a colors.toml (or legacy alacritty.toml) file.");
  }

  bgEntries.sort((a, b) => a.id.localeCompare(b.id));
  const backgrounds: ThemeBackground[] = bgEntries.map((b) => ({
    id: b.id,
    label: titleCase(b.stem.replace(/^\d+[-_]?/, "") || b.stem),
    stillUrl: b.isVideo ? "" : b.url,
    introUrl: introByStem.get(b.stem) || (b.isVideo ? b.url : null),
    loopUrl: loopByStem.get(b.stem) || null,
  }));

  const slug = folderName.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  return {
    id: `custom:local:${slug}:${Date.now()}`,
    slug,
    name: titleCase(folderName),
    source: "custom",
    author: "Local Folder",
    installCmd: `omarchy theme set "${slug}"`,
    repoUrl: null,
    previewUrl: previewUrl || backgrounds[0]?.stillUrl || null,
    modeHint: null,
    swatches: [],
    hasIntro: backgrounds.some((b) => Boolean(b.introUrl)),
    hasLoop: backgrounds.some((b) => Boolean(b.loopUrl)),
    backgrounds,
    files: textFiles,
    loaded: true,
  };
}
