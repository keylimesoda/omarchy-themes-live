import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".toml": "text/plain; charset=utf-8",
  ".lua": "text/plain; charset=utf-8",
  ".theme": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
};

function createMediaMiddleware(prefix: string, rootDir: string) {
  return (req: any, res: any, next: any) => {
    const urlPath = (req.url || "").split("?")[0];
    if (!urlPath.startsWith(prefix)) return next();

    const rel = decodeURIComponent(urlPath.slice(prefix.length));
    const resolved = path.resolve(rootDir, rel);
    if (!resolved.startsWith(path.resolve(rootDir) + path.sep)) {
      res.statusCode = 403;
      res.end("Forbidden");
      return;
    }
    if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }

    const stat = fs.statSync(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=3600");

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
        if (start >= stat.size || end >= stat.size || start > end) {
          res.statusCode = 416;
          res.setHeader("Content-Range", `bytes */${stat.size}`);
          res.end();
          return;
        }
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
        res.setHeader("Content-Length", end - start + 1);
        fs.createReadStream(resolved, { start, end }).pipe(res);
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader("Content-Length", stat.size);
    fs.createReadStream(resolved).pipe(res);
  };
}

function omarchyMediaPlugin(): Plugin {
  const builtinDir = "/usr/share/omarchy/themes";
  const localDir = path.join(os.homedir(), ".config/omarchy/themes");

  return {
    name: "omarchy-local-media",
    configureServer(server) {
      server.middlewares.use(createMediaMiddleware("/media/builtin/", builtinDir));
      server.middlewares.use(createMediaMiddleware("/media/local/", localDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMediaMiddleware("/media/builtin/", builtinDir));
      server.middlewares.use(createMediaMiddleware("/media/local/", localDir));
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), omarchyMediaPlugin()],
  server: {
    port: 4173,
    host: "127.0.0.1",
  },
  preview: {
    port: 4173,
    host: "127.0.0.1",
  },
});
