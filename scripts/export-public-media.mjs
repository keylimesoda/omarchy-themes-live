import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import os from "node:os";

const SRC_DIR = "/usr/share/omarchy/themes";
const OUT_DIR = path.resolve(process.cwd(), "public/media/builtin");
fs.mkdirSync(OUT_DIR, { recursive: true });

const IMAGE_EXTS = new Set([".webp", ".jpg", ".jpeg", ".png", ".gif"]);
const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov"]);

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "ignore" });
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} failed with code ${code}`));
    });
    child.on("error", reject);
  });
}

const jobs = [];

for (const slug of fs.readdirSync(SRC_DIR).sort()) {
  const themeSrc = path.join(SRC_DIR, slug);
  if (!fs.statSync(themeSrc).isDirectory()) continue;
  const themeOut = path.join(OUT_DIR, slug);
  fs.mkdirSync(themeOut, { recursive: true });

  // Preview thumbnail -> 640px wide webp
  const previewSrc = ["preview.png", "preview.webp", "preview.jpg"]
    .map((f) => path.join(themeSrc, f))
    .find((p) => fs.existsSync(p));
  if (previewSrc) {
    const outFile = path.join(themeOut, "preview.webp");
    if (!fs.existsSync(outFile)) {
      jobs.push(async () => {
        await run("magick", [previewSrc, "-resize", "640x>", "-quality", "80", outFile]);
      });
    }
  }

  // Stills -> max 1920px wide webp
  const bgSrcDir = path.join(themeSrc, "backgrounds");
  if (fs.existsSync(bgSrcDir)) {
    const bgOutDir = path.join(themeOut, "backgrounds");
    fs.mkdirSync(bgOutDir, { recursive: true });
    for (const f of fs.readdirSync(bgSrcDir).sort()) {
      const full = path.join(bgSrcDir, f);
      if (!fs.statSync(full).isFile()) continue;
      const ext = path.extname(f).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      const stem = path.basename(f, ext);
      const outFile = path.join(bgOutDir, `${stem}.webp`);
      if (!fs.existsSync(outFile)) {
        jobs.push(async () => {
          await run("magick", [full, "-resize", "1920x1080>", "-quality", "82", outFile]);
        });
      }
    }

    // Intros -> 1280px wide H.264 yuv420p faststart muted
    const introsSrc = path.join(bgSrcDir, "intros");
    if (fs.existsSync(introsSrc)) {
      const introsOut = path.join(bgOutDir, "intros");
      fs.mkdirSync(introsOut, { recursive: true });
      for (const f of fs.readdirSync(introsSrc).sort()) {
        const full = path.join(introsSrc, f);
        if (!fs.statSync(full).isFile()) continue;
        const ext = path.extname(f).toLowerCase();
        if (!VIDEO_EXTS.has(ext)) continue;
        const stem = path.basename(f, ext);
        const outFile = path.join(introsOut, `${stem}.mp4`);
        if (!fs.existsSync(outFile)) {
          jobs.push(async () => {
            await run("ffmpeg", [
              "-y",
              "-i",
              full,
              "-an",
              "-vf",
              "scale=1280:-2",
              "-c:v",
              "libx264",
              "-preset",
              "fast",
              "-crf",
              "26",
              "-pix_fmt",
              "yuv420p",
              "-movflags",
              "+faststart",
              outFile,
            ]);
          });
        }
      }
    }

    // Loops -> 1280px wide H.264 yuv420p faststart muted
    const loopsSrc = path.join(bgSrcDir, "loops");
    if (fs.existsSync(loopsSrc)) {
      const loopsOut = path.join(bgOutDir, "loops");
      fs.mkdirSync(loopsOut, { recursive: true });
      for (const f of fs.readdirSync(loopsSrc).sort()) {
        const full = path.join(loopsSrc, f);
        if (!fs.statSync(full).isFile()) continue;
        const ext = path.extname(f).toLowerCase();
        if (!VIDEO_EXTS.has(ext)) continue;
        const stem = path.basename(f, ext);
        const outFile = path.join(loopsOut, `${stem}.mp4`);
        if (!fs.existsSync(outFile)) {
          jobs.push(async () => {
            await run("ffmpeg", [
              "-y",
              "-i",
              full,
              "-an",
              "-vf",
              "scale=1280:-2",
              "-c:v",
              "libx264",
              "-preset",
              "fast",
              "-crf",
              "27",
              "-pix_fmt",
              "yuv420p",
              "-movflags",
              "+faststart",
              outFile,
            ]);
          });
        }
      }
    }
  }
}

const concurrency = Math.max(2, Math.min(8, os.cpus().length - 1));
console.log(`Exporting ${jobs.length} web-optimized media assets with ${concurrency} workers...`);

let idx = 0;
let done = 0;
async function worker() {
  while (idx < jobs.length) {
    const current = idx++;
    await jobs[current]();
    done++;
    if (done % 20 === 0 || done === jobs.length) {
      console.log(`  [${done}/${jobs.length}] exported`);
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
console.log("Static public media export complete.");
